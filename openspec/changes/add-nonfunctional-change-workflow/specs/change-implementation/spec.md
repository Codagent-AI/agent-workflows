# Spec Delta

## MODIFIED Requirements

### Requirement: The OpenSpec definition is validated before the implementor starts
The workflow SHALL validate the approved OpenSpec change definition before the implementor starts. Whether the change needs specs SHALL be decided by the OpenSpec validator alone, so a change that declares `skip_specs: true` needs none. The proposal, design and test plan SHALL each be non-empty.

#### Scenario: Valid definition passes without a repair
- **WHEN** the definition has a non-empty proposal, design and test plan, and the OpenSpec validator accepts it
- **THEN** the definition check passes and no repair agent runs

#### Scenario: OpenSpec change is also validated by the OpenSpec CLI
- **WHEN** `openspec validate --type change <name>` fails
- **THEN** the definition check fails and the CLI's output is reported as the problem

#### Scenario: A change that declares no spec changes passes without specs
- **WHEN** the change declares `skip_specs: true`, has no spec file, and has a non-empty proposal, design and test plan
- **THEN** the definition check passes and no repair agent runs

#### Scenario: A change without the marker and without specs fails
- **WHEN** the change does not declare `skip_specs` and has no spec
- **THEN** the definition check fails with the validator's output as the problem
