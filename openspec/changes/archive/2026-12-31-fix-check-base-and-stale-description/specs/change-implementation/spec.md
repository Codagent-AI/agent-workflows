# Spec Delta

## ADDED Requirements

### Requirement: Checks that compare with a branch use the target branch
A check that compares the work with a branch SHALL compare with the target branch: the base the run last recorded for its pull request, or, before the pull request opens, the run's base branch. This SHALL hold when the repository's general instructions name another branch. A check that the approved definition makes about another branch on purpose SHALL stay as defined.

#### Scenario: Version check copied from the repository's instructions
- **WHEN** a run's base branch is `integration`, and the repository's instructions say to compare the version with `main`
- **THEN** the checklist row compares the version with `integration`

#### Scenario: Base branch is the default
- **WHEN** a run's base branch is `main`, and the repository's instructions say to compare the version with `main`
- **THEN** the checklist row compares the version with `main`

#### Scenario: Pull request has another base than the run
- **WHEN** the run's base branch is `main`, and the pull request the run recorded has the base `integration`
- **THEN** a version check that an acceptance fix reruns compares with `integration`

#### Scenario: Definition compares with another branch on purpose
- **WHEN** a run's base branch is `integration`, and the approved test plan says the export format must match the one on `release`
- **THEN** the checklist row compares the export format with `release`

### Requirement: A row planned with another branch is checked against the target branch
When a planned checklist row compares with a branch it should not, the implementor SHALL run the check against the target branch, SHALL use that result as the row's evidence, and SHALL say so there. The planned cells SHALL stay as written. The completion judge and the audit SHALL accept that evidence. A pass against the wrong branch SHALL NOT verify the row, and the audit SHALL report a row verified that way.

#### Scenario: Planned row names the wrong branch
- **WHEN** a planned row compares the version with `main`, the run's base branch is `integration`, and the check passes against `integration`
- **THEN** the row is `verified`, its evidence says the check ran against `integration`, and its planned cells are unchanged

#### Scenario: Check fails against the target branch
- **WHEN** a planned row compares the version with `main`, the run's base branch is `integration`, and the check fails against `integration`
- **THEN** the implementor treats it as any failed check, and a pass against `main` does not verify the row

#### Scenario: Audit reads the row
- **WHEN** the audit finds a row that names `main`, with passing evidence against the run's base branch `integration`
- **THEN** the audit does not report the row for the branch it names

#### Scenario: Row verified against the wrong branch
- **WHEN** a row is `verified` with output from a comparison with `main`, the run's base branch is `integration`, and the definition does not ask for `main`
- **THEN** the audit reports the row

#### Scenario: Judge reads the row
- **WHEN** another row is `not verified` with a reason, so the judge runs, and it finds a row that names `main` with passing evidence against the run's base branch `integration`
- **THEN** the judge does not name a comparison with `main` as remaining work

### Requirement: No other branch is merged to make a check pass
A step SHALL NOT merge a branch other than the target branch into the work to make a check pass, and the audit SHALL NOT ask for such a merge. A merge the person asks for SHALL NOT be affected.

#### Scenario: Check fails because another branch moved on
- **WHEN** a version check fails only because `main` has a newer version, and the run's base branch is `integration`
- **THEN** no step merges `main` into the work, and the audit does not ask for it

#### Scenario: Person asks for the merge
- **WHEN** the person asks on the review page to merge `main` into a pull request against `integration`
- **THEN** the feedback round may merge it
