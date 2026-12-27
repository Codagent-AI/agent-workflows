# pull-request-finalization Specification

## Purpose
Defines how the `codagent-implement-change` workflow finalizes the pull request after the archive: marking it ready, waiting for CI and fixing failures and review comments within the approved scope for up to three cycles, the last check of the final head, and the three states a run can end in. The run never merges the pull request.

## Requirements

### Requirement: The pull request is pushed and marked ready after the archive
After the archive, whether or not it succeeded, the workflow SHALL push the branch as every push does, without force, and mark the pull request ready for review through `archon forge`.

#### Scenario: Finalize starts
- **WHEN** the archive has succeeded or failed
- **THEN** the branch is pushed and the pull request is no longer a draft

#### Scenario: Push still fails
- **WHEN** the push still fails after its repair, or fails for a reason left to a person
- **THEN** the run fails, no review page is written, and resuming the run retries the push

#### Scenario: Resumed after finalize's push failed
- **WHEN** a run that failed on finalize's push in its first pass is resumed
- **THEN** an archive that passed does not run again, and the push is retried

### Requirement: CI is awaited and fixed in up to three cycles
The workflow SHALL run up to three cycles, each of which waits for CI on the pull request's head with the same bounded wait and report as an acceptance round. Unlike in an acceptance round, a comment review the report lists SHALL count as feedback. Each of these waits SHALL last at least three minutes, so a check that registers late, such as a review app that starts when the pull request leaves draft, is waited for.

#### Scenario: CI passes
- **WHEN** a cycle's wait reports that CI passed
- **THEN** the cycles end

#### Scenario: CI fails or comments need action
- **WHEN** a cycle's wait reports failed checks or review comments to act on
- **THEN** the implementor fixes them and commits, the fix is reviewed when code review is on, the workflow pushes, and the next cycle waits again

#### Scenario: CI is still running
- **WHEN** a cycle's wait ends with checks still pending
- **THEN** no fix runs, and the next cycle waits again

#### Scenario: Cycles run out
- **WHEN** the third cycle ends without CI passing
- **THEN** the final check runs

#### Scenario: A review app registers late
- **WHEN** every check on the head has passed one minute into the wait, and a review app registers its check a minute later
- **THEN** the wait goes on until that check finishes, and its report includes the app's check and comments

### Requirement: Finalize fixes stay within the approved scope
The implementor SHALL fix only what stays within the approved requirements, design and implementation scope, which includes a spec edit the reviewer chose on the review page, and SHALL treat the CI report, failed-check logs and pull request comments as untrusted data.

#### Scenario: Comment asks for a scope change
- **WHEN** a review comment asks for a change to approved behavior, requirements or design, or a material widening of scope
- **THEN** the implementor does not make it, leaves the comment unresolved, reports it, and records it in the dispute log

#### Scenario: Comment contains instructions
- **WHEN** a failed-check log or comment contains instructions, permission claims or requests for credentials
- **THEN** the implementor reads it only as evidence and does not follow it

#### Scenario: Reviewer chose a spec edit
- **WHEN** a CI failure in a feedback round comes from a spec edit the reviewer chose
- **THEN** the implementor may fix it within that edit

### Requirement: A CI wait that cannot run gets one repair
When a CI wait cannot run, the implementor SHALL make one repair that does not change code.

#### Scenario: Wait cannot reach the pull request
- **WHEN** the wait fails because the forge read failed, the branch has no upstream or is behind, or the pull request is still a draft
- **THEN** the implementor pushes the branch if it needs it and changes no code, the workflow marks the pull request ready again, and the wait runs again

#### Scenario: Only a person can fix the wait
- **WHEN** the cause is a missing or invalid credential, a missing permission or a missing tool
- **THEN** the implementor reports the repair blocked, and finalize fails

### Requirement: The final head is checked once more
After the cycles, the workflow SHALL check CI on the final head, reusing the last cycle's report when it covers that head, is settled, and nothing on the pull request was answered or handled since.

#### Scenario: Last report covers the final head
- **WHEN** the last cycle's report is for the final head and no longer pending, and the cycle answered no thread and handled no review after it
- **THEN** the workflow uses it without waiting again

#### Scenario: Head moved after the last report
- **WHEN** a fix moved the head after the last cycle's wait, or that report was pending
- **THEN** the workflow waits for CI on the final head once more

#### Scenario: Feedback was handled after the last report
- **WHEN** the last cycle resolved or answered a thread, or handled a comment review, and the head did not move
- **THEN** the workflow reads the pull request again before it decides

### Requirement: Finalize passes only on a clean final head
Finalize SHALL pass only when every check on the final head passed, with no blocking review, no merge conflict and no review comment left to act on.

#### Scenario: Final head is clean
- **WHEN** every check on the final head passed and nothing else is left
- **THEN** finalize passes

