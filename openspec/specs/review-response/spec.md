# review-response Specification

## Purpose
TBD - created by archiving change add-review-page. Update Purpose after archive.

## Requirements

### Requirement: The run records each answer
When the run accepts an answer, a script SHALL save it as a file for its round in the run's artifacts folder and record it in the page it came from, before anything else in the round runs. The saved answer SHALL include each "File issue" choice. The implementor SHALL read the answers from that file. Each answer from the page SHALL carry the chosen option's label and wording along with its ID, so the implementor reads what the option said the next round would do. A plain-text answer from the Archon CLI or UI SHALL count as a merge when it is `merge`, and otherwise as feedback for the current round, with the text as its note. It SHALL keep the "File issue" choices already saved from that page. The summary comment SHALL reach the implementor as a note, and the implementor SHALL record a response to it like any other note.

#### Scenario: Feedback received
- **WHEN** the run accepts feedback from round 1's page
- **THEN** the artifacts folder holds round 1's answers as a file
- **AND** round 1's page shows them as a read-only record before the round's implementor starts

#### Scenario: Option wording carried
- **WHEN** the reviewer chooses "Check it in the next round", whose wording says the tester tries Retest live, and sends feedback
- **THEN** the saved answer holds that label and wording with the option's ID

#### Scenario: Merge received
- **WHEN** the run accepts a merge from a page
- **THEN** that page records that Merge was chosen and when

#### Scenario: Plain-text merge
- **WHEN** the reviewer answers the wait from the Archon CLI with the text `merge`
- **THEN** the run merges the pull request at the head the current page shows

#### Scenario: Summary comment
- **WHEN** feedback includes a summary comment asking to sort the size table
- **THEN** the implementor reads it as a note and records a response entry for it

#### Scenario: Plain-text feedback
- **WHEN** the reviewer answers the wait from the Archon UI with other text
- **THEN** the run starts a feedback round with that text as a note on the current page

#### Scenario: File issue choice saved
- **WHEN** the reviewer checks "File issue" on a factory item and merges
- **THEN** the saved answer holds that choice with the item's code

### Requirement: Only the current round's answer counts
The run SHALL act on an answer only when it carries the run's current round. An answer from an earlier round's page, or an empty answer such as a bare resume gives, MUST start nothing, and the run goes on waiting.

#### Scenario: Answer from an earlier page
- **WHEN** the run is waiting after round 2 and receives an answer that carries round 1
- **THEN** the run starts no round and does not merge
- **AND** goes on waiting

#### Scenario: Empty answer
- **WHEN** the run is waiting after round 2 and is resumed without an answer
- **THEN** the run starts no round, writes nothing, and waits at round 2's page again

### Requirement: A feedback round first merges in the base branch
Each feedback round SHALL start by merging in the latest tip of the base branch, and the pull request branch's remote tip when it moved, and resolving any conflicts. Each decision the merge needs SHALL be recorded in the decision log and ranked like any other agent decision. A conflict the round cannot resolve without a person SHALL be a red item on the next page. Code review SHALL cover the conflict resolutions with the rest of the round's changes.

#### Scenario: Base branch moved
- **WHEN** the base branch gained commits while the run waited
- **THEN** the round merges them into the pull request branch before addressing the feedback

#### Scenario: Conflict resolved with a judgment call
- **WHEN** resolving a conflict means choosing between the two sides' behavior
- **THEN** the decision log has an entry for the choice
- **AND** the next page ranks it with the other decisions

#### Scenario: Conflict needs a person
- **WHEN** the round cannot resolve a conflict without a person
- **THEN** the next page has a red item for the conflict

#### Scenario: Someone pushed to the branch
- **WHEN** the pull request branch's remote tip moved while the run waited
- **THEN** the round merges it in, without a force push

### Requirement: A feedback round addresses the feedback and publishes again
After the merge, an implementor SHALL address each answer, note, screenshot comment and command evidence comment on the branch. The round SHALL then run code review and the push, the archive steps when the archive had not passed, finalize, the ranking and the publish, write the next round's page, and wait again. The round's pushes SHALL follow the same rule as every push. There MUST be no limit on the number of feedback rounds. A round that changes no code SHALL still write a new page and wait.

#### Scenario: Feedback addressed
- **WHEN** the reviewer sends feedback
- **THEN** the run addresses it, runs code review, push, finalize, ranking and publish, writes the next round's page and waits again

#### Scenario: Many rounds
- **WHEN** the reviewer has sent feedback on every page so far
- **THEN** the next feedback still starts a round

#### Scenario: Nothing to change
- **WHEN** a round's feedback needs no code change
- **THEN** the round still writes a new page and waits

