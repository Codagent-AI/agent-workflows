# Spec Delta

## ADDED Requirements

### Requirement: The codagent plugin has one name
The system SHALL give the setup plugin the name `codagent` in both manifests and both marketplace files.

#### Scenario: Names
- **WHEN** the setup plugin's manifests and marketplace entries are read
- **THEN** the name is `codagent` in all four

### Requirement: The repository is a marketplace for codagent on both CLIs
The system SHALL make `codagent@agent-workflows` installable from `human-workflows/codagent/plugin` on both CLIs.

#### Scenario: Marketplace install
- **WHEN** the repository is added as a marketplace on either CLI
- **THEN** `codagent` can be installed

### Requirement: The other plugins stay installable alone
The system SHALL keep `define-openspec-change` and `codagent-archon` installable without `codagent`.

#### Scenario: Install one alone
- **WHEN** a user installs only `define-openspec-change@agent-workflows`
- **THEN** it installs and works without `codagent`

## MODIFIED Requirements

### Requirement: Step files are bundled
The system SHALL ship a step file in `steps/` for each of the proposal, specs, design, and test-plan steps, and the `define`, `crosscheck` and `ask-questions` skills under `skills/`.

#### Scenario: Plugin folder
- **WHEN** the plugin folder is read
- **THEN** each step file is under `steps/`, each of those skills is under `skills/`, and there is no `setup`, `propose`, `spec`, `design`, `test-plan`, or `call-agent` skill

#### Scenario: No agent starts a step on its own
- **WHEN** either CLI lists the plugin's skills for the model
- **THEN** no step's process is among them

## REMOVED Requirements

### Requirement: The setup skill recommends entries
**Reason**: The `setup` skill of the define plugin was the first version of onboarding. `codagent:setup` replaces it and recommends one reviewer entry for each installed CLI.
**Migration**: Install `codagent` and run its `setup` skill.

### Requirement: The setup skill writes only after confirmation
**Reason**: Replaced by `codagent:setup`, which writes the reviewer entries after one approval of its whole plan.
**Migration**: Install `codagent` and run its `setup` skill.

### Requirement: The setup skill keeps the rest of the config
**Reason**: Replaced by `codagent:setup`, which changes only the crosscheck list of an existing config.
**Migration**: Install `codagent` and run its `setup` skill.

### Requirement: The setup skill checks for acpx
**Reason**: Replaced by `codagent:setup`, which checks acpx 0.23 or later as one of its tools and puts an upgrade in its plan.
**Migration**: Install `codagent` and run its `setup` skill.
