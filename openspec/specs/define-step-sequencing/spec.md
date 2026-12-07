# define-step-sequencing Specification

## Purpose
Defines how a define run is started, resumed, and moved through the ordered steps, and how each step's file is checked before the run advances.

## Requirements

### Requirement: Steps run in the workflow file's order
The system SHALL run the steps in the order given in `plugin/workflow.yaml`.

#### Scenario: The shipped steps
- **WHEN** the shipped workflow is loaded
- **THEN** the steps are proposal, specs, design, test-plan, and approach-review, in that order

#### Scenario: A step is returned once
- **WHEN** the agent completes each step in turn
- **THEN** each call returns the next step's prompt once

### Requirement: Step prompts have their placeholders filled
The system SHALL replace `{{change_name}}` with the change name and each `{{review:<file>}}` with the text of that file in the plugin's `reviews/` folder, in each step prompt before returning it.

#### Scenario: Filled prompt
- **WHEN** a step is returned
- **THEN** the text holds the change name, and the full text of each review file its prompt names

### Requirement: A step's step file is added after its prompt
The system SHALL add the text of the plugin's `steps/<step id>.md`, when that file exists, after the step's own prompt and before the `every_step` text.

#### Scenario: A step with a step file
- **WHEN** the proposal, specs, design, or test-plan step is returned
- **THEN** its text holds the whole of that step's file, after the step's own prompt

#### Scenario: A step without one
- **WHEN** the approach-review step is returned
- **THEN** its text holds no step file

### Requirement: Shared step text is written once and added to each step
The system SHALL add the workflow file's `every_step` text after each step's own prompt and its step file, then OpenSpec's guidance for the step when it has any, and SHALL add no other shared text. A step's own prompt says whether and when to run `crosscheck`.

#### Scenario: A review step
- **WHEN** the proposal or approach-review step is returned
- **THEN** its text holds the step's own prompt, its step file when it has one, the `every_step` text, and OpenSpec's guidance when the step has any, in that order, each once, before the instruction to call `next_step`

#### Scenario: Any other step
- **WHEN** the specs, design, or test-plan step is returned
- **THEN** its text holds the step's own prompt, its step file, the `every_step` text, and OpenSpec's guidance when the step has any, in that order, each once, before the instruction to call `next_step`

### Requirement: Each step ends with an instruction to call next_step
The system SHALL tell the agent, with every step it returns, to call `next_step` when the step is complete.

#### Scenario: A middle step
- **WHEN** a step other than the last is returned
- **THEN** its text tells the agent to call `next_step` with the change name as its final action

#### Scenario: The last step
- **WHEN** the returned step is the last one
- **THEN** its text says that the next `next_step` call validates the change and commits its documents

### Requirement: The workflow file is checked at startup
The system SHALL refuse to start, and say what is wrong, when `workflow.yaml` is missing, is not valid YAML, or breaks the workflow rules.

#### Scenario: A malformed workflow
- **WHEN** the file has no name, no description, no steps, a repeated step id, a step with no prompt, a key under `shared_prompts` other than `every_step`, a placeholder other than `{{change_name}}` and `{{review:<file>}}`, a `{{review:<file>}}` whose file is not in the plugin's `reviews/` folder, a file in `steps/`, other than a hidden one, that is not named after a step, or a step file that resolves outside the plugin's `steps/` folder
- **THEN** the server exits with a message naming the file and the problem

### Requirement: Start creates the change folder
The system SHALL, when `next_step` is called with `start: true` and a new change name, run `openspec new change <name>`.

#### Scenario: A new define
- **WHEN** the agent starts a define with a name that has no change folder
- **THEN** the change folder exists

#### Scenario: OpenSpec fails
- **WHEN** `openspec new change` exits non-zero
- **THEN** the call is refused with the command's output

### Requirement: Start saves the first state and returns the first step
The system SHALL, after creating the change, save a state file that records the first step as current and return that step.

#### Scenario: A new define
- **WHEN** the change has just been created
- **THEN** the state file records the proposal step as current and the proposal step is returned

