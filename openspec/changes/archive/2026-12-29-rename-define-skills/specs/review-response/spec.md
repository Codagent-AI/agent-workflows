# Spec Delta

## MODIFIED Requirements

### Requirement: The skill does not wait for the review
After it gives a review page's address, the `implement-on-archon` skill SHALL say that the round can also be reviewed in conversation with `review-change`, and SHALL stop following the run.

#### Scenario: Page given
- **WHEN** the skill gives the person a review page's address
- **THEN** nothing keeps running to wait for the answer

### Requirement: The skill follows the run after an answer
When the person says that they answered the review page, or `review-change` has sent an answer, the skill SHALL follow the run in the background, with a script that uses no model time, until the run pauses at the next page or ends. When the run still waits for an answer at the page, the skill SHALL say so.

#### Scenario: Person submitted feedback
- **WHEN** the person says that they submitted feedback on round 1
- **THEN** the skill follows the run and gives round 2's page address when it is ready

#### Scenario: Person submitted a merge
- **WHEN** the person says that they chose merge
- **THEN** the skill follows the run and reports the merged pull request

#### Scenario: No answer arrived
- **WHEN** the person says that they answered and the run still waits at the page
- **THEN** the skill says that the run has no answer yet
