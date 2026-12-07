# Spec Delta

## MODIFIED Requirements

### Requirement: A pull request is opened after the push
The system SHALL open a pull request against the default branch with `gh` after a successful push when `gh` is installed. When `gh` is not installed, the system SHALL report the pushed branch and its base and tell the user to open the pull request, and SHALL NOT treat that as a failure.

#### Scenario: Pull request opened
- **WHEN** the push succeeds and `gh` is installed
- **THEN** a pull request titled `Define OpenSpec change <name>` is opened, its body lists the change's files and names the strict validation command, and the result gives its URL

#### Scenario: No gh
- **WHEN** the push succeeds and `gh` is not installed
- **THEN** the result gives the pushed branch and its base, says to open the pull request, and is not reported as a failure

### Requirement: An unknown default branch is not pushed
The system SHALL NOT push when the default branch cannot be determined. When the local clone does not record it and `origin` exists, the system SHALL ask the remote with `git`, not `gh`.

#### Scenario: Unknown default
- **WHEN** the default branch cannot be told
- **THEN** the commit is made and the result says the branch was not pushed

#### Scenario: No remote
- **WHEN** the repository has no `origin`
- **THEN** the default branch is found from local branches and the define only commits

#### Scenario: Asked from the remote
- **WHEN** the local clone does not record the default branch, `origin` exists, and `gh` is not installed
- **THEN** the default branch is read from the remote with `git` and the define goes on

### Requirement: A failed pull request is reported once
The system SHALL report a failed pull request once, keep the push, and not retry.

#### Scenario: Pull request fails
- **WHEN** the push succeeds and `gh pr create` fails
- **THEN** the result says the branch was pushed and gives the failure
