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