#### Scenario: Comment on command evidence
- **WHEN** the reviewer's feedback has a comment on a command evidence entry
- **THEN** the implementor addresses it as it addresses a screenshot comment

#### Scenario: Push still fails in a feedback round
- **WHEN** the round's push still fails after its repair, or fails for a reason left to a person
- **THEN** the run fails, no new page is written, and resuming the run starts the round again from the saved feedback and retries the push

### Requirement: The next page reflects the round
The next page's Description section SHALL open with a "Since round <n>" list of what happened since that round's page, in plain words without decision or dispute codes, each entry in the past tense: the answers whose work was done, the requests declined, the follow-up and factory issues filed, the branch's other commits since that page, what the round's code reviews found and what became of each finding, the base merge and the retest. An answer that needed no work SHALL NOT be listed.

#### Scenario: Summary of the round
- **WHEN** the page for round 2 is written
- **THEN** its Description section opens with "Since round 1" and a list of what round 1 did with the feedback, such as "Fixed the screenshot viewer's zoom."

#### Scenario: Summary without codes
- **WHEN** the round settles a dispute and records a decision for a later change
- **THEN** the next page's summary says so in plain words, without the dispute's or decision's code

#### Scenario: Answer that needed no work
- **WHEN** the reviewer keeps an agent decision as it is and sends feedback
- **THEN** the next page's "Since round" list does not mention it, and the page does not show the decision

#### Scenario: Declined request
- **WHEN** the reviewer sends a note and the implementor declines it
- **THEN** the next page's "Since round" list includes the implementor's note on it

#### Scenario: Commit from another step
- **WHEN** finalize's fixer commits a fix for a pull request comment during the round
- **THEN** the "Since round" list names that commit and links to it

#### Scenario: Round's code review
- **WHEN** round 3's code review finds a gap and the implementor declines to fix it
- **THEN** page 3's "Since round 2" list says code review found it and that it is on the page

#### Scenario: Code review finds nothing
- **WHEN** the round's code review runs and finds no problems
- **THEN** the "Since round" list says so

### Requirement: The late commit item lists the journeys its commits could affect
When commits that no code review read follow the accepted head, the page's Late commit item SHALL also list each acceptance journey those commits could affect, with its code, its title and the commit that touches it. The journeys SHALL be ones an acceptance round recorded exercising. When it lists a journey, it SHALL offer "Retest".

#### Scenario: Journeys affected
- **WHEN** a finalize fix pushed with code review off changes behavior that two journeys exercise
- **THEN** the next page's Late commit item lists both journeys, each with its code, title and the commit that touches it, and offers "Retest"

#### Scenario: No journey affected
- **WHEN** the commits after the accepted head affect no acceptance journey
- **THEN** the Late commit item lists no journeys and offers no "Retest"

#### Scenario: Reviewed fix
- **WHEN** a feedback round's fix changes behavior that a journey exercises, and the round's code review read it
- **THEN** the next page has no Late commit item for it and offers no "Retest" for it

### Requirement: A failed retest is a red item
A retest that does not pass SHALL be a red item, even when acceptance passed before. An acceptance failure SHALL stay on every page until an acceptance round passes, or until the reviewer answers it without asking for work and its problems stay as they were.

#### Scenario: Retest fails
- **WHEN** the retest's acceptance round does not pass
- **THEN** the round does not fix what it found
- **AND** the next page shows the failure as a red item, even when acceptance had passed before

#### Scenario: Acceptance failure persists
- **WHEN** acceptance failed, no acceptance round has passed since, and the reviewer has not answered it without asking for work
- **THEN** every later page still shows the acceptance failure

### Requirement: Feedback that needs a spec change is declined, then asked about
The implementor MUST NOT make a change that would alter approved behavior. It SHALL log a dispute, and the next page SHALL show it as an item, orange unless its gap should block the merge, with three options: a specific spec edit, which the page describes in plain words without quoting it, filing a follow-up issue, or dropping it. A request that needs a new capability or a large revision SHALL get only the follow-up and drop options.

#### Scenario: Feedback would change approved behavior
- **WHEN** an answer asks for behavior the specs rule out
- **THEN** the implementor does not make the change and logs a dispute
- **AND** the next page shows it as an orange item with the spec edit, follow-up and drop options

#### Scenario: Large request
- **WHEN** the request would need a new capability or a large revision
- **THEN** the item offers only the follow-up and drop options

#### Scenario: Spec edit option
- **WHEN** the dispute's entry records an edit that replaces a test rule's wording
- **THEN** the spec edit option says in plain words what the edit changes, without the replacement wording

