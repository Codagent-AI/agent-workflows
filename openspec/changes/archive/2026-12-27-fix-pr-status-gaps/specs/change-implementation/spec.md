# Spec Delta

## ADDED Requirements

### Requirement: Planned rows do not ask for a CI result
A planned checklist row SHALL name the test or command that shows its behavior, and SHALL NOT ask for a result from the pull request's CI, which does not exist until the pull request opens. When the check runs locally, the local result SHALL be the row's evidence.

#### Scenario: Test plan asks for local and CI results
- **WHEN** the test plan says the existing server tests must pass locally and in CI
- **THEN** the row's check is the local test run, and a passing local run is enough to mark the row `verified`

#### Scenario: Test that only CI runs
- **WHEN** a planned test does not fit the local time limits, or is a live test the plan has CI run
- **THEN** the row names the test, and the implementor marks it `not verified` and names its CI coverage

### Requirement: A CI result is not remaining implementation work
The completion judge SHALL NOT name a pull request, a push or a CI result as remaining work. A `not verified` row that names its CI coverage SHALL NOT hold up the verdict `complete` when every local check it names has passed, its test does not fit the local time limits, or the test plan has CI run its live test.

#### Scenario: Only the CI result is missing
- **WHEN** all work is done, and the only row that is not `verified` passed its local tests and waits for the CI job it names
- **THEN** the judge's verdict is `complete`, and the audit starts

#### Scenario: Local check was skipped
- **WHEN** a row is `not verified`, its test can run locally within the time limits, and the implementor left it to CI without running it
- **THEN** the judge's verdict is `continue`, naming the local test

#### Scenario: Other work remains
- **WHEN** one row waits only for CI and another row has unfinished work
- **THEN** the judge's verdict is `continue`, and the remaining work names only the unfinished work