### Requirement: Change names use a fixed pattern
The system SHALL accept only change names made of lowercase letters, digits, and hyphens that start with a letter or digit.

#### Scenario: An invalid name
- **WHEN** the name contains an uppercase letter, a slash, a space, or a leading hyphen
- **THEN** the call is refused with the naming rule

### Requirement: An invalid name creates nothing
The system SHALL refuse an invalid change name before it creates any file or folder.

#### Scenario: Nothing is created
- **WHEN** an invalid name is refused
- **THEN** no change folder exists afterwards

### Requirement: Start refuses a folder define did not create
The system SHALL refuse to start over a change folder that has no state file.

#### Scenario: An existing folder
- **WHEN** `openspec/changes/<name>/` exists with no state file and the agent starts a define with that name
- **THEN** the call is refused and tells the user to choose another name

### Requirement: Completing refuses a folder define did not create
The system SHALL refuse to complete a step for a change that has no state file.

#### Scenario: Completing without a start
- **WHEN** `next_step` is called without `start` for a folder that has no state file
- **THEN** the call is refused and says no step is in progress for it

### Requirement: Resume returns the current step
The system SHALL, when `next_step` is called with `start: true` for a define in progress, return the current step without advancing.

#### Scenario: A new session picks up
- **WHEN** a second session, on either CLI, starts the same name after the first stopped at design
- **THEN** the design step is returned and no step is skipped or repeated

### Requirement: Resume lists the completed steps
The system SHALL list the completed steps, and where their files are, when it resumes a define.

#### Scenario: Completed steps
- **WHEN** a define stopped at design is resumed
- **THEN** the text lists proposal and specs as completed

### Requirement: Resume is recorded
The system SHALL add each resume, with the time, the lead CLI, and the step, to the state file.

#### Scenario: A resume entry
- **WHEN** a define is resumed
- **THEN** the state file's starts list gains an entry with mode `resume`

### Requirement: A finished define cannot be restarted
The system SHALL refuse `start` for a change that is already complete.

#### Scenario: A complete change
- **WHEN** the agent starts a define whose state is complete
- **THEN** the call is refused and gives the completion time

### Requirement: A finished define tells the agent to stop
The system SHALL tell the agent not to call `next_step` again when a complete define is completed again.

#### Scenario: Completing a complete change
- **WHEN** `next_step` is called without `start` for a complete define
- **THEN** the result says the workflow is finished and not to call again

### Requirement: Each step's file is checked before advancing
The system SHALL check the current step's file before it returns the next step.

#### Scenario: Files by step
- **WHEN** the agent completes proposal, specs, design, or test-plan
- **THEN** the system requires a non-empty `proposal.md`, at least one non-empty `specs/<capability>/spec.md`, a non-empty `design.md`, or a non-empty `test-plan.md`, respectively

#### Scenario: A step with no check
- **WHEN** the agent completes approach-review
- **THEN** no file check is made for that step alone

### Requirement: A failed file check refuses the call and names what is missing
The system SHALL refuse the call and name the missing file when the step's check fails.

#### Scenario: An empty file
- **WHEN** the step's file exists but is empty
- **THEN** the call is refused and names the missing file

#### Scenario: A failed check does not advance
- **WHEN** the call is refused
- **THEN** the current step in the state file is unchanged

### Requirement: OpenSpec must also report the artifact done
The system SHALL, for the proposal, specs, and design steps, also require `openspec status --change <name> --json` to report the matching artifact as `done`.

#### Scenario: OpenSpec disagrees
- **WHEN** the file is non-empty but OpenSpec reports the artifact in another status or does not report it
- **THEN** the call is refused and names the status OpenSpec gave

#### Scenario: OpenSpec fails
- **WHEN** `openspec status` exits non-zero or prints something that is not JSON
- **THEN** the call is refused with the command's output

### Requirement: Progress is saved in the change folder
The system SHALL record progress in `.define-openspec-change.json` inside the change folder.

