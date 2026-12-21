# Spec Delta

## ADDED Requirements

### Requirement: Every step that changes code reruns the checks it affects
After implementation, each step that changes code SHALL rerun the check of each checklist row its change affects, one command per check with a 10-minute limit, and update the row's status and evidence. This covers the audit fix, the review fix, the acceptance fix, the CI fix and the feedback fix. For a check a CI suite runs, the step SHALL either rerun it or mark the row `not verified`, saying CI covers it.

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
- **WHEN** a rerun check is still running after 10 minutes
- **THEN** the step stops it and leaves the row `not verified`, saying it timed out

#### Scenario: Rerun check fails
- **WHEN** a check the step reruns fails
- **THEN** the step fixes the cause and reruns the check, or marks the row `failed` and says what fails
