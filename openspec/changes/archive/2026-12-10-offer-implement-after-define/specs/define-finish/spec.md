# Spec Delta

## MODIFIED Requirements

### Requirement: A branch is pushed
The system SHALL, when the current branch is not the default branch and the last call does not turn publishing off, push it to `origin` with upstream tracking.

#### Scenario: A feature branch
- **WHEN** the define finishes on a branch other than the default
- **THEN** the branch is pushed to `origin`

#### Scenario: Publishing turned off
- **WHEN** the define finishes on a branch other than the default and the last call turns publishing off
- **THEN** nothing is pushed

## ADDED Requirements

### Requirement: The last call can turn publishing off
The system SHALL accept an optional input on the `next_step` call that completes the last step, which turns publishing off. With publishing off, the system SHALL validate and commit as for any finish and SHALL NOT push or open a pull request. Its result SHALL say where the documents are committed, that they were not pushed, and that the agent carries out the rest of the step. Without the input, the system SHALL publish as before.

#### Scenario: Off on a feature branch
- **WHEN** the define finishes on `feature/x` with publishing off
- **THEN** `feature/x` holds the commit, nothing is pushed, no pull request is opened, and the result says the documents are committed on `feature/x` and not pushed, and tells the agent to carry out the rest of the step

#### Scenario: Input left out
- **WHEN** the define finishes on `feature/x` and the last call does not give the input
- **THEN** the branch is pushed and a pull request is opened, as before

#### Scenario: A failed commit with publishing off
- **WHEN** a commit hook rejects the commit and publishing is off
- **THEN** the state file and the staged entries are put back as for any failed commit, and the call can be retried
