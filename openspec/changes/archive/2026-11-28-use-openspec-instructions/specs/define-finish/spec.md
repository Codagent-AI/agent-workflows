## MODIFIED Requirements

### Requirement: The change is validated before it is committed
The system SHALL, when the last step is completed, run `openspec validate --type change <name> --strict --no-interactive` and every step's artifact check.

#### Scenario: Both pass
- **WHEN** validation exits 0 and every step's file is present
- **THEN** the define goes on to the commit

#### Scenario: A warning fails
- **WHEN** an ADDED requirement's description in the change is over 500 characters
- **THEN** validation fails and the define does not go on to the commit

### Requirement: A pull request is opened after the push
The system SHALL open a pull request against the default branch with `gh` after a successful push.

#### Scenario: Pull request opened
- **WHEN** the push succeeds
- **THEN** a pull request titled `Define OpenSpec change <name>` is opened, its body lists the change's files and names the strict validation command, and the result gives its URL