#### Scenario: Recorded fields
- **WHEN** a step starts or completes
- **THEN** the file holds the workflow name, change name, status, current step, each step's start and completion times, each start or resume with its lead CLI, and the finished crosschecks, each with each reviewer's result

### Requirement: The state file is replaced in one step
The system SHALL write the state file by writing a temporary file and renaming it over the old one.

#### Scenario: No partial file
- **WHEN** the state is saved
- **THEN** the state file is either the old content or the new content

### Requirement: A state file is checked whole
The system SHALL refuse a state file that does not fit the workflow and the change.

#### Scenario: Wrong identity or steps
- **WHEN** the file has another workflow name or change name, an unknown step id, or a change folder other than the change's own
- **THEN** the file is unusable and the call is refused with the path

#### Scenario: Not JSON
- **WHEN** the file is not valid JSON
- **THEN** the call is refused with the path

### Requirement: An unusable state file is left as it was
The system SHALL NOT overwrite a state file it refused.

#### Scenario: A corrupt file
- **WHEN** the state file is refused
- **THEN** its bytes are the same afterwards

### Requirement: The change name can be left out when one define is in progress
The system SHALL use the only define in progress when `change_name` is omitted.

#### Scenario: One define
- **WHEN** exactly one define is in progress and the name is omitted
- **THEN** that define's step is completed

### Requirement: An omitted name is refused when it is ambiguous
The system SHALL refuse a call with no `change_name` when no define or more than one define is in progress.

#### Scenario: Two defines
- **WHEN** two changes are in progress and the name is omitted
- **THEN** the call is refused and lists both names

#### Scenario: Start needs a name
- **WHEN** `start` is true and the name is omitted
- **THEN** the call is refused and asks for a name

### Requirement: A git repository is required
The system SHALL refuse `next_step` when the session directory is not inside a git repository.

#### Scenario: Not a repository
- **WHEN** `next_step` is called outside a git repository
- **THEN** the call is refused and names the directory

### Requirement: next_step does not overlap a crosscheck
The system SHALL refuse `next_step` while a crosscheck is starting or running.

#### Scenario: A running review
- **WHEN** a crosscheck is running and the agent calls `next_step`
- **THEN** the call is refused and names the crosscheck id, telling the agent to collect it with `get_crosscheck` or stop it with `cancel_crosscheck` first

### Requirement: next_step does not overlap another next_step
The system SHALL refuse `next_step` while another `next_step` is running.

#### Scenario: Overlapping calls
- **WHEN** a `next_step` call is still running and another arrives
- **THEN** the second is refused and told to wait

### Requirement: An older state file still loads
The system SHALL load a state file that records crosscheck calls in the form used before this change, and SHALL keep those entries as they were.

#### Scenario: A define started before the change
- **WHEN** a define in progress has a state file with crosscheck calls recorded before this change
- **THEN** the file loads, the define continues from its current step, and the old entries are unchanged

### Requirement: Artifact steps carry OpenSpec's guidance
The system SHALL, when it returns the proposal, specs, or design step, run `openspec instructions <artifact> --change <name> --json` for that step's artifact, and add the instruction, the template, and the planning root it reports.

#### Scenario: The specs step
- **WHEN** the specs step is returned
- **THEN** its text holds the instruction, the template, and the planning root that `openspec instructions specs` reported for the change

### Requirement: Artifact steps carry the project's rules
The system SHALL add the project's rules for the step's artifact, as `openspec instructions` reports them, to the proposal, specs, and design steps.

#### Scenario: Rules set
- **WHEN** `openspec/config.yaml` sets rules for the step's artifact
- **THEN** the step's text holds those rules

#### Scenario: No rules
- **WHEN** the config sets no rules for the step's artifact
- **THEN** the step's text has no rules part

### Requirement: Every step carries the project's context
The system SHALL add the project's context, as `openspec instructions` reports it, to every step. The test-plan and approach-review steps have no OpenSpec artifact, so they take it from the proposal artifact's output.

