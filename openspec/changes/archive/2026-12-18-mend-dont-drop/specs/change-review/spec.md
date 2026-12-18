# Spec Delta

## ADDED Requirements

### Requirement: A verdict is read by its meaning
The review SHALL be told which verdicts fit each finding it checks: confirmed or rejected for a fixed finding, and accepted or contested for a decline or a reply to a contest. A verdict of the other pair SHALL be read by its meaning before the finding changes: on a fixed finding, accepted as confirmed and contested as rejected; otherwise, confirmed as accepted and rejected as contested. The verdict's reason SHALL be kept.

#### Scenario: Accepted on a requested fix
- **WHEN** the feedback round's review returns `accepted` for a finding the person asked to fix, which the implementor marked fixed
- **THEN** the finding closes as a confirmed fix, and is not recorded as an accepted decline

#### Scenario: Contested on a requested fix
- **WHEN** the feedback round's review returns `contested` for a fixed finding, with a reason describing a slow path the fix added
- **THEN** the fix counts as rejected, the finding stays open with that reason, and the next fix round sees it

#### Scenario: Rejected on a decline
- **WHEN** a re-review returns `rejected` for a finding the fixer declined to fix
- **THEN** the decline counts as contested, with the reviewer's reason

#### Scenario: Verdict that fits
- **WHEN** the review returns `confirmed` for a fixed finding
- **THEN** the finding closes, as it does today