### Requirement: The reviewer's choice on a spec change is carried out
Choosing the spec edit SHALL make the next round make the edit the dispute's entry records, changing the spec and the code together: in the change's delta when the archive has not passed, and in `openspec/specs/` when it has. The page after it SHALL show the spec change. Choosing follow-up or drop SHALL close the dispute without a code change. Follow-up SHALL also file an issue for it, as for any follow-up answer.

#### Scenario: Spec edit chosen
- **WHEN** the reviewer chooses the spec edit and sends feedback
- **THEN** the next round changes the spec and the code together, in the delta before the archive passes and in `openspec/specs/` after it
- **AND** the page after it shows the spec change

#### Scenario: Follow-up chosen
- **WHEN** the reviewer chooses the follow-up and sends feedback with work on another item
- **THEN** the next round files a follow-up issue for it and closes the dispute without changing code, naming the issue in its response

#### Scenario: Spec edit recorded in the log
- **WHEN** the reviewer chooses the spec edit, and the implementor records the edit it made in the dispute's log entry
- **THEN** no later page shows the dispute

### Requirement: Merge
On a merge answer, the run SHALL merge the pull request at the head the page showed, file the follow-up and factory issues the reviewer chose, and end. It MUST NOT merge while the round's archive or finalize has failed, whatever the answer came from; it SHALL ask again, saying why.

#### Scenario: Merge accepted
- **WHEN** the reviewer merges from a page that shows the branch's current head
- **THEN** the pull request is merged at that head and the run ends

#### Scenario: A failure hides Merge
- **WHEN** a plain-text `merge` arrives while the round's finalize has failed
- **THEN** the run does not merge, and asks again, saying finalize failed

### Requirement: The run handles each merge outcome
When the forge refuses the merge for the repository's rules, the run SHALL ask again with the forge's reason, without a round. When the forge cannot say whether the merge happened, the run SHALL read the pull request back and act on what it finds. When the pull request was merged or closed outside the run, the next answer SHALL end the run: as merged when it was merged, and as failed when it was closed.

#### Scenario: Repository rules refuse the merge
- **WHEN** the forge refuses the merge because the repository requires an approval
- **THEN** the run asks again with the forge's reason and starts no round

#### Scenario: Merge result unclear
- **WHEN** the forge cannot say whether the merge happened
- **THEN** the run reads the pull request back, and ends as merged when it was merged, or asks again when it was not

#### Scenario: Merged outside the run
- **WHEN** the person merged the pull request on the forge and then answers the wait
- **THEN** the run ends as merged

#### Scenario: Closed outside the run
- **WHEN** the pull request was closed on the forge and the person answers the wait
- **THEN** the run ends as failed, naming the closed pull request

### Requirement: A refused merge runs another round
When the forge refuses the merge, because the branch moved or no longer merges cleanly, the run SHALL run a round with no feedback: it merges in the base branch, resolves conflicts, finalizes, writes a new page that says why the merge was refused, and waits again.

#### Scenario: Branch no longer merges
- **WHEN** the base branch changed after the page was written and the merge is refused for a conflict
- **THEN** the run merges in the base branch, resolves the conflict, finalizes and writes a new page
- **AND** the new page says why the merge was refused

#### Scenario: Head moved
- **WHEN** someone pushed to the branch after the page was written
- **THEN** the merge is refused, and the run brings the push in and writes a new page

### Requirement: A resumed run continues its review round
When a run that failed during a review round is resumed, it SHALL continue that round from the answers already saved. Resuming MUST NOT write over an earlier round's page or answers.

#### Scenario: Failed round resumed
- **WHEN** an agent in round 2 fails outright and the run is resumed
- **THEN** the run runs round 2 again from round 1's saved answers
- **AND** round 1's page and answers are unchanged

### Requirement: The latest page can be found
The `implement-on-archon` skill in `human-workflows/archon/` SHALL give the person the review page's address when the run waits, and SHALL, given a change name or a pull request, find the run and give its latest page's address. Given a change name, the skill SHALL look first in the runs of the change's Archon item. It SHALL scan recent runs, matching the change input or the pull request recorded in `pull-request.json`, when it is given a pull request or when no run on the item has a review page. A failed read of the item SHALL be reported, not treated as an item with no runs.

#### Scenario: Run waits
- **WHEN** a run the skill started publishes its package and waits
- **THEN** the skill gives the person the latest page's address

#### Scenario: Lookup by change or pull request
- **WHEN** the person asks the skill for the review page of a change name or a pull request
- **THEN** the skill finds that change's run and gives its latest page's address

#### Scenario: Lookup through the change's item
- **WHEN** the person asks for a change's review page and runs on the change's item have review pages
- **THEN** the skill gives the latest page of the newest of those runs

#### Scenario: Run on no item
- **WHEN** the person asks for a change's review page and the change's only run with a page belongs to no item, such as a run started before this change or by an evaluation
- **THEN** the skill finds it by scanning recent runs and gives its latest page's address

