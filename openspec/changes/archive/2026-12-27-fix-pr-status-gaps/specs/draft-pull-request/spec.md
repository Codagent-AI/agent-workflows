# Spec Delta

## ADDED Requirements

### Requirement: The CI report lists comment reviews
The CI report SHALL list each submitted review that comments without approving or requesting changes and has text in its body, unless the review is handled. Each entry SHALL give the review's id, author and full body. A review of this kind SHALL be listed on its own, not only the latest one per reviewer.

#### Scenario: Findings only in the body
- **WHEN** a bot submits a comment review whose findings are in the body, and the pull request has no review thread
- **THEN** the report lists the review with its id, author and body

#### Scenario: Two reviews from one reviewer
- **WHEN** a reviewer submits a comment review with text, and later another one with text
- **THEN** the report lists both

#### Scenario: Review with an empty body
- **WHEN** a review has no text of its own, such as the one a forge creates for a reply on a thread
- **THEN** the report does not list it, and it does not replace an earlier review by the same author

#### Scenario: Review already handled
- **WHEN** finalize handled a review in an earlier cycle or review round, and its body has not changed
- **THEN** the report does not list it, in finalize or in a review retest

#### Scenario: Pending or dismissed review
- **WHEN** a review is not submitted yet, or was dismissed
- **THEN** the report does not list its body

### Requirement: An approving review's text is informational
The CI report SHALL list the body of an approving review that has text as informational, and the review SHALL NOT count as feedback.

#### Scenario: Approval with a note
- **WHEN** a reviewer approves with the body "Looks good, one idea for later"
- **THEN** the report lists the text as informational, and the status does not change

### Requirement: Comment reviews do not change an acceptance round's CI status
In an acceptance round or a review retest, comment reviews SHALL be listed in the CI report for the tester to judge, and SHALL NOT change the CI status.

#### Scenario: Comment review during acceptance
- **WHEN** every check passed and the only thing on the pull request is a comment review with text
- **THEN** the round's CI status is `passed`, and its report lists the review

#### Scenario: Review names a real defect
- **WHEN** a listed review describes a defect that the tester confirms in the implementation
- **THEN** the tester reports it as a finding of the round
