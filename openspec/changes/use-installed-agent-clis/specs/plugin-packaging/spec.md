# Spec Delta

## ADDED Requirements

### Requirement: Codex passes on the user's CLI choice
The system SHALL have Codex pass `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` to the plugin's server when the user has set them.

#### Scenario: Codex leads
- **WHEN** Codex leads, the user has set `CLAUDE_CODE_EXECUTABLE`, and a Claude reviewer starts
- **THEN** the reviewer runs the CLI that `CLAUDE_CODE_EXECUTABLE` names
