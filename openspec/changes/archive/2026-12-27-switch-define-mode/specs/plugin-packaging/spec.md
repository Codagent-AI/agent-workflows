# Spec Delta

## MODIFIED Requirements

### Requirement: The quick-define skill starts a quick define
The system SHALL ship a `quick-define` skill that starts a define in quick mode and otherwise works as the `define` skill does, including how it names and resumes a change. When the person uses it for an interactive define in progress, it SHALL switch that define to quick mode.

#### Scenario: Started by the user
- **WHEN** the user types `/define-openspec-change:quick-define <what they want>` on Claude Code or `$quick-define <what they want>` on Codex
- **THEN** the skill names the change and starts it in quick mode

#### Scenario: Started during an interactive define
- **WHEN** the user types the `quick-define` command with nothing else while working through an interactive define in the same session
- **THEN** that define switches to quick mode, and no new change is created

#### Scenario: Take over from a new session
- **WHEN** the user asks in a new session for the agent to take over the rest of a named interactive define
- **THEN** the agent uses `quick-define`, and that define switches to quick mode

#### Scenario: Unrelated define in progress
- **WHEN** the user starts `quick-define` for a new change while an unrelated interactive define is in progress
- **THEN** a new quick define starts, and the interactive one is unchanged
