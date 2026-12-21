# Spec Delta

## MODIFIED Requirements

### Requirement: The test plan sets the testing limits
`test-plan.md` SHALL state how the outcome is checked, what acceptance testing may run, which credentials and services it may use, and what it must clean up. It SHALL use the limits the work item gives. When the work item gives none, the limits SHALL be local testing only, nothing paid, and no change to outside systems. When the work item allows changes to outside systems, the test plan SHALL mark each live test and set its allowed runs and acceptance's live runs, as the define plugin's test plan does. When the work item allows them but gives no number, each live test SHALL be allowed two runs in the automated steps, and acceptance SHALL be allowed as many live runs as there are live tests.

#### Scenario: No limits in the work item
- **WHEN** the work item says nothing about testing limits
- **THEN** the test plan allows local testing only, with nothing paid and no change to outside systems, and has no live tests

#### Scenario: Limits in the work item
- **WHEN** the work item names a sandbox the tester may use
- **THEN** the test plan allows it

#### Scenario: Outside changes allowed with no number
- **WHEN** the work item allows a test that creates records in a shared system and gives no number of runs
- **THEN** the test plan marks that test live, with two runs in the automated steps, and allows acceptance one live run

#### Scenario: Outside changes with a number
- **WHEN** the work item allows at most three records created in a shared system
- **THEN** the test plan's live runs, counted by what one run creates, add up to no more than three records