#### Scenario: Item cannot be read
- **WHEN** reading the change's item fails
- **THEN** the skill reports the error and does not scan recent runs in its place

### Requirement: A review round reviews the chosen late commits
Choosing "Run a review round" on a Late commit item SHALL make the next round's code review start before the earliest commit that item names, so that review covers those commits as well as the round's own changes: the reviewer reviews them, the implementor fixes what it finds, and the reviewer checks the fixes. The implementor SHALL record the answer as needing no change of its own.

#### Scenario: Review round chosen
- **WHEN** the reviewer chooses "Run a review round" on a commit that landed after acceptance, and sends feedback
- **THEN** the next round's code review covers that commit along with the round's own commits
- **AND** the next page has no Late commit item for it

### Requirement: A commit stays until its review round reads it
A commit sent to a review round SHALL leave the Late commit items only once that review has read it, or a later answer picks another option for it, whatever the response says. A note, a merge or a blank answer SHALL NOT take it back.

#### Scenario: Review never read the commit
- **WHEN** the reviewer chooses "Run a review round" on a late commit and the next round's code review fails before it records a result
- **THEN** the next page still has the Late commit item for that commit

### Requirement: A follow-up answer files an issue
When a feedback round starts, the workflow SHALL file one GitHub issue for each answer that chose a follow-up, titled with the item's title as the page showed it, with the item's text, its decision or dispute log entry and the answer's note. It SHALL record the issue's link on the saved answer, and the round's implementor SHALL name the issue in its response.

#### Scenario: Follow-up chosen
- **WHEN** the reviewer chooses "File a follow-up issue" on a dispute and sends feedback with work on another item
- **THEN** the next round files one issue titled with the item's title, holding the dispute's log entry
- **AND** the next page's "Since round" list links to the issue

### Requirement: The follow-up option says what it does
Each follow-up option SHALL read "File a follow-up issue" and say that the next round files a GitHub issue and changes nothing in this pull request. The wording SHALL be the workflow's, whatever the ranking wrote.

#### Scenario: The ranking words the option
- **WHEN** the ranking words a follow-up option "Define a follow-up change"
- **THEN** the page shows "File a follow-up issue" with the workflow's wording

### Requirement: A follow-up issue is filed once
A follow-up or factory issue that cannot be filed in a feedback round SHALL be an orange Failure item on the next page, and each later round SHALL try to file it again until it is filed or the reviewer answers that failure without asking for work. A resumed round SHALL file only the issues still missing, and SHALL find an issue it already filed instead of filing it again. A follow-up chosen again on a later page SHALL file a new issue.

#### Scenario: Issue cannot be filed
- **WHEN** the forge refuses the issue
- **THEN** the next page has an orange Failure item saying an issue could not be filed

#### Scenario: Resumed round
- **WHEN** a round is resumed after it filed its issues
- **THEN** no issue is filed twice

#### Scenario: Follow-up again on a later page
- **WHEN** an item sent to a follow-up comes back because it changed, and the reviewer chooses a follow-up again
- **THEN** the round files a new issue for it

#### Scenario: Filed in a later round
- **WHEN** an issue cannot be filed in round 2, and the reviewer answers page 2's failure item with "Fix it in the next round"
- **THEN** round 3 files the issue

#### Scenario: Reviewer takes it on
- **WHEN** the reviewer answers the failure item with "Leave it for me to handle"
- **THEN** later rounds do not try to file that issue again

### Requirement: A "File issue" choice files a factory issue
When a feedback round starts, the workflow SHALL file one GitHub issue in `Codagent-AI/agent-workflows`, whatever repository the run is in, for each factory item whose "File issue" box the reviewer checked, and none for an item left unchecked. The issue SHALL be titled with the item's title and hold its summary and details, the reviewer's note and the run's ID. Because the issue is public and the run's repository may be private, the workflow SHALL add the repository's name and a link to the pull request only when the run is in `Codagent-AI/agent-workflows` itself. The issue's link SHALL be recorded on the saved answer.

#### Scenario: File issue checked
- **WHEN** the reviewer checks "File issue" on a factory item, adds a note and sends feedback from a run in another repository
- **THEN** the next round files one issue in `Codagent-AI/agent-workflows` titled with the item's title, holding its summary, details, the note and the run's ID
- **AND** the workflow adds neither the run's repository nor its pull request to the issue

#### Scenario: File issue checked in the pack's own repository
- **WHEN** the reviewer checks "File issue" on a factory item in a run in `Codagent-AI/agent-workflows`
- **THEN** the issue also links the pull request

