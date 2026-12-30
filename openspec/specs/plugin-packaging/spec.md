# plugin-packaging Specification

## Purpose
Defines how the plugin is installed and started on Claude Code and Codex, how the person begins a define, and what the plugin ships, so one folder works on both CLIs.

## Requirements

### Requirement: The plugin folder is self-contained
The system SHALL ship everything it needs at run time inside `plugin/`, with no `node_modules` and no source.

#### Scenario: Installed copy
- **WHEN** a CLI copies only `plugin/` into its plugin cache
- **THEN** the server, workflow, skills, step files, and review files are all present

### Requirement: The server is one committed bundle
The system SHALL ship the tool server as `plugin/server.mjs`, built from `server/`.

#### Scenario: Bundle
- **WHEN** a CLI starts the server
- **THEN** it runs the one bundled file with no install step

### Requirement: A stale bundle fails the check
The system SHALL fail `npm run check` when the bundle differs from a fresh build.

#### Scenario: Stale bundle
- **WHEN** `server/src` changes and the bundle is not rebuilt
- **THEN** `npm run check` fails and says to rebuild

### Requirement: The version is set in one place
The system SHALL take the version from `plugin/.claude-plugin/plugin.json` and report it from the server.

#### Scenario: Reported version
- **WHEN** the server is built
- **THEN** it reports the manifest's version

### Requirement: A version mismatch stops the build
The system SHALL stop the build when the Codex manifest or `server/package.json` has another version.

#### Scenario: Mismatch
- **WHEN** the Codex manifest has another version
- **THEN** the build exits with an error naming both files

### Requirement: The plugin has one name
The system SHALL give the plugin the name `define-openspec-change` in both manifests and both marketplace files.

#### Scenario: Names
- **WHEN** the manifests and marketplace files are read
- **THEN** the name is the same in all four

### Requirement: The marketplace entry carries no version
The system SHALL leave the version out of the Claude marketplace entry, so the plugin manifest decides.

#### Scenario: No version
- **WHEN** the Claude marketplace entry is read
- **THEN** it has no version field

### Requirement: The repository is a marketplace for both CLIs
The system SHALL make `define-openspec-change@agent-workflows` installable from `human-workflows/openspec/plugin` on both CLIs.

#### Scenario: Marketplace install
- **WHEN** the repository is added as a marketplace on either CLI
- **THEN** the plugin can be installed

### Requirement: The server starts on Claude Code
The system SHALL start the server on Claude Code from `.mcp.json` with the plugin root.

#### Scenario: Claude Code
- **WHEN** Claude Code starts the server
- **THEN** the session directory is `CLAUDE_PROJECT_DIR`

### Requirement: The server starts on Codex
The system SHALL start the server on Codex from `.codex-mcp.json`, in the plugin folder.

#### Scenario: Codex
- **WHEN** Codex starts the server in the plugin folder
- **THEN** the server runs `node ./server.mjs`

### Requirement: On Codex the session directory comes from call metadata
The system SHALL take the session directory from the sandbox state in each call's `_meta` on Codex.

#### Scenario: Codex metadata
- **WHEN** a call carries the sandbox state in `_meta`
- **THEN** the work happens in that directory, not where the server started

### Requirement: Codex receives the variables the server needs
The system SHALL list in `.codex-mcp.json` the variables that acpx, the agents it starts, git, and `gh` need, including the wait setting and the child marker.

#### Scenario: Forwarded variables
- **WHEN** Codex starts the server
- **THEN** variables such as `GH_TOKEN`, `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, and the Bedrock and Vertex settings are passed through when set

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

### Requirement: Review instructions are bundled
The system SHALL ship review instruction files for the proposal and the approach, and the review steps SHALL give the lead their text to send to the reviewers inside the prompt, not as a path.

#### Scenario: Review files
- **WHEN** a review step is returned
- **THEN** its text holds the text of its review instructions file, not a path to it

### Requirement: Tools declare their effects
The system SHALL give each tool annotations that say whether it writes, is destructive, is idempotent, and reaches outside the repository.

#### Scenario: Annotations
- **WHEN** the tool list is read
- **THEN** `next_step` is marked destructive, `get_crosscheck` is read-only, and `crosscheck` is not read-only

### Requirement: Internal errors show only the message
The system SHALL show an internal error to the model as its message only, and send the stack to stderr.

#### Scenario: Internal error
- **WHEN** a tool throws unexpectedly
- **THEN** the result is an error with the message, and the stack goes to stderr

### Requirement: Only the user starts a crosscheck skill
The system SHALL ship a `crosscheck` skill that models cannot start on their own: `disable-model-invocation: true` on Claude Code and implicit invocation turned off on Codex.

#### Scenario: Model invocation on Claude Code
- **WHEN** Claude Code lists skills for the model
- **THEN** `crosscheck` is not loaded unless the user types the command

#### Scenario: Model invocation on Codex
- **WHEN** Codex chooses skills for a task
- **THEN** it does not start `crosscheck` unless the user names it

#### Scenario: Starting a crosscheck
- **WHEN** the user types `/define-openspec-change:crosscheck` on Claude Code or `$crosscheck` on Codex
- **THEN** the skill runs, with or without a define in progress

### Requirement: The crosscheck skill reviews anything
The system SHALL have the `crosscheck` skill review whatever the user names, with no define-specific steps: write a self-contained prompt that strictly tells reviewers not to change anything, call `crosscheck`, wait for the result, check each finding, and report one combined result that includes any failed reviewer.

#### Scenario: A review outside a define
- **WHEN** the user starts the skill and names code, a diff, a document, or a plan to review
- **THEN** the agent runs one crosscheck on it and reports the checked findings and any reviewer that failed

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

### Requirement: Codex passes on the user's CLI choice
The system SHALL have Codex pass `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` to the plugin's server when the user has set them.

#### Scenario: Codex leads
- **WHEN** Codex leads, the user has set `CLAUDE_CODE_EXECUTABLE`, and a Claude reviewer starts
- **THEN** the reviewer runs the CLI that `CLAUDE_CODE_EXECUTABLE` names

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
