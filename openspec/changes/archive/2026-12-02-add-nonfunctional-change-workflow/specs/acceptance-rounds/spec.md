# Spec Delta

## MODIFIED Requirements

### Requirement: A fresh tester explores the change each round
Each round SHALL start a fresh tester session that explores the change as a user would. A later round SHALL explore the branch's own changes since the tested revision, leaving out the commits a base merge brought in, and SHALL recheck what the fixer's retest note names. When the tested revision is missing or cannot be read, the tester SHALL explore the whole change. A problem that came from the base branch, and that the branch did not cause, SHALL NOT be a finding. A problem the branch causes SHALL be a finding wherever it shows.

#### Scenario: First round covers every user-visible spec behavior
- **WHEN** the tester runs in round 0 on a change that has specs
- **THEN** it exercises every user-visible requirement or scenario the specs add or modify at least once, and then explores further by risk

#### Scenario: First round of a change with no specs
- **WHEN** the tester runs in round 0 on a change that has no specs
- **THEN** it confirms in the running product that the proposal's outcome was reached, exercises each thing the test plan says must keep working at least once, and then explores further by risk

#### Scenario: Later round tests the fix
- **WHEN** the tester runs in a later round
- **THEN** it reproduces each earlier finding and sizes its exploration from the branch's own changes since the revision in `acceptance-tested-revision.txt`

#### Scenario: Base branch merged in
- **WHEN** the fix merged in the base branch, which brought in a new docs page
- **THEN** the next tester does not explore the docs page as part of the change

#### Scenario: Tested revision missing
- **WHEN** a later round starts and `acceptance-tested-revision.txt` is missing
- **THEN** the round starts, and the tester explores the whole change

#### Scenario: Retest note names a feature
- **WHEN** the fix wrote a retest note naming a command, and the branch's own changes since the tested revision touch no product file
- **THEN** the next tester reruns that command

#### Scenario: Problem from the base branch
- **WHEN** the tester finds a stale sentence that the base branch brought in and the branch did not touch
- **THEN** it is not a finding

#### Scenario: Problem the branch causes
- **WHEN** the change's new command breaks a page the base branch brought in
- **THEN** it is a finding