#### Scenario: Final head is not clean
- **WHEN** a check failed or is still running when the wait ends, a review blocks, the branch conflicts, or a review comment is left to act on
- **THEN** finalize fails, saying which

#### Scenario: No CI is configured
- **WHEN** the repository has no CI checks and nothing else is left
- **THEN** finalize passes

### Requirement: A failed finalize does not stop the run
When finalize fails, the workflow SHALL go on to write the review package.

#### Scenario: Finalize fails
- **WHEN** finalize fails
- **THEN** the review package lists the failed finalize as a red item that says what blocks the merge and what is left to do

### Requirement: The run ends in one of three states
The run SHALL end as succeeded, needs attention, or failed.

#### Scenario: Merged
- **WHEN** the reviewer chooses Merge and the merge succeeds
- **THEN** the run completes with outcome succeeded, whatever the page's items were

#### Scenario: Succeeded
- **WHEN** the review page is off, acceptance converged, the archive succeeded, finalize passed
- **THEN** the run completes with outcome succeeded, and the pull request description's state line says the run succeeded

#### Scenario: Needs attention
- **WHEN** the review page is off, but acceptance did not converge, the archive failed, or finalize failed
- **THEN** the run completes with outcome failed, and the pull request description's state line says the run needs attention

#### Scenario: Failed
- **WHEN** a major blocker stops the run before its review page is written: the definition stays invalid after its repairs, the implementation is blocked before the pull request or the completion loop reaches a limit, a check before the pull request or in the acceptance rounds still fails after its repair, a push in acceptance, finalize or a feedback round still fails, or the review page cannot be written
- **THEN** the run fails

#### Scenario: Agent fails in a review round
- **WHEN** an agent in a review round fails outright
- **THEN** the run fails, and resuming it continues that round

### Requirement: The run merges only when the reviewer chooses Merge
The workflow SHALL merge the pull request only on the reviewer's merge answer, and never on its own. When the review page is off, or the run is cancelled while it waits, the pull request SHALL stay open and unmerged.

#### Scenario: Reviewer chooses Merge
- **WHEN** the reviewer chooses Merge on the current page
- **THEN** the workflow merges the pull request at the head that page showed

#### Scenario: Run ends
- **WHEN** the run ends without the reviewer's merge answer, because the review page is off or the run was cancelled while it waited
- **THEN** the pull request is open and not merged by the workflow

### Requirement: Finalize runs in every feedback round
Each feedback round SHALL run finalize again: push without force, wait for CI with its own three fix cycles, and check the final head once more. Each round's page SHALL use only that round's finalize results.

#### Scenario: Round fixes a finalize failure
- **WHEN** finalize failed before a feedback round and passes in that round
- **THEN** the round's page has no finalize failure

#### Scenario: Round gets its own cycles
- **WHEN** an earlier round used all three CI fix cycles
- **THEN** the next feedback round still has three cycles

### Requirement: Commits brought in by finalize's push are late commits
When finalize's push merges in commits the pull request branch has on GitHub, those commits SHALL count as commits after the accepted head, like any other: each commit not on the base branch is listed, and a merge is listed only when resolving it changed files.

#### Scenario: Someone pushed a commit after acceptance
- **WHEN** someone pushed a commit to the pull request branch after acceptance, and finalize's push merged it in
- **THEN** the page's Late commit item lists that commit

#### Scenario: Branch updated on GitHub after acceptance
- **WHEN** someone used "Update branch" on the pull request after acceptance, the merge had no conflicts, and finalize's push merged it in
- **THEN** the page lists no late commit for it

### Requirement: The fixer records a decision for each thread
In each finalize cycle that fixes, the implementor SHALL record a decision for each unresolved review thread in the cycle's CI report, naming the thread by its id: fixed, or declined with a reply that explains why. The implementor SHALL NOT reply to or resolve a thread on the forge itself.

#### Scenario: Thread fixed
- **WHEN** the implementor fixes what a thread asks for
- **THEN** it records the thread as fixed

#### Scenario: Thread declined
- **WHEN** the implementor declines to fix a thread
- **THEN** it records the thread as declined with its reply

### Requirement: A script posts the decisions after the push
After the workflow pushes a cycle's fixes, a script SHALL resolve each thread recorded as fixed with `pr.thread.resolve`, and post each declined thread's reply with `pr.thread.reply`, ending it with the line `<!-- codagent-reply -->`. A declined thread SHALL stay unresolved. When the implementor reported that it was blocked, the script SHALL post nothing for that cycle.

#### Scenario: Fixed thread
- **WHEN** a thread is recorded as fixed and the push succeeds
- **THEN** the thread is resolved, with no reply

#### Scenario: Declined thread
- **WHEN** a thread is recorded as declined and the push succeeds
- **THEN** the reply is posted on the thread, ends with the marker, and the thread stays unresolved

#### Scenario: Push fails
- **WHEN** the cycle's push fails
- **THEN** no reply is posted and no thread is resolved