#### Scenario: The test-plan step
- **WHEN** the test-plan step is returned
- **THEN** its text holds the context that `openspec instructions proposal` reported for the change

#### Scenario: No context
- **WHEN** the config sets no context
- **THEN** the step's text has no context part

### Requirement: Every step says which guidance governs what
The system SHALL state in every step that OpenSpec's guidance governs an artifact's format, and that the step and its step file govern the process: when to ask, when to write, which sections, and which artifacts.

#### Scenario: Any step
- **WHEN** any step is returned
- **THEN** its text holds that rule once

### Requirement: Every step states the fixed rules
The system SHALL state in every step the rules the plugin's checks rely on: every change has at least one spec, each capability is one folder under `specs/`, a define never sets `skip_specs`, a define writes no `tasks.md` and always writes `design.md`, and every edit stays in the change folder.

#### Scenario: Any step
- **WHEN** any step is returned
- **THEN** its text holds those rules once

### Requirement: A failed guidance fetch refuses the call
The system SHALL refuse the call and show the command's output when `openspec instructions` exits non-zero, prints something that is not JSON, or, for an artifact step, returns JSON with no instruction or no template.

#### Scenario: A non-zero exit
- **WHEN** `openspec instructions` exits non-zero
- **THEN** the call is refused with the command's output

#### Scenario: Not JSON
- **WHEN** `openspec instructions` prints something that is not JSON
- **THEN** the call is refused with the command's output

#### Scenario: No instruction
- **WHEN** the output for the proposal, specs, or design step has no instruction or no template
- **THEN** the call is refused with the command's output

### Requirement: A failed guidance fetch loses nothing
The system SHALL leave a define able to carry on after a failed guidance fetch, so that the same call made again picks up where it stopped.

#### Scenario: While advancing
- **WHEN** the current step's checks pass and the fetch for the next step fails
- **THEN** the call is refused, the current step in the state file is unchanged, and the same call made again completes that step

#### Scenario: A new define
- **WHEN** the fetch fails after `openspec new change` created the change folder
- **THEN** the change folder and its state file are kept with the proposal step current, and starting the same name again returns the proposal step

#### Scenario: A resume
- **WHEN** the fetch fails while a define is resumed
- **THEN** the current step in the state file is unchanged, and starting the same name again returns that step

### Requirement: Start and resume check the OpenSpec version
The system SHALL, when a define starts or resumes, check `openspec --version` before it creates or records anything, and refuse when the version is below 1.17, naming the version found and saying how to upgrade. It SHALL NOT refuse a newer version.

#### Scenario: An old version on a new define
- **WHEN** `openspec --version` reports 1.16.0 and the agent starts a new define
- **THEN** the call is refused with the version found and how to upgrade, and no change folder exists afterwards

#### Scenario: An old version on a resume
- **WHEN** `openspec --version` reports 1.16.0 and a define in progress is resumed
- **THEN** the call is refused and the state file is unchanged

#### Scenario: A newer version
- **WHEN** `openspec --version` reports 2.2.0
- **THEN** the define starts or resumes

#### Scenario: No usable version
- **WHEN** `openspec` is not on `PATH`, `openspec --version` fails, or its output is not a version
- **THEN** the call is refused, says OpenSpec 1.17 or later is required, and gives the command's output when there is one

#### Scenario: Checked once
- **WHEN** the check has passed and another define starts or resumes in the same server
- **THEN** the version is not checked again

### Requirement: The specs step also passes strict validation
The system SHALL, when the specs step completes and its file and status checks pass, run `openspec validate --type change <name> --strict --no-interactive`, and refuse the call with the command's output when it fails.

#### Scenario: An over-long requirement
- **WHEN** an ADDED requirement's description in the change is over 500 characters
- **THEN** the call is refused with the validation output, and the specs step is still current

#### Scenario: A missing spec is reported alone
- **WHEN** the change has no spec file
- **THEN** the call is refused and names the missing file, and validation is not run

#### Scenario: Validation passes
- **WHEN** strict validation exits 0
- **THEN** the design step is returned
