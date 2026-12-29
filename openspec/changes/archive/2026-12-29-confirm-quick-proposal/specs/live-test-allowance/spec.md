# Spec Delta

## MODIFIED Requirements

### Requirement: The person sees the allowance before approving the plan
In an interactive define, before the person approves the test plan, the define plugin SHALL show each live test with what one run changes and the runs allowed, and acceptance's live runs. A quick define asks for no approval of the test plan, so it SHALL name them in its summary instead.

#### Scenario: Plan with a live test
- **WHEN** the test plan step presents a plan with one live test
- **THEN** the person sees the test, the effect of one run, its allowed runs and acceptance's live runs before approving

#### Scenario: Quick define with a live test the person asked for
- **WHEN** a quick define's plan has a live test because the person asked for one
- **THEN** the summary names the test, the effect of one run, its allowed runs and acceptance's live runs
