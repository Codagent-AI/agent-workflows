## MODIFIED Requirements

### Requirement: The latest page can be found
The `implement-change` skill in `human-workflows/archon/` SHALL give the person the review page's address when the run waits, and SHALL, given a change name or a pull request, find the run and give its latest page's address. Given a change name, the skill SHALL look first in the runs of the change's Archon item. It SHALL scan recent runs, matching the change input or the pull request recorded in `pull-request.json`, when it is given a pull request or when no run on the item has a review page. A failed read of the item SHALL be reported, not treated as an item with no runs.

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

## ADDED Requirements

### Requirement: The skill follows the run through review
After it gives a review page's address, the `implement-change` skill SHALL keep watching the run in the background, with a script that uses no model time, until the run ends.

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
When the pause has been answered and the run has not started again within 10 minutes, the skill SHALL tell the person that something has to continue the run, naming `archon serve` and `archon workflow wake`, and SHALL keep watching.

#### Scenario: No server running
- **WHEN** the person answers from Archon's CLI and nothing continues the run for 10 minutes
- **THEN** the skill says the run needs `archon serve` or `archon workflow wake` to continue

### Requirement: The watch can be picked up again
Given a change name in a later session, the skill SHALL look first for an open run on the change's item, whether or not it has a review page yet, and otherwise find the run as it finds the latest page. It SHALL watch the run as above when the run has not ended, and report how it ended when it has.

#### Scenario: New session
- **WHEN** the person asks the skill in a new session to watch a change whose run waits at its review page
- **THEN** the skill gives the latest page's address and watches the run

#### Scenario: Run before its first page
- **WHEN** the person asks the skill to watch a change whose run on the item is still in its first round, and an earlier failed run on the item has a review page
- **THEN** the skill watches the open run, not the earlier one
