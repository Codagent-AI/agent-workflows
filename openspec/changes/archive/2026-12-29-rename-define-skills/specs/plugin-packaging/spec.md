# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The define skill starts the workflow`
- TO: `### Requirement: The define-full-spec skill starts the workflow`

- FROM: `### Requirement: The define skill names the change`
- TO: `### Requirement: The define-full-spec skill names the change`

- FROM: `### Requirement: The define skill asks what a change is about only when it must`
- TO: `### Requirement: The define-full-spec skill asks what a change is about only when it must`

- FROM: `### Requirement: The define skill continues a define in progress`
- TO: `### Requirement: The define-full-spec skill continues a define in progress`

- FROM: `### Requirement: The quick-define skill starts a quick define`
- TO: `### Requirement: The plan-quick-change skill starts a quick define`

- FROM: `### Requirement: An agent starts quick-define for a behavior change`
- TO: `### Requirement: An agent starts plan-quick-change for a behavior change`

## MODIFIED Requirements

### Requirement: There is no separate define command
The system SHALL NOT ship a command with the same name as the `define-full-spec` skill.

#### Scenario: One entry
- **WHEN** Claude Code lists the plugin's entries
- **THEN** `/define-openspec-change:define-full-spec` appears once

### Requirement: The define-full-spec skill starts the workflow
The system SHALL have the `define-full-spec` skill call `next_step` with `start: true` and the change name, and carry out each result.

#### Scenario: Starting a define
- **WHEN** the user types `/define-openspec-change:define-full-spec <name>` on Claude Code or `$define-full-spec <name>` on Codex
- **THEN** the skill calls `next_step` with that name and carries out each result

#### Scenario: Starting a define by asking
- **WHEN** the user asks the agent to define a change and the agent starts the `define-full-spec` skill
- **THEN** the skill calls `next_step` with the change's name and carries out each result

### Requirement: An agent can start a define
The system SHALL let an agent start the `define-full-spec` skill on its own when the user asks it to define a change, on Claude Code and on Codex.

#### Scenario: Model invocation on Claude Code
- **WHEN** Claude Code lists skills for the model
- **THEN** `define-full-spec` is among them

#### Scenario: Asked in words
- **WHEN** the user asks the agent, on either CLI, to define a new change without typing the command
- **THEN** the agent can start the `define-full-spec` skill

### Requirement: The define-full-spec skill names the change
The system SHALL have the `define-full-spec` skill use the change name the request gives, or else name the change itself from what the user said it is about, and SHALL NOT ask the user for a name or to confirm one.

#### Scenario: A named change
- **WHEN** the request names the change
- **THEN** the skill uses that name

#### Scenario: No name given
- **WHEN** the user says what the change is about but gives no name
- **THEN** the skill picks a short name that starts with a verb and that no change under `openspec/changes/` uses, archived ones included, says it in passing, and starts the define

#### Scenario: A taken name
- **WHEN** `next_step` refuses because the name is taken
- **THEN** the skill picks another name the same way and calls `next_step` again

### Requirement: The define-full-spec skill asks what a change is about only when it must
The system SHALL have the `define-full-spec` skill ask what the change is about only when the user has not said, and then name the change from the answer.

#### Scenario: Nothing said
- **WHEN** the user asks for a define without saying what the change is about
- **THEN** the skill asks what it is about, then names the change from the answer

### Requirement: The define-full-spec skill continues a define in progress
The system SHALL have the `define-full-spec` skill continue the in-progress define that matches what the user said, and ask which one only when several are in progress and none clearly matches.

#### Scenario: One match
- **WHEN** the user asks to continue a define and one define in progress matches
- **THEN** the skill uses that change's name

#### Scenario: No clear match
- **WHEN** several defines are in progress and none clearly matches what the user said
- **THEN** the skill asks which one, saying what each is about

### Requirement: Step files are bundled
The system SHALL ship a step file in `steps/` for each of the proposal, specs, design, and test-plan steps, and the `define-full-spec`, `plan-quick-change`, `crosscheck` and `ask-questions` skills under `skills/`.

#### Scenario: Plugin folder
- **WHEN** the plugin folder is read
- **THEN** each step file is under `steps/`, each of those skills is under `skills/`, and there is no `define`, `quick-define`, `setup`, `propose`, `spec`, `design`, `test-plan`, or `call-agent` skill

#### Scenario: No agent starts a step on its own
- **WHEN** either CLI lists the plugin's skills for the model
- **THEN** no step's process is among them

### Requirement: The plan-quick-change skill starts a quick define
The system SHALL ship a `plan-quick-change` skill that starts a define in quick mode and otherwise works as the `define-full-spec` skill does, including how it names and resumes a change. When the person uses it for an interactive define in progress, it SHALL switch that define to quick mode.

#### Scenario: Started by the user
- **WHEN** the user types `/define-openspec-change:plan-quick-change <what they want>` on Claude Code or `$plan-quick-change <what they want>` on Codex
- **THEN** the skill names the change and starts it in quick mode

#### Scenario: Started during an interactive define
- **WHEN** the user types the `plan-quick-change` command with nothing else while working through an interactive define in the same session
- **THEN** that define switches to quick mode, and no new change is created

#### Scenario: Take over from a new session
- **WHEN** the user asks in a new session for the agent to take over the rest of a named interactive define
- **THEN** the agent uses `plan-quick-change`, and that define switches to quick mode

#### Scenario: Unrelated define in progress
- **WHEN** the user starts `plan-quick-change` for a new change while an unrelated interactive define is in progress
- **THEN** a new quick define starts, and the interactive one is unchanged

### Requirement: An agent starts plan-quick-change for a behavior change
The system SHALL let an agent start `plan-quick-change` on its own when the user asks to plan, add, change, fix or remove behavior, however small, in a repository with an `openspec/` folder. When the agent cannot tell whether `plan-quick-change` or `define-full-spec` fits, it SHALL ask.

#### Scenario: Small behavior change
- **WHEN** the user asks to change a default value in a repository with an `openspec/` folder, and mentions no spec
- **THEN** the agent starts `plan-quick-change` and does not edit the code directly

#### Scenario: Project without OpenSpec
- **WHEN** the user asks for a behavior change in a repository with no `openspec/` folder
- **THEN** the agent does not start `plan-quick-change`

#### Scenario: Change to work through together
- **WHEN** the user asks to define a change and work through it step by step
- **THEN** the agent starts `define-full-spec`

#### Scenario: Feedback on a change in progress
- **WHEN** the user gives feedback on a change that is already being built or reviewed
- **THEN** the agent does not start a new define

#### Scenario: Work for Archon
- **WHEN** the user asks to implement an issue or an already defined change on Archon
- **THEN** the agent starts `implement-on-archon`, not `plan-quick-change`

#### Scenario: Asked to plan a change
- **WHEN** the user asks the agent to plan a dark mode toggle in a repository with an `openspec/` folder
- **THEN** the agent starts `plan-quick-change`

#### Scenario: Plan without implementing
- **WHEN** the user asks the agent to plan a change and says not to implement it
- **THEN** the agent does not start `plan-quick-change`

#### Scenario: Large or vague change
- **WHEN** the user asks the agent to plan a change that is too large or vague to tell which skill fits
- **THEN** the agent asks whether to plan it quickly or work through the full spec
