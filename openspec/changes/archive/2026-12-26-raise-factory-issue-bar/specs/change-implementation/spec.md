# Spec Delta

## ADDED Requirements

### Requirement: A row is verified only when every check it names has passed
A checklist row SHALL be `verified` only when every check it names has passed for the current code and the row cites each one's saved output. Until then it SHALL be `failed` or `not verified`, saying which check is missing. The audit SHALL report a `verified` row that lacks passing output for a check it names.

#### Scenario: Local half passed
- **WHEN** a row names a unit test and a live test, and only the unit test has run
- **THEN** the row is `not verified`, and its evidence says the live test has not run

#### Scenario: Fix changes code under both checks
- **WHEN** a fix changes code that a verified row's unit test and live test both cover, the unit test passes again, and the live test has no run left
- **THEN** the row is `not verified`, saying the live test's allowance was used up

#### Scenario: Audit finds a half-verified row
- **WHEN** a `verified` row names two tests and cites output for only one
- **THEN** the audit reports the row and names the test without output

## MODIFIED Requirements

### Requirement: Every step that changes code reruns the checks it affects
After implementation, each step that changes code SHALL rerun the check of each checklist row its change affects, one command per check with a 10-minute limit, and update the row's status and evidence. This covers the audit fix, the review fix, the acceptance fix, the CI fix and the feedback fix. For a check a CI suite runs, the step SHALL either rerun it or mark the row `not verified`, saying CI covers it. No step's time limit for other checks SHALL stop a live test: it SHALL get the time it needs, cleanup included.

#### Scenario: Review fix touches an integration test outside CI
- **WHEN** a review fix changes code that an integration test no CI suite runs covers
- **THEN** the fix reruns that test and records the new result and evidence on its row

#### Scenario: Acceptance fix touches a unit-tested function
- **WHEN** an acceptance fix changes a function a checklist row's unit test covers
- **THEN** the fix reruns that unit test and updates the row

#### Scenario: Check left to CI
- **WHEN** a CI fix changes code that a test in the CI suite covers
- **THEN** the fix either reruns that test or leaves its row `not verified`, saying CI covers it

#### Scenario: Check runs too long
- **WHEN** a rerun check that is not a live test is still running after 10 minutes
- **THEN** the step stops it and leaves the row `not verified`, saying it timed out

#### Scenario: Live test takes longer
- **WHEN** a live test takes 20 minutes, and stopping it early would leave its outside change behind
- **THEN** the step lets it finish and clean up, and records its result

#### Scenario: Rerun check fails
- **WHEN** a check the step reruns fails
- **THEN** the step fixes the cause and reruns the check, or marks the row `failed` and says what fails

### Requirement: A judge decides why the implementation is not complete
When the completion check fails, an inspection-only judge on `@tester`, in a fresh session, SHALL give one verdict: `blocked`, `continue`, `fix-record` or `complete`. It SHALL read the check's problems, the checklist, the saved evidence, the git history since the implementation started, the implementor's last response, the test plan and the record of live runs, and lean toward `continue` when unsure.

#### Scenario: Only a person can unblock the work
- **WHEN** the judge's verdict is `blocked`
- **THEN** the judge has written the blocked record, and the run stops

#### Scenario: Work remains
- **WHEN** the judge's verdict is `continue` with a list of remaining work
- **THEN** the implementor continues in its own session with that list and ends the pass with a record

#### Scenario: Planned live test never tried
- **WHEN** a row is `not verified` only because its live test was never tried, the plan allows an automated run, and CI does not run the test
- **THEN** the judge's verdict is `continue`, naming the test

#### Scenario: Live test cannot run
- **WHEN** a row says its live test needs a service the run does not have
- **THEN** the judge does not name another attempt as remaining work

#### Scenario: Record is incomplete
- **WHEN** the judge's verdict is `fix-record`
- **THEN** the judge has changed only the checklist's Code, Evidence and Status cells or written the completion record, has committed only the checklist, and the completion check runs again

#### Scenario: Only reasoned gaps remain
- **WHEN** the judge's verdict is `complete`, and the completion check found that every other part passed and every row that is not `verified` is `not verified` with a reason
- **THEN** the completion loop ends and the audit starts
