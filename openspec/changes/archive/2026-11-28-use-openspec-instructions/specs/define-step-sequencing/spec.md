## MODIFIED Requirements

### Requirement: Step prompts have their placeholders filled
The system SHALL replace `{{change_name}}` with the change name and each `{{review:<file>}}` with the text of that file in the plugin's `reviews/` folder, in each step prompt before returning it.

#### Scenario: Filled prompt
- **WHEN** a step is returned
- **THEN** the text holds the change name, and the full text of each review file its prompt names

### Requirement: Shared step text is written once and added to each step
The system SHALL add the workflow file's `every_step` text after each step's own prompt and its step file, then OpenSpec's guidance for the step when it has any, and SHALL add no other shared text. A step's own prompt says whether and when to run `crosscheck`.

#### Scenario: A review step
- **WHEN** the proposal or approach-review step is returned
- **THEN** its text holds the step's own prompt, its step file when it has one, the `every_step` text, and OpenSpec's guidance when the step has any, in that order, each once, before the instruction to call `next_step`

#### Scenario: Any other step
- **WHEN** the specs, design, or test-plan step is returned
- **THEN** its text holds the step's own prompt, its step file, the `every_step` text, and OpenSpec's guidance when the step has any, in that order, each once, before the instruction to call `next_step`

### Requirement: The workflow file is checked at startup
The system SHALL refuse to start, and say what is wrong, when `workflow.yaml` is missing, is not valid YAML, or breaks the workflow rules.

#### Scenario: A malformed workflow
- **WHEN** the file has no name, no description, no steps, a repeated step id, a step with no prompt, a key under `shared_prompts` other than `every_step`, a placeholder other than `{{change_name}}` and `{{review:<file>}}`, a `{{review:<file>}}` whose file is not in the plugin's `reviews/` folder, a file in `steps/`, other than a hidden one, that is not named after a step, or a step file that resolves outside the plugin's `steps/` folder
- **THEN** the server exits with a message naming the file and the problem

## ADDED Requirements

### Requirement: A step's step file is added after its prompt
The system SHALL add the text of the plugin's `steps/<step id>.md`, when that file exists, after the step's own prompt and before the `every_step` text.

#### Scenario: A step with a step file
- **WHEN** the proposal, specs, design, or test-plan step is returned
- **THEN** its text holds the whole of that step's file, after the step's own prompt

#### Scenario: A step without one
- **WHEN** the approach-review step is returned
- **THEN** its text holds no step file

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
