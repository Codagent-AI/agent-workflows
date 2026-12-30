# Spec Delta

## MODIFIED Requirements

### Requirement: A review round can be decided in conversation
The `review-change` skill in the `codagent-archon` plugin SHALL let a person review the round a run is waiting on without opening its page. It SHALL accept a change name, an issue, a pull request or a run. It SHALL take the round's items from the round's data file. When the round has no data file, it SHALL give the page's address instead.

#### Scenario: Run waits at its review page
- **WHEN** the person asks the skill to review a change whose run waits at round 2
- **THEN** the skill reviews round 2 with the person in the conversation

#### Scenario: Round published before the data file existed
- **WHEN** the run waits at a round that has no data file
- **THEN** the skill gives the page's address and does not review from the page or its draft data

#### Scenario: Nothing to review
- **WHEN** the run is not waiting for a review answer
- **THEN** the skill says what state the run is in
