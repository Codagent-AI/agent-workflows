# Spec Delta

## ADDED Requirements

### Requirement: The test plan compares with the run's base branch
When a check in the test plan compares the work with a branch, triage SHALL name the run's base branch, even when the repository's general instructions name another. When the work item asks for a comparison with another branch, triage SHALL keep that branch.

#### Scenario: Repository's instructions assume the default branch
- **WHEN** a maintenance run's base branch is `integration`, and the repository's instructions say to check the changelog against `main`
- **THEN** the test plan checks the changelog against `integration`

#### Scenario: Work item names another branch
- **WHEN** the work item asks that the output match the one on `release`
- **THEN** the test plan compares the output with `release`
