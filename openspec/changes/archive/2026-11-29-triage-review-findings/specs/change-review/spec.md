# Spec Delta

## ADDED Requirements

### Requirement: A round's review leaves out the base branch's commits
The review in an acceptance round and in a feedback round SHALL cover the branch's own commits since the last reviewed revision and the conflict resolutions from merging in the base branch, and SHALL leave out the base branch's own commits. In an acceptance round it SHALL also cover the fix's uncommitted changes.

#### Scenario: Acceptance round after a base merge
- **WHEN** an acceptance round's fix merged in the base branch, which brought in a new docs page, resolved one conflict and changed one product file
- **THEN** the round's review covers the conflict resolution and the product file, and not the docs page

#### Scenario: Clean base merge
- **WHEN** an acceptance round's fix merged in the base branch with no conflict and made no other change
- **THEN** the round's review has no product change to inspect

#### Scenario: Uncommitted fix
- **WHEN** an acceptance round's fix left its change to a product file uncommitted when the review runs
- **THEN** the review covers that change

#### Scenario: Feedback round after a base merge
- **WHEN** a feedback round merged in the base branch, which brought in commits the branch did not make
- **THEN** the round's review covers the branch's own commits and the conflict resolutions, and not the base branch's commits