#### Scenario: File issue left unchecked
- **WHEN** the reviewer sends feedback without checking a factory item's "File issue" box
- **THEN** no issue is filed for it

### Requirement: Factory issues are filed after a merge
On a merge answer, the run SHALL file the factory issues the reviewer chose after the merge succeeds, even when the pull request was merged elsewhere first. A filing failure MUST NOT block or undo the merge. The run's final status SHALL name each issue it could not file, its artifacts folder SHALL keep that issue's title and body, and the run SHALL NOT try again. After a refused merge, the next round or a later merge SHALL file them.

#### Scenario: Merge with a factory issue
- **WHEN** the reviewer checks "File issue" on a factory item and merges
- **THEN** the pull request is merged, then the issue is filed, and the run ends

#### Scenario: Issue cannot be filed after a merge
- **WHEN** the merge succeeds and the forge refuses the issue
- **THEN** the pull request stays merged, the run's final status names the issue, and the artifacts folder keeps its title and body

#### Scenario: Merge refused
- **WHEN** the reviewer checks "File issue" and merges, and the forge refuses the merge because the branch no longer merges cleanly
- **THEN** the round that follows files the issue as it starts

#### Scenario: Merge refused by a repository rule
- **WHEN** the reviewer checks "File issue" and merges, the forge refuses the merge because a required approval is missing, and the reviewer later answers `merge` from the Archon CLI and the merge succeeds
- **THEN** the issue is filed after that merge

#### Scenario: Merged elsewhere first
- **WHEN** the pull request was merged on GitHub before the reviewer's merge answer with "File issue" checked arrives
- **THEN** the issue is filed and the run ends

### Requirement: The skill follows the run through review
After it gives a review page's address, the `implement-on-archon` skill SHALL keep watching the run in the background, with a script that uses no model time, until the run ends.

#### Scenario: Watch after the page
- **WHEN** the skill gives the person a review page's address
- **THEN** it keeps watching the run without the person asking

### Requirement: The skill reports a submitted answer
When the pause at the review page is answered, from the page or from Archon's CLI or UI, the skill SHALL tell the person that it got the answer and whether it was a merge, feedback or a note, and SHALL keep watching. After feedback or a note, it SHALL say that it is watching the next round.

#### Scenario: Feedback submitted
- **WHEN** the person sends feedback from the review page
- **THEN** the skill says it got feedback and is watching the next round

#### Scenario: Merge submitted
- **WHEN** the person chooses merge on the review page
- **THEN** the skill says it got a merge and keeps watching the run

#### Scenario: Note from the CLI
- **WHEN** the person answers the wait with a plain-text note from Archon's CLI
- **THEN** the skill says it got a note and is watching the next round

### Requirement: Each new round's page is given
When the run pauses at the next round's review page, the skill SHALL give the person that page's address and keep watching.

#### Scenario: Next round
- **WHEN** the run pauses at review round 2 after the person's feedback on round 1
- **THEN** the skill gives the round 2 page's address and keeps watching

### Requirement: The watch ends with the run
The skill SHALL stop watching when the run completes, fails or is cancelled. After a merge it SHALL report the merged pull request, and after the pull request is closed it SHALL report that it was closed. A failed run SHALL be investigated as any failed run is.

#### Scenario: Merged
- **WHEN** the run completes after merging the pull request
- **THEN** the skill stops watching and reports the merged pull request

#### Scenario: Closed
- **WHEN** the run ends because the pull request was closed
- **THEN** the skill stops watching and reports that the pull request was closed

#### Scenario: Failed
- **WHEN** the run fails during a feedback round
- **THEN** the skill stops watching and investigates the failure

### Requirement: A long review does not end the watch
The watch SHALL NOT end, or tell the person anything, because an answer takes a long time.

#### Scenario: Review waits more than a day
- **WHEN** the review page has waited for an answer for more than a day
- **THEN** the skill is still watching, and has said nothing more since giving the page

### Requirement: An answer that nothing continues is reported
When the pause has been answered and the run has not started again within 10 minutes, the skill SHALL use the `serve` skill to get a server running and SHALL keep watching, giving the run a further 10 minutes to continue. When `serve` cannot get a server running, or the run has still not continued after that time, the skill SHALL tell the person once that something has to continue the run, naming `archon serve` and `archon workflow wake`, and SHALL keep watching.

#### Scenario: No server running
- **WHEN** the person answers from Archon's CLI and nothing continues the run for 10 minutes
- **THEN** the skill uses `serve` to start a server and keeps watching

#### Scenario: A server cannot be started
- **WHEN** nothing continues the run for 10 minutes and `serve` cannot get a server running
- **THEN** the skill says the run needs `archon serve` or `archon workflow wake` to continue

