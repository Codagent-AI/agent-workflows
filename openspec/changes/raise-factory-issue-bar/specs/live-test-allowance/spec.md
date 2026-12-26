# Spec Delta

## ADDED Requirements

### Requirement: The implement step runs each planned live test
When its work is ready, after its cleanup pass, the implement step SHALL run each live test a checklist row names, by its name and within its allowance. One passing run SHALL count for every row that names the test. The step MAY leave a test to CI when its plan entry says CI runs it. A later step SHALL run a live test only when its own change affects a row that names the test, when a row's live test never ran, or when the person asked for the run.

#### Scenario: Row names a live test
- **WHEN** a checklist row names a live test that may run twice in the automated steps, and the implementor has finished building and cleaning up
- **THEN** it notes the run, runs the test by its name and records the result on the row, and one automated run is left

#### Scenario: Work still changes
- **WHEN** the implementor finishes one row of several and still has code to write
- **THEN** it runs no live test yet

#### Scenario: Two rows name one live test
- **WHEN** two checklist rows name the same live test and it passes once
- **THEN** both rows cite that run, and the test is not run again

#### Scenario: Plan allows no automated runs
- **WHEN** a live test's plan entry allows no automated runs and does not say CI runs it
- **THEN** no automated step runs it, and its rows are `not verified` with that reason

#### Scenario: Plan leaves the test to CI
- **WHEN** a live test's plan entry says CI runs it
- **THEN** the implement step may leave its row `not verified`, naming the CI coverage

### Requirement: An attempt that changed nothing outside does not count
When an attempt at a live run has ended and it is certain that nothing outside changed, its setup included, the step SHALL mark the attempt's line in the record of live runs as having no outside effect. A marked line SHALL NOT count as a run, for any step that reads the record. An attempt whose effect is uncertain SHALL count. A step SHALL NOT repeat a failed attempt without a change that could make it pass.

#### Scenario: Script fails to load
- **WHEN** the tester notes a live run and its test script stops on a missing package before it calls anything outside
- **THEN** the tester marks the line, and acceptance has as many live runs left as before

#### Scenario: Setup changed something
- **WHEN** a live test's setup created a branch in an outside repository, and the test then failed to start
- **THEN** the line is not marked, and the attempt counts as a run

#### Scenario: Outcome unknown
- **WHEN** a request to an outside system timed out, and nothing shows whether it took effect
- **THEN** the line is not marked, and the attempt counts as a run

#### Scenario: Same failure again
- **WHEN** a live test stops on a missing service before it changes anything outside, and the step has no way to provide the service
- **THEN** the step does not run the test again, and its row is `not verified` with that reason

#### Scenario: Ranking compares the record with the plan
- **WHEN** acceptance may make six live runs, and the record has seven acceptance lines, one of them marked
- **THEN** the ranking does not report that the allowance was exceeded

## MODIFIED Requirements

### Requirement: Each live run is noted before it starts
Before each live run, the step SHALL read the run's record of live runs and, when the allowance has room, add a line naming the step, the share it counts against, and the test, or in a few words the tester's action that no test covers. A retry SHALL count as a run, unless its attempt is marked as having no outside effect, and undoing a run's changes SHALL NOT give it back. The record SHALL cover the whole run, through resumes and feedback rounds.

#### Scenario: First run
- **WHEN** the implement step runs a live test that may run twice in the automated steps and has not run yet
- **THEN** it notes the run in the record and then runs the test

#### Scenario: Retry after a failure
- **WHEN** a live test fails after it changed something outside, and the step runs it again
- **THEN** the second run is noted and counts against the allowance

#### Scenario: Tester's action that no test covers
- **WHEN** the tester opens an issue in the shared tracker through the product, and no test in the plan covers that
- **THEN** it notes the run with a few words naming the action, and the run counts against acceptance's live runs

#### Scenario: Run in a feedback round
- **WHEN** a live test may run three times in the automated steps, the implement step ran it once, and a feedback round's fix reruns it
- **THEN** the record shows both runs, and the test has one run left
