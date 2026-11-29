# Spec Delta

## ADDED Requirements

### Requirement: A "File issue" choice files a factory issue
When a feedback round starts, the workflow SHALL file one GitHub issue in `Codagent-AI/agent-workflows`, whatever repository the run is in, for each factory item whose "File issue" box the reviewer checked, and none for an item left unchecked. The issue SHALL be titled with the item's title and hold its summary and details, the reviewer's note, a link to the pull request and the run's ID. Its link SHALL be recorded on the saved answer.

#### Scenario: File issue checked
- **WHEN** the reviewer checks "File issue" on a factory item, adds a note and sends feedback from a run in another repository
- **THEN** the next round files one issue in `Codagent-AI/agent-workflows` titled with the item's title, holding its summary, details, the note, the pull request's link and the run's ID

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

### Requirement: A factory item rests after its page
A factory item SHALL stay off later pages once a page has shown it, whether or not its issue was filed, until its problem changes. A decision, dispute or failed acceptance it stood in for SHALL rest with it, and SHALL show again once it changes. A filed factory issue SHALL appear in the next page's "Since round <n>" list with its link.

#### Scenario: Factory item not filed
- **WHEN** page 1 shows a factory item and the reviewer sends feedback without checking "File issue"
- **THEN** page 2 does not show the item

#### Scenario: Bad evidence stays the same
- **WHEN** page 1 shows a factory item for a duplicate command evidence record, and round 1 leaves the evidence as it was
- **THEN** page 2 does not show the item

#### Scenario: Factory item filed
- **WHEN** the reviewer checks "File issue" on a factory item and sends feedback
- **THEN** the next page's "Since round" list links to the issue, and the page does not show the item

#### Scenario: Stood-in decision changes
- **WHEN** page 1 shows a factory item standing in for a decision, and round 1 changes the decision's title
- **THEN** page 2 shows the decision, in a factory item or a concern

## MODIFIED Requirements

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

### Requirement: The next page reflects the round
The next page's Description section SHALL open with a "Since round <n>" list of what happened since that round's page, in plain words without decision or dispute codes, each entry in the past tense: the answers whose work was done, the follow-up and factory issues filed, the branch's other commits since that page, what the round's code reviews found and what became of each finding, the base merge and the retest. An answer that needed no work SHALL NOT be listed.

#### Scenario: Summary of the round
- **WHEN** the page for round 2 is written
- **THEN** its Description section opens with "Since round 1" and a list of what round 1 did with the feedback, such as "Fixed the screenshot viewer's zoom."

#### Scenario: Summary without codes
- **WHEN** the round settles a dispute and records a decision for a later change
- **THEN** the next page's summary says so in plain words, without the dispute's or decision's code

#### Scenario: Answer that needed no work
- **WHEN** the reviewer keeps an agent decision as it is and sends feedback
- **THEN** the next page's "Since round" list does not mention it, and the page does not show the decision

#### Scenario: Commit from another step
- **WHEN** finalize's fixer commits a fix for a pull request comment during the round
- **THEN** the "Since round" list names that commit and links to it

#### Scenario: Round's code review
- **WHEN** round 3's code review finds a gap and the implementor declines to fix it
- **THEN** page 3's "Since round 2" list says code review found it and that it is on the page

#### Scenario: Code review finds nothing
- **WHEN** the round's code review runs and finds no problems
- **THEN** the "Since round" list says so

### Requirement: Settled and answered items stay off later pages
A failure the round fixed, a dispute the reviewer settled, and an item the reviewer answered that needed no further work MUST NOT appear on the next page as items. A settled dispute SHALL stay in the dispute log. An item whose answer asked for no work, by keeping, leaving, dropping or following it up with no note or Other text, SHALL stay off later pages, failed steps and failed checklist rows included, until its text changes, or a failed step's problems, whatever the response said. An item without a question, sent with its note blank, SHALL count as answered with no work for every source it covers. Its note, when the reviewer writes one, SHALL reach the round as feedback, and the item SHALL NOT rest.

#### Scenario: Failure fixed
- **WHEN** the round fixes a failure that was a red item
- **THEN** the next page does not show that item

#### Scenario: Dispute settled
- **WHEN** the reviewer settled a dispute in their feedback
- **THEN** the next page does not show it as an item
- **AND** its dispute log still has the entry

#### Scenario: Answered row changes
- **WHEN** the reviewer leaves a checklist row that was not verified, and a later retest fails it
- **THEN** the next page shows the row again, as failed

#### Scenario: Kept dispute changes
- **WHEN** the reviewer keeps a dispute as it is, the round's response says it needed no change, and a later round renames the dispute
- **THEN** the next page shows the dispute again

#### Scenario: Yellow item without a question
- **WHEN** the reviewer sends feedback with a yellow item's note box blank
- **THEN** the next page does not show the item until its text changes

#### Scenario: Note on a yellow item without a question
- **WHEN** the reviewer writes a note in a yellow item's note box and sends feedback
- **THEN** the round's implementor addresses the note, and the item can show on the next page

### Requirement: Merge
On a merge answer, the run SHALL merge the pull request at the head the page showed, file the factory issues the reviewer chose, and end. It MUST NOT merge while the round's archive or finalize has failed, whatever the answer came from; it SHALL ask again, saying why.

#### Scenario: Merge accepted
- **WHEN** the reviewer merges from a page that shows the branch's current head
- **THEN** the pull request is merged at that head and the run ends

#### Scenario: A failure hides Merge
- **WHEN** a plain-text `merge` arrives while the round's finalize has failed
- **THEN** the run does not merge, and asks again, saying finalize failed

### Requirement: The follow-up option says what it does
Each follow-up option SHALL read "File a follow-up issue" and say that the next round files a GitHub issue and changes nothing in this pull request. The wording SHALL be the workflow's, whatever the ranking wrote.

#### Scenario: The ranking words the option
- **WHEN** the ranking words a follow-up option "Define a follow-up change"
- **THEN** the page shows "File a follow-up issue" with the workflow's wording

### Requirement: A follow-up issue is filed once
A follow-up or factory issue that cannot be filed in a feedback round SHALL be an orange Failure item on the next page, and each later round SHALL try to file it again until it is filed or the reviewer answers that failure without asking for work. A resumed round SHALL file only the issues still missing, and SHALL find an issue it already filed instead of filing it again.

#### Scenario: Issue cannot be filed
- **WHEN** the forge refuses the issue
- **THEN** the next page has an orange Failure item saying an issue could not be filed

#### Scenario: Resumed round
- **WHEN** a round is resumed after it filed its issues
- **THEN** no issue is filed twice

#### Scenario: Filed in a later round
- **WHEN** an issue cannot be filed in round 2, and the reviewer answers page 2's failure item with "Fix it in the next round"
- **THEN** round 3 files the issue

#### Scenario: Reviewer takes it on
- **WHEN** the reviewer answers the failure item with "Leave it for me to handle"
- **THEN** later rounds do not try to file that issue again
