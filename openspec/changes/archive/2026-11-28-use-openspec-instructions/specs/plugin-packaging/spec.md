## MODIFIED Requirements

### Requirement: The plugin folder is self-contained
The system SHALL ship everything it needs at run time inside `plugin/`, with no `node_modules` and no source.

#### Scenario: Installed copy
- **WHEN** a CLI copies only `plugin/` into its plugin cache
- **THEN** the server, workflow, skills, step files, and review files are all present

### Requirement: The define skill starts the workflow
The system SHALL have the `define` skill call `next_step` with `start: true` and the change name, and carry out each result.

#### Scenario: Starting a define
- **WHEN** the user types `/define-openspec-change:define <name>` on Claude Code or `$define <name>` on Codex
- **THEN** the skill calls `next_step` with that name and carries out each result

#### Scenario: Starting a define by asking
- **WHEN** the user asks the agent to define a change and the agent starts the `define` skill
- **THEN** the skill calls `next_step` with the change's name and carries out each result

## REMOVED Requirements

### Requirement: Only the user starts a define on Claude Code
**Reason**: An agent can now start a define when the user asks for one.
**Migration**: None. Typing `/define-openspec-change:define` still starts one.

### Requirement: The define skill asks for a missing name
**Reason**: The skill already names the change itself and asks only what the change is about. This spec had not caught up.
**Migration**: None. See "The define skill names the change".

### Requirement: Step skills are bundled
**Reason**: The `propose`, `spec`, `design`, and `test-plan` skills become step files that the server puts into their steps' prompts.
**Migration**: None. The steps never needed the user to start these skills. See "Step files are bundled".

## ADDED Requirements

### Requirement: An agent can start a define
The system SHALL let an agent start the `define` skill on its own when the user asks it to define a change, on Claude Code and on Codex.

#### Scenario: Model invocation on Claude Code
- **WHEN** Claude Code lists skills for the model
- **THEN** `define` is among them

#### Scenario: Asked in words
- **WHEN** the user asks the agent, on either CLI, to define a new change without typing the command
- **THEN** the agent can start the `define` skill

### Requirement: The define skill names the change
The system SHALL have the `define` skill use the change name the request gives, or else name the change itself from what the user said it is about, and SHALL NOT ask the user for a name or to confirm one.

#### Scenario: A named change
- **WHEN** the request names the change
- **THEN** the skill uses that name

#### Scenario: No name given
- **WHEN** the user says what the change is about but gives no name
- **THEN** the skill picks a short name that starts with a verb and that no change under `openspec/changes/` uses, archived ones included, says it in passing, and starts the define

#### Scenario: A taken name
- **WHEN** `next_step` refuses because the name is taken
- **THEN** the skill picks another name the same way and calls `next_step` again

### Requirement: The define skill asks what a change is about only when it must
The system SHALL have the `define` skill ask what the change is about only when the user has not said, and then name the change from the answer.

#### Scenario: Nothing said
- **WHEN** the user asks for a define without saying what the change is about
- **THEN** the skill asks what it is about, then names the change from the answer

### Requirement: The define skill continues a define in progress
The system SHALL have the `define` skill continue the in-progress define that matches what the user said, and ask which one only when several are in progress and none clearly matches.

#### Scenario: One match
- **WHEN** the user asks to continue a define and one define in progress matches
- **THEN** the skill uses that change's name

#### Scenario: No clear match
- **WHEN** several defines are in progress and none clearly matches what the user said
- **THEN** the skill asks which one, saying what each is about

### Requirement: Step files are bundled
The system SHALL ship a step file in `steps/` for each of the proposal, specs, design, and test-plan steps, and the `define`, `crosscheck`, `ask-questions`, and `setup` skills under `skills/`.

#### Scenario: Plugin folder
- **WHEN** the plugin folder is read
- **THEN** each step file is under `steps/`, each of those skills is under `skills/`, and there is no `propose`, `spec`, `design`, `test-plan`, or `call-agent` skill

#### Scenario: No agent starts a step on its own
- **WHEN** either CLI lists the plugin's skills for the model
- **THEN** no step's process is among them
