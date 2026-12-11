## ADDED Requirements

### Requirement: A commit a code review read is not a late commit
Every code review SHALL record the commits it read, the same way before the pull request, in acceptance rounds, in feedback rounds and in finalize. A commit a review read SHALL NOT be a Late commit item on any later page. A commit no review read SHALL stay a Late commit item until a review reads it or the reviewer's answer closes it.

#### Scenario: Feedback round's review
- **WHEN** a feedback round's code review reads the round's three commits
- **THEN** the next page has no Late commit item for any of them

#### Scenario: Re-review of the round's fixes
- **WHEN** a feedback round's re-review reads the fix commits made for its findings
- **THEN** the next page has no Late commit item for those fixes

#### Scenario: Review is off
- **WHEN** code review is off and a feedback round commits a fix
- **THEN** the next page has a Late commit item for it

#### Scenario: Review ends without a result
- **WHEN** a feedback round's code review fails before it records a result
- **THEN** the next page still has a Late commit item for each commit no review read

## MODIFIED Requirements

### Requirement: A later cycle does not reopen recorded findings
A review SHALL NOT check a finding that an earlier cycle recorded, in a log or only in its review result, unless the reviewer's answer on the review page asks for work on it, whatever its severity and whether or not it went to a log. Then the feedback round's review SHALL check that fix, and the finding SHALL stay on later pages until a review confirms the fix. A finding the implementor declines to fix SHALL NOT be counted as fixed.

#### Scenario: Recorded finding is handed off
- **WHEN** a finding was added to either log in an earlier cycle and no answer asks for it to be fixed
- **THEN** no later review in the run checks it

#### Scenario: Reviewer asks for a logged finding to be fixed
- **WHEN** the reviewer's answer asks for a disputed finding to be fixed
- **THEN** the feedback round's review checks the fix, confirming or rejecting it

#### Scenario: Low finding the reviewer asks to fix
- **WHEN** the reviewer chooses "Fix it in the next round" on a `low` finding that went to neither log
- **THEN** the feedback round's review checks the fix

#### Scenario: Fix asked for with the ranking's own option
- **WHEN** the reviewer chooses a work option the ranking wrote for a finding, such as "Guard the empty list"
- **THEN** the feedback round's review checks the fix

#### Scenario: Fix rejected
- **WHEN** the feedback round's review rejects the fix for a finding the reviewer asked to fix
- **THEN** the next page still shows the finding

#### Scenario: Fix declined
- **WHEN** the implementor declines to fix a finding the reviewer asked to fix
- **THEN** the feedback round's review checks it as a decline, not as a fix
- **AND** unless a review in that round confirms a fix, the next page shows the finding again, as a decision when the review accepted the decline and as a dispute otherwise

### Requirement: Findings that were not fixed go to the logs
When a cycle's fix rounds stop, the workflow SHALL add to the run's `dispute-log.md` each `high` or `medium` finding that is not closed, with both sides of a contested or disputed finding, and to the run's `decision-log.md` each `high` or `medium` finding that closed because the reviewer accepted a decline or a reply, with the fixer's reason. A `low` finding that is not closed SHALL stay in the review result only, unless the reviewer asked for it to be fixed: then it SHALL go to the dispute log as a `high` or `medium` one does. The run SHALL continue. Findings SHALL NOT fail the run.

#### Scenario: Findings remain before the pull request
- **WHEN** `high` or `medium` findings are not closed when the rounds before the pull request stop
- **THEN** each one is added to the dispute log with the result file, and the draft pull request opens

#### Scenario: Disputed finding
- **WHEN** a finding is disputed, or contested with no fix round left for the reply
- **THEN** its dispute-log entry holds the reviewer's finding and contest and the fixer's decline and any reply

#### Scenario: Finding is still open
- **WHEN** a `high` or `medium` finding is still open when the rounds stop, because the reviewer rejected its fix or no one acted on it
- **THEN** its dispute-log entry holds the reviewer's finding and the last fix attempt, if there was one

#### Scenario: Accepted decline
- **WHEN** the reviewer accepts a decline or a reply on a `high` or `medium` finding
- **THEN** the finding closes, and its decision-log entry holds the finding and the fixer's reason

#### Scenario: Low finding
- **WHEN** a `low` finding that the reviewer did not ask to fix is not closed when the rounds stop
- **THEN** it is listed in the review result and added to neither log

#### Scenario: Findings remain in an acceptance round
- **WHEN** `high` or `medium` findings are not closed when a round's fix round ends
- **THEN** each one is added to the dispute log, and the round goes on to the push

#### Scenario: Nothing remains
- **WHEN** every `high` and `medium` finding of a cycle closed with a confirmed fix
- **THEN** nothing is added to either log

#### Scenario: Requested low finding still open
- **WHEN** the reviewer asked for a `low` finding to be fixed, and the feedback round's review rejects the fix
- **THEN** the finding is added to the dispute log, and the next page shows it