#### Scenario: A server runs and the run still does not continue
- **WHEN** a server is running and the run has not continued 10 minutes after the skill used `serve`
- **THEN** the skill says so once, names `archon workflow wake`, and keeps watching without repeating it

### Requirement: The watch can be picked up again
Given a change name in a later session, the skill SHALL look first for an open run on the change's item, whether or not it has a review page yet, and otherwise find the run as it finds the latest page. It SHALL watch the run as above when the run has not ended, and report how it ended when it has.

#### Scenario: New session
- **WHEN** the person asks the skill in a new session to watch a change whose run waits at its review page
- **THEN** the skill gives the latest page's address and watches the run

#### Scenario: Run before its first page
- **WHEN** the person asks the skill to watch a change whose run on the item is still in its first round, and an earlier failed run on the item has a review page
- **THEN** the skill watches the open run, not the earlier one

### Requirement: The run waits after publishing the review page
When the run publishes a review page, it SHALL pause after publishing the review package, at a wait that the review page, the Archon CLI or the Archon UI can answer. The wait MUST have no time limit, and the run keeps its worktree while it waits.

#### Scenario: Page published
- **WHEN** the run publishes its package with a review page
- **THEN** the run pauses until the reviewer sends feedback or merges

#### Scenario: No page
- **WHEN** a launch sets `review_page: false` or `stop_after: acceptance`
- **THEN** the run publishes no page and ends without waiting

### Requirement: The review page address comes from a running server
Before the `implement-on-archon` skill gives a review page's address, or watches a run again in a later session, it SHALL use the `serve` skill to make sure a server is running, and SHALL give the page's address from the server `serve` reports.

#### Scenario: Page published
- **WHEN** a run publishes its page and no server is running
- **THEN** the skill uses `serve` to start one and gives the page's address from that server

#### Scenario: Watch picked up in a new session
- **WHEN** the person asks the skill in a new session to watch a run that waits at its page and no server is running
- **THEN** the skill uses `serve` first, then gives the page's address and watches the run

### Requirement: Stopping a server is left to the person
The `implement-on-archon` skill SHALL NOT stop an `archon serve` server. It MAY use `serve` to reuse or start one.

#### Scenario: Another session's server
- **WHEN** a server started by another session is running
- **THEN** the skill reuses it and does not stop it

### Requirement: Answered decisions and disputes stay closed
Once the reviewer's answer closes a decision or dispute under the answer and work-closure rules, it SHALL stay closed on every later page, whatever later happens to its log entry's text, including a reworded title, an added line or a change of formatting. A new problem with something already answered SHALL be logged as a new entry, which the next page shows.

#### Scenario: Kept decision is edited
- **WHEN** the reviewer keeps an agent decision as it is, and a later round adds a line in bold to its log entry
- **THEN** no later page shows the decision

#### Scenario: Kept dispute is renamed
- **WHEN** the reviewer keeps a dispute as it is, and a later round renames it
- **THEN** no later page shows the dispute

#### Scenario: New problem after an answer
- **WHEN** the reviewer kept a decision, and a later round finds that the decision breaks another behavior
- **THEN** the round logs a new decision entry with its own code, and the next page shows it

### Requirement: Asked-for work keeps an item open until it is done
An answer that asks for work SHALL keep its item open until the round's response for that item says the work was done, settled or needed no change. When the response declines the work, or has no entry for the item, the item SHALL show again on the next page. A late commit sent to a review round, a retest and a requested review finding SHALL close as their own requirements say.

#### Scenario: Work done
- **WHEN** the reviewer chooses an option that asks for work on an agent decision, and the round's response says it was done
- **THEN** the next page does not show the decision

#### Scenario: Work declined
- **WHEN** the round's response declines the work an answer asked for
- **THEN** the next page shows the item again, and its "Since round" list includes the implementor's note

#### Scenario: No response for the item
- **WHEN** the round's response has no entry for an item whose answer asked for work
- **THEN** the next page shows the item again

### Requirement: Work that needs a spec change becomes a dispute
When the round's response says the asked-for work needs a spec change and names the dispute it logged for it, the item SHALL close and that dispute SHALL show on the next page. When the response names no such dispute, the item SHALL stay open.

#### Scenario: Work needs a spec change
- **WHEN** the reviewer asks for work on a decision that approved behavior rules out, and the implementor logs a spec-change dispute and names it in its response
- **THEN** the next page shows the dispute and not the decision

#### Scenario: No dispute named
- **WHEN** the response says the work needs a spec change and names no dispute
- **THEN** the next page shows the decision again

### Requirement: An item its answer did not cover stays open
An item on a page whose saved answer has no choice for it SHALL stay open, subject to the rule for factory items that have already been shown.

