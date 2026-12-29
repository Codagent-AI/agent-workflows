# live-test-allowance Specification

## Purpose
Keeps the changes a run's live tests make in outside systems within what the person approved in the test plan, and lets any step that runs a live test run it on its own, setup included.

## Requirements

### Requirement: The test plan marks each live test
The define plugin's test plan SHALL mark an integration or end-to-end test that changes an outside system with live lines in its entry. They SHALL say what one run changes and how the run undoes it, how many runs the automated steps may make, and whether CI runs the test. A test without them SHALL count as local, with no limit on its runs.

#### Scenario: Test that creates a record
- **WHEN** an end-to-end test creates a record in a shared system and deletes it in teardown
- **THEN** its plan entry's live lines say it creates one record per run, deletes it in teardown, may run twice in the automated steps, and does not run in CI

#### Scenario: Local test
- **WHEN** an integration test runs only against a local database the test starts
- **THEN** its plan entry has no live lines, and the test counts as local

### Requirement: The acceptance envelope sets acceptance's live runs
The test plan's acceptance envelope SHALL say how many live runs acceptance may make in all, across its rounds, beside the effects it authorizes. A live run is any action of the tester's that changes an outside system, whether or not a test in the plan covers it. Acceptance's runs SHALL count apart from the automated steps' runs.

#### Scenario: Acceptance has its own runs
- **WHEN** the envelope allows acceptance two live runs and the automated steps have used all of theirs
- **THEN** acceptance may still make two live runs

#### Scenario: Envelope allows no live runs
- **WHEN** the envelope authorizes no change to outside systems
- **THEN** acceptance makes no live run

#### Scenario: Two live tests
- **WHEN** the envelope allows acceptance two live runs and the plan has two live tests
- **THEN** acceptance makes at most two live runs in all, of either test's effect or of another action

### Requirement: The person sees the allowance before approving the plan
In an interactive define, before the person approves the test plan, the define plugin SHALL show each live test with what one run changes and the runs allowed, and acceptance's live runs. A quick define asks for no approval of the test plan, so it SHALL name them in its summary instead.

#### Scenario: Plan with a live test
- **WHEN** the test plan step presents a plan with one live test
- **THEN** the person sees the test, the effect of one run, its allowed runs and acceptance's live runs before approving

#### Scenario: Quick define with a live test the person asked for
- **WHEN** a quick define's plan has a live test because the person asked for one
- **THEN** the summary names the test, the effect of one run, its allowed runs and acceptance's live runs

### Requirement: A live test runs only when a step asks for it
A live test SHALL run only when a step runs it by name. The implementor SHALL keep a live test out of the project's ordinary test command, its hooks and its CI, unless the test's plan entry says CI runs it.

#### Scenario: Ordinary test run
- **WHEN** a step runs the project's ordinary test command
- **THEN** no live test runs

#### Scenario: Plan says CI runs it
- **WHEN** a live test's plan entry says CI runs it on each push
- **THEN** CI runs it, and those runs are approved by the plan and not noted in the record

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

### Requirement: A step stops at the allowance
When a live test has no automated run left, no automated step SHALL run it, and a fix step SHALL leave the test's checklist row `not verified`, saying the allowance was used up. When acceptance's live runs are used up, the tester SHALL make no more live runs and SHALL say in its handoff what it could not try live.

#### Scenario: Fix with no run left
- **WHEN** a review fix touches code a live test covers and the test has used both of its automated runs
- **THEN** the fix does not run it, and the test's row is `not verified` with the reason that the allowance was used up

#### Scenario: Tester at its limit
- **WHEN** the tester has made every live run the envelope allows
- **THEN** it makes no more, and its handoff names what it could not try live

### Requirement: A live run the person asks for is approved by the request
A live run the person asks for in a review page answer SHALL count as approved by that answer, even past the allowance. The step SHALL note it in the record as the person's request.

#### Scenario: Person asks for one more live run
- **WHEN** the person answers a review page asking for one more live run of a test that has none left
- **THEN** the feedback round runs it once and notes it as the person's request

### Requirement: Running a check includes its setup
A step that runs a check SHALL do the setup that the check's test plan entry names, within what the plan allows, and SHALL undo it afterwards. Changes the setup makes SHALL count as part of the run. When the setup needs something only a person can provide, the step SHALL leave the row `not verified` and say what is missing.

#### Scenario: Setup removed by an earlier step
- **WHEN** acceptance removed the stub plugins a live check needs, and a later fix reruns that check
- **THEN** the fix installs the stub plugins, runs the check, and removes them again

#### Scenario: Setup needs a person
- **WHEN** a check's setup needs a credential the run does not have
- **THEN** the step leaves the row `not verified` and names the missing credential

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
