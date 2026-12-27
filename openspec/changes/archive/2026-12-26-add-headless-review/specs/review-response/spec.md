# Spec Delta

## ADDED Requirements

### Requirement: The skill does not wait for the review
After it gives a review page's address, the `implement-on-archon` skill SHALL say that the round can also be reviewed in conversation with `review-run`, and SHALL stop following the run.

#### Scenario: Page given
- **WHEN** the skill gives the person a review page's address
- **THEN** nothing keeps running to wait for the answer

### Requirement: The skill follows the run after an answer
When the person says that they answered the review page, or `review-run` has sent an answer, the skill SHALL follow the run in the background, with a script that uses no model time, until the run pauses at the next page or ends. When the run still waits for an answer at the page, the skill SHALL say so.

#### Scenario: Person submitted feedback
- **WHEN** the person says that they submitted feedback on round 1
- **THEN** the skill follows the run and gives round 2's page address when it is ready

#### Scenario: Person submitted a merge
- **WHEN** the person says that they chose merge
- **THEN** the skill follows the run and reports the merged pull request

#### Scenario: No answer arrived
- **WHEN** the person says that they answered and the run still waits at the page
- **THEN** the skill says that the run has no answer yet

## MODIFIED Requirements

### Requirement: Each new round's page is given
When the run pauses at the next round's review page, the skill SHALL give the person that page's address and stop following the run.

#### Scenario: Next round
- **WHEN** the run pauses at review round 2 after the person's feedback on round 1
- **THEN** the skill gives the round 2 page's address and stops following the run

### Requirement: The watch can be picked up again
Given a change name in a later session, the skill SHALL look first for an open run on the change's item, whether or not it has a review page yet, and otherwise find the run as it finds the latest page. When the run waits at an unanswered review page, it SHALL give the page's address. When the run is working or its answer is waiting to be picked up, it SHALL follow the run. When the run has ended, it SHALL report how it ended.

#### Scenario: New session
- **WHEN** the person asks the skill in a new session about a change whose run waits at its review page
- **THEN** the skill gives the latest page's address and does not wait for the answer

#### Scenario: Run before its first page
- **WHEN** the person asks the skill to watch a change whose run on the item is still in its first round, and an earlier failed run on the item has a review page
- **THEN** the skill watches the open run, not the earlier one

### Requirement: The review page address comes from a running server
Before the `implement-on-archon` skill gives a review page's address, or follows a run again after its page was answered, it SHALL use the `serve` skill to make sure a server is running, and SHALL give the page's address from the server `serve` reports.

#### Scenario: Page published
- **WHEN** a run publishes its page and no server is running
- **THEN** the skill uses `serve` to start one and gives the page's address from that server

#### Scenario: Watch picked up in a new session
- **WHEN** the person asks the skill in a new session about a run that waits at its page and no server is running
- **THEN** the skill uses `serve` first, then gives the page's address

## REMOVED Requirements

### Requirement: The skill follows the run through review
**Reason**: Waiting for a person to answer is not useful. The person says when they have answered, or answers in the conversation.
**Migration**: Tell the skill after answering on the page, or review with `review-run`. The skill then follows the run.

### Requirement: The skill reports a submitted answer
**Reason**: The skill no longer watches for the answer.
**Migration**: None. The person already knows what they sent, and `review-run` says what it sent.

### Requirement: A long review does not end the watch
**Reason**: There is no watch during a review.
**Migration**: None.