#### Scenario: Page answered with a note only
- **WHEN** the reviewer answers a page with a plain-text note and no item choices
- **THEN** the unanswered items stay open, subject to the rule for factory items that have already been shown

### Requirement: A failure answered with no work comes back when it changes
A failed checklist row, a failed step or a failed acceptance that the reviewer answered without asking for work SHALL stay off later pages until the checklist row behind it or the failed step's problems change. Then it SHALL show again, as a new failure.

#### Scenario: Answered row changes
- **WHEN** the reviewer leaves a checklist row that was not verified, and a later retest fails it
- **THEN** the next page shows the row again, as failed

#### Scenario: Left failure fails again
- **WHEN** the reviewer leaves a failed checklist row, and a later retest fails it again with new evidence
- **THEN** the next page shows the row again

#### Scenario: Same failure
- **WHEN** the reviewer leaves a failed finalize, and the next round's finalize fails with the same problems
- **THEN** the next page does not show the failure

### Requirement: A log entry written for an answer closes with it
When the implementor logs a decision or dispute while carrying out an answer, its response SHALL name that entry with the answered item. The entry SHALL close with the answer when the response says the work was done, settled or needed no change. A dispute logged because the request needs a spec change SHALL stay open, as SHALL an entry that no response names.

#### Scenario: Rule change the reviewer asked for
- **WHEN** the reviewer chooses an option that changes a rule, and the implementor logs a decision recording the new rule and names it in its response
- **THEN** the next page does not show that decision

#### Scenario: Entry not named
- **WHEN** the implementor logs a decision in a feedback round and its response does not name it
- **THEN** the next page shows the decision as an agent decision

#### Scenario: Spec-change dispute named
- **WHEN** the implementor declines a request as a spec change, logs the dispute and names it in its response
- **THEN** the next page shows the dispute

### Requirement: Feedback that asks for no work is refused
The run SHALL refuse feedback in which no choice asks for work and there is no note, Other text, summary comment, screenshot comment or command evidence comment, whichever way it arrives. It SHALL start no round and ask again, saying why and that Merge files the chosen issues. When the round's archive or finalize failed, such feedback SHALL still start a round, to retry it.

#### Scenario: Only accepts and follow-ups
- **WHEN** the run receives feedback that accepts every item and chooses a follow-up on one, with no note or comment
- **THEN** the run starts no round and asks again, saying the feedback asks for no work and that Merge files the follow-up issue

#### Scenario: Only "File issue" checks
- **WHEN** the run receives feedback whose only content is "File issue" checked on a factory item
- **THEN** the run starts no round and asks again

#### Scenario: A note asks for work
- **WHEN** the reviewer accepts every item and writes a summary comment, and sends feedback
- **THEN** the run starts a round, and the implementor addresses the comment

#### Scenario: Plain text
- **WHEN** the reviewer answers the wait from the Archon CLI with text other than `merge`
- **THEN** the run starts a round with that text as a note

#### Scenario: Finalize failed
- **WHEN** the round's finalize failed, and the reviewer sends feedback that asks for no work
- **THEN** the run starts a round, which runs finalize again

### Requirement: The run reads what each answer asks from its page
The run SHALL take each chosen option's kind, label and wording from the page it published, not from the answer it receives. The kind SHALL decide whether the choice accepts the item, files a follow-up issue or asks the next round for work.

#### Scenario: Answer claims another kind
- **WHEN** an answer chooses an option the page offered as accepting the item, and the answer says the option asks for work
- **THEN** the run treats the choice as accepting the item

#### Scenario: Unfamiliar option id
- **WHEN** the ranking offered an option with the id `keep-earlier` and the kind that accepts the item, and the reviewer chooses it
- **THEN** the run treats the choice as accepting the item, and the item stays off later pages

### Requirement: Follow-up issues are filed after a merge
On a merge answer, the run SHALL file a follow-up issue for each answer on the page that chose a follow-up, after the merge succeeds, as it files factory issues. A filing failure MUST NOT block or undo the merge. The run's final status SHALL name each issue it could not file, and its artifacts folder SHALL keep that issue's title and body. After a refused merge, the next round or a later merge SHALL file them.

#### Scenario: Merge with a follow-up
- **WHEN** the reviewer chooses a follow-up on a dispute and merges
- **THEN** the pull request is merged, then one issue is filed for the dispute, and the run ends

#### Scenario: Follow-up cannot be filed after a merge
- **WHEN** the merge succeeds and the forge refuses the follow-up issue
- **THEN** the pull request stays merged, the run's final status names the issue, and the artifacts folder keeps its title and body

#### Scenario: Merge refused
- **WHEN** the reviewer chooses a follow-up and merges, and the forge refuses the merge because the branch no longer merges cleanly
- **THEN** the round that follows files the follow-up issue as it starts