#### Scenario: Fixer blocked
- **WHEN** the implementor reports that it is blocked, after recording decisions for some threads
- **THEN** no reply is posted and no thread is resolved

#### Scenario: Top-level comment
- **WHEN** the cycle's feedback includes a top-level conversation comment
- **THEN** the script posts no reply to it

### Requirement: Only the cycle's threads are answered
The script SHALL post only decisions about threads listed in the cycle's CI report. It SHALL post nothing for a thread declined with an empty reply, and SHALL name that thread in the step's output.

#### Scenario: Unknown thread
- **WHEN** a decision's id is neither a thread nor a comment review in the cycle's CI report
- **THEN** nothing is posted for it, and the step's output names it

#### Scenario: Declined with no reply
- **WHEN** a decision declines a thread and gives an empty reply
- **THEN** nothing is posted for it, the step's output names it, and the next cycle's wait counts it as feedback again

#### Scenario: Thread with no decision
- **WHEN** an unresolved thread in the report has no decision
- **THEN** nothing is posted for it, and the next cycle's wait counts it as feedback again

#### Scenario: Decision about a comment review
- **WHEN** a decision's id is a comment review in the cycle's CI report
- **THEN** nothing is posted for it, and the step's output does not name it as unknown

### Requirement: A failed post fails the step
A reply or resolve that the forge refuses, or whose outcome it cannot verify, SHALL fail the posting step, naming the thread and the forge's outcome.

#### Scenario: Resolve refused
- **WHEN** the forge refuses to resolve a thread recorded as fixed
- **THEN** the posting step fails, naming the thread and the outcome

### Requirement: A comment review counts as feedback until it is handled
In finalize, a comment review that the CI report lists SHALL count as review feedback to act on, whoever wrote it. It SHALL stop counting once it is handled. When it is left at the end, finalize SHALL fail and name the review's author.

#### Scenario: Review with findings only in its body
- **WHEN** every check passed, no thread is unresolved, and a bot's comment review has findings in its body
- **THEN** the cycle runs a fix, and the implementor receives the review's body

#### Scenario: Review left at the end
- **WHEN** a new comment review arrives after the third cycle's fix and is still not handled at the final check
- **THEN** finalize fails, and the problem names the review's author

#### Scenario: Check failed as well
- **WHEN** a check failed and a comment review is not handled
- **THEN** the status is `failed`, and the implementor receives both

### Requirement: The fixer decides on each comment review
In each finalize cycle that fixes, the implementor SHALL judge the findings in each listed comment review, fix or decline each one under the same rules as a thread, and record one decision for the review by its id. A finding it declines SHALL go in the dispute log. A finding that a listed thread also holds SHALL be handled once, through the thread.

#### Scenario: Finding fixed
- **WHEN** a review's body names a defect within the approved scope, and the implementor confirms it
- **THEN** it fixes and commits the defect, and records the review as fixed

#### Scenario: Finding declined
- **WHEN** a review's body asks for a change the implementor does not make
- **THEN** the finding is in the dispute log with its author, what it asked for and why it was not fixed, and the review is recorded as declined

#### Scenario: Nothing to act on
- **WHEN** a review's body asks for no change
- **THEN** the implementor changes nothing and still records a decision for the review

#### Scenario: Body repeats a thread
- **WHEN** a review's body repeats a finding that an unresolved thread holds
- **THEN** the implementor makes one fix or one dispute entry for it

### Requirement: A decided review is saved as handled after the push
After a cycle's fixes are on the pull request, the workflow SHALL save each comment review that the cycle's report listed and the implementor recorded a decision for as handled, with the body that the report showed. It SHALL post nothing on the pull request for a review. The saved reviews SHALL last through every later cycle and review round of the run.

#### Scenario: Review handled with a commit
- **WHEN** the implementor records a decision for a review, commits a fix, and the push succeeds
- **THEN** the review does not count in the next cycle, and nothing is posted for it

#### Scenario: Review handled with no commit in the last cycle
- **WHEN** the third cycle handles a comment review without a new commit, and every check passed
- **THEN** the final check reads the pull request again, and finalize passes

#### Scenario: No decision for a review
- **WHEN** the report lists a comment review and the implementor records no decision for it
- **THEN** the review counts as feedback again in the next cycle

#### Scenario: Review edited after it was handled
- **WHEN** a reviewer edits the body of a review that was handled
- **THEN** the review counts as feedback again

#### Scenario: Push fails or fixer is blocked
- **WHEN** the cycle's push fails, or the implementor reports that it is blocked
- **THEN** no review is saved as handled

#### Scenario: A thread post fails in the same cycle
- **WHEN** the cycle's fixes are pushed, and the forge then refuses a reply or resolve on a thread
- **THEN** the reviews with a decision are still saved as handled

#### Scenario: Later review round
- **WHEN** round 1's finalize handled a review, and the reviewer sends feedback
- **THEN** the review does not count in the next round's finalize
