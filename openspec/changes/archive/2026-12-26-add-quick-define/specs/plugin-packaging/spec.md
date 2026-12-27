# Spec Delta

## ADDED Requirements

### Requirement: The quick-define skill starts a quick define
The system SHALL ship a `quick-define` skill that starts a define in quick mode and otherwise works as the `define` skill does, including how it names and resumes a change.

#### Scenario: Started by the user
- **WHEN** the user types `/define-openspec-change:quick-define <what they want>` on Claude Code or `$quick-define <what they want>` on Codex
- **THEN** the skill names the change and starts it in quick mode

### Requirement: An agent starts quick-define for a behavior change
The system SHALL let an agent start `quick-define` on its own when the user asks to add, change, fix or remove behavior, however small, in a repository with an `openspec/` folder. When the agent cannot tell whether `quick-define` or `define` fits, it SHALL ask.

#### Scenario: Small behavior change
- **WHEN** the user asks to change a default value in a repository with an `openspec/` folder, and mentions no spec
- **THEN** the agent starts `quick-define` and does not edit the code directly

#### Scenario: Project without OpenSpec
- **WHEN** the user asks for a behavior change in a repository with no `openspec/` folder
- **THEN** the agent does not start `quick-define`

#### Scenario: Change to work through together
- **WHEN** the user asks to define a change and work through it step by step
- **THEN** the agent starts `define`

#### Scenario: Feedback on a change in progress
- **WHEN** the user gives feedback on a change that is already being built or reviewed
- **THEN** the agent does not start a new define

#### Scenario: Work for Archon
- **WHEN** the user asks to implement an issue or an already defined change on Archon
- **THEN** the agent starts `implement-on-archon`, not `quick-define`

## MODIFIED Requirements

### Requirement: Step files are bundled
The system SHALL ship a step file in `steps/` for each of the proposal, specs, design, and test-plan steps, and the `define`, `quick-define`, `crosscheck` and `ask-questions` skills under `skills/`.

#### Scenario: Plugin folder
- **WHEN** the plugin folder is read
- **THEN** each step file is under `steps/`, each of those skills is under `skills/`, and there is no `setup`, `propose`, `spec`, `design`, `test-plan`, or `call-agent` skill

#### Scenario: No agent starts a step on its own
- **WHEN** either CLI lists the plugin's skills for the model
- **THEN** no step's process is among them
