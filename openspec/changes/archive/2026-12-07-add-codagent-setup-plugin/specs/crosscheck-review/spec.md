# Spec Delta

## MODIFIED Requirements

### Requirement: Refusals point to the setup skill
The system SHALL name the `codagent` plugin's `setup` skill, and the command that installs the plugin, in a refusal caused by the crosscheck config or by acpx.

#### Scenario: Setup hint
- **WHEN** a call is refused for the config or for acpx
- **THEN** the message names the `codagent` plugin and its `setup` skill, and gives the command that installs the plugin
