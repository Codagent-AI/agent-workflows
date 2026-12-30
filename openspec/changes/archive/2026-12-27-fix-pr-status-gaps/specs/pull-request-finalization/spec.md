# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
