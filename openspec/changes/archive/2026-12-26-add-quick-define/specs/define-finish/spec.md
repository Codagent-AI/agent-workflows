# Spec Delta

## MODIFIED Requirements

### Requirement: The change is validated before it is committed
The system SHALL, when the last step is completed, run `openspec validate --type change <name> --strict --no-interactive` and every step's artifact check. A quick define's change that declares `skip_specs: true` SHALL need no spec file.

#### Scenario: Both pass
- **WHEN** validation exits 0 and every step's file is present
- **THEN** the define goes on to the commit

#### Scenario: A warning fails
- **WHEN** an ADDED requirement's description in the change is over 500 characters
- **THEN** validation fails and the define does not go on to the commit

#### Scenario: A quick define with no specs
- **WHEN** a quick define's change declares `skip_specs: true`, has no spec file, and passes validation, and its other files are present
- **THEN** the define goes on to the commit