### Requirement: Retest reruns the journeys a late commit could affect
Choosing Retest SHALL make the next round rerun the listed journeys in an acceptance round, and that round's screenshots and command evidence SHALL join the page as a new acceptance round. When that acceptance round passes, the commits the page listed SHALL leave the Late commit item.

#### Scenario: Retest chosen
- **WHEN** the reviewer chooses Retest and sends feedback
- **THEN** the next round reruns the listed journeys in an acceptance round
- **AND** the page after it shows that round's screenshots and command evidence as a new acceptance round

#### Scenario: Retest passes
- **WHEN** the retest's acceptance round passes
- **THEN** the page after it has no Late commit item for the commits the page listed

### Requirement: Answered items stay off later pages
A failure the round fixed, a dispute the reviewer settled and an item whose answer the round carried out MUST NOT appear on the next page. A settled dispute SHALL stay in the dispute log. An answer whose every choice accepts the item or files a follow-up, with no note or Other text, SHALL close the item. A blank note on an item without a question SHALL accept it for every source it covers; a written one SHALL reach the round as feedback and SHALL NOT close the item.

#### Scenario: Failure fixed
- **WHEN** the round fixes a failure that was a red item
- **THEN** the next page does not show that item

#### Scenario: Dispute settled
- **WHEN** the reviewer settled a dispute in their feedback
- **THEN** the next page does not show it as an item
- **AND** its dispute log still has the entry

#### Scenario: Accepted item
- **WHEN** the reviewer keeps an agent decision as it is and sends feedback with work on another item
- **THEN** the next page does not show the decision

#### Scenario: Yellow item without a question
- **WHEN** the reviewer sends feedback with a yellow item's note box blank
- **THEN** later pages do not show the item

#### Scenario: Note on a yellow item without a question
- **WHEN** the reviewer writes a note in a yellow item's note box and sends feedback
- **THEN** the round's implementor addresses the note, and the item can show on the next page

### Requirement: A factory item stays off later pages once shown
A factory item SHALL stay off later pages once a page has shown it, whether or not its issue was filed, until its problem changes. A decision or dispute it stood in for SHALL stay closed after that page, as an answered one does. A failed acceptance it stood in for SHALL rest with it, and SHALL show again once its problems change. A filed factory issue SHALL appear in the next page's "Since round <n>" list with its link.

#### Scenario: Factory item not filed
- **WHEN** page 1 shows a factory item and the reviewer sends feedback without checking "File issue"
- **THEN** page 2 does not show the item

#### Scenario: Bad evidence stays the same
- **WHEN** page 1 shows a factory item for a duplicate command evidence record, and round 1 leaves the evidence as it was
- **THEN** page 2 does not show the item

#### Scenario: Factory item filed
- **WHEN** the reviewer checks "File issue" on a factory item and sends feedback
- **THEN** the next page's "Since round" list links to the issue, and the page does not show the item

#### Scenario: Stood-in decision is edited
- **WHEN** page 1 shows a factory item standing in for a decision, and round 1 changes the decision's title
- **THEN** page 2 does not show the decision

#### Scenario: Stood-in acceptance failure changes
- **WHEN** page 1 shows a factory item standing in for a failed acceptance, and a later acceptance round fails with other problems
- **THEN** the next page shows the acceptance failure again

### Requirement: A bad response entry is mended or set aside
An entry whose item is the text of the answer's note, or its start, and whose status is valid SHALL become the note's entry when no other entry answers the note. Any other entry with an unknown item or status SHALL be set aside: it settles nothing, is kept in a copy of the implementor's file, and is named in the check's problems. A log code that does not exist SHALL be dropped from its entry and named. Valid entries SHALL count as before.

#### Scenario: Note text used as the item
- **WHEN** the answer had a note, and the implementor's entry for it gives the note's text as its item
- **THEN** the entry counts as the note's entry, and the check passes

#### Scenario: Entries that name page item IDs
- **WHEN** the implementor's entries name page item IDs such as `orange-1` instead of the items' sources
- **THEN** those entries settle nothing and are kept in a copy of the file, the check names each one, and the answered items show again on the next page

#### Scenario: Page item ID while the note is unanswered
- **WHEN** the answer had a note that no entry answers, and an entry names the page item `orange-1`
- **THEN** that entry is set aside and named, and the note stays unanswered

#### Scenario: One bad entry among good ones
- **WHEN** two entries are valid and a third names an unknown status
- **THEN** the two valid entries count, and the third is set aside and named

#### Scenario: Log code that does not exist
- **WHEN** an entry names the dispute `DISPUTE-99`, which no log has
- **THEN** the entry counts without that code, and the check names the code
