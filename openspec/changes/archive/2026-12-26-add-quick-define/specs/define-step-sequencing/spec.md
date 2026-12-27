# Spec Delta

## ADDED Requirements

### Requirement: A define has a mode
The system SHALL let the call that starts a define set its mode, interactive or quick, and SHALL save the mode in the define's state file. A start that sets no mode, and a state file that holds none, SHALL mean interactive.

#### Scenario: Quick start
- **WHEN** a new define is started in quick mode
- **THEN** its state file records quick

#### Scenario: Define from an earlier version
- **WHEN** a define whose state file holds no mode is resumed
- **THEN** it goes on as an interactive define

### Requirement: A define keeps its mode
The system SHALL keep the mode a define started in, whatever mode a later call asks for, and SHALL say which mode the define is in when it starts or resumes.

#### Scenario: Quick define resumed with the define skill
- **WHEN** a quick define is resumed in a new session with no mode set
- **THEN** the current step is returned for quick mode, and the text says the define is quick

#### Scenario: Interactive define resumed as quick
- **WHEN** an interactive define is resumed with the mode set to quick
- **THEN** the current step is returned for interactive mode, and the text says the define is interactive

### Requirement: A step's text fits the define's mode
The system SHALL return, for each step, the text that applies to both modes and the text for the define's mode, and SHALL leave out the text for the other mode. This SHALL hold for the step's prompt, its step file, the shared step text, and the messages the system adds.

#### Scenario: Step in quick mode
- **WHEN** a step with parts for each mode is returned for a quick define
- **THEN** its text holds the shared parts and the quick parts in their written order, and none of the interactive parts

#### Scenario: Step in interactive mode
- **WHEN** the same step is returned for an interactive define
- **THEN** its text holds the shared parts and the interactive parts, and none of the quick parts

### Requirement: A quick define with no specs skips the specs step
When a quick define completes the proposal step and its change declares `skip_specs: true`, the system SHALL return the design step next. An interactive define SHALL still need a spec.

#### Scenario: Quick define with no specs
- **WHEN** the proposal step of a quick define completes and the change declares `skip_specs: true`
- **THEN** the design step is returned

#### Scenario: Interactive define with no specs
- **WHEN** an interactive define's change declares `skip_specs: true` and has no spec file
- **THEN** completing the specs step is refused and names the missing file

#### Scenario: Unreadable declaration
- **WHEN** the proposal step of a quick define completes and the change's `.openspec.yaml` is not valid YAML
- **THEN** the call is refused and names the file

## MODIFIED Requirements

### Requirement: A step's step file is added after its prompt
The system SHALL add the text of the plugin's `steps/<step id>.md`, when that file exists, after the step's own prompt and before the `every_step` text, keeping only the parts for the define's mode.

#### Scenario: A step with a step file
- **WHEN** the proposal, specs, design, or test-plan step is returned
- **THEN** its text holds that step's file, without the parts for the other mode, after the step's own prompt

#### Scenario: A step without one
- **WHEN** the approach-review step is returned
- **THEN** its text holds no step file

### Requirement: The workflow file is checked at startup
The system SHALL refuse to start, and say what is wrong, when `workflow.yaml` is missing, is not valid YAML, or breaks the workflow rules.

#### Scenario: A malformed workflow
- **WHEN** the file has no name, no description, no steps, a repeated step id, a step with no prompt, a key under `shared_prompts` other than `every_step`, a placeholder other than `{{change_name}}` and `{{review:<file>}}`, a `{{review:<file>}}` whose file is not in the plugin's `reviews/` folder, a file in `steps/`, other than a hidden one, that is not named after a step, a step file that resolves outside the plugin's `steps/` folder, or a part marked for a mode that is not closed, is not on its own line, or names an unknown mode
- **THEN** the server exits with a message naming the file and the problem

### Requirement: Each step's file is checked before advancing
The system SHALL check the current step's file before it returns the next step.

#### Scenario: Files by step
- **WHEN** the agent completes proposal, specs, design, or test-plan
- **THEN** the system requires a non-empty `proposal.md`, at least one non-empty `specs/<capability>/spec.md`, a non-empty `design.md`, or a non-empty `test-plan.md`, respectively

#### Scenario: A step with no check
- **WHEN** the agent completes approach-review
- **THEN** no file check is made for that step alone

#### Scenario: A quick define with no specs
- **WHEN** a quick define whose change declares `skip_specs: true` finishes
- **THEN** no spec file is required, and the other files are

### Requirement: Every step states the fixed rules
The system SHALL state in every step the rules the plugin's checks rely on, as they apply to the define's mode: every change has at least one spec, except, in a quick define, a change with no behavior to specify, each capability is one folder under `specs/`, an interactive define never sets `skip_specs`, a define writes no `tasks.md` and always writes `design.md`, and every edit stays in the change folder.

#### Scenario: Any step
- **WHEN** any step is returned
- **THEN** its text holds those rules once

### Requirement: The user is asked how to proceed
In an interactive define's `approach-review`, the agent SHALL present the review's findings and discuss them as before, and SHALL ask the user how to proceed along with the approval of the updates, or on its own when there is nothing to update, listing the choices that fit the checkout with the recommended one first. It SHALL apply the approved updates after the answer, then carry out the choice.

#### Scenario: Findings and the question
- **WHEN** the approach review's findings have been presented
- **THEN** the agent asks for approval of the updates and for the choice of how to proceed, before it changes any document

#### Scenario: Nothing to update
- **WHEN** the approach review leaves no update to make
- **THEN** the agent asks only how to proceed

### Requirement: The choices fit the checkout
In an interactive define, on the default branch, with a detached HEAD, or when the default branch cannot be told, the choices SHALL be implement on a new branch, recommended, and write and stop. On any other branch they SHALL be implement on a new branch off this one, recommended, implement on this branch, which says it detaches the checkout, and write and stop.

#### Scenario: On the default branch
- **WHEN** the define reaches the question on the default branch
- **THEN** the choices are implement on a new branch, then write and stop

#### Scenario: On a feature branch
- **WHEN** the define reaches the question on `feature/x`
- **THEN** the choices are implement on a new branch off `feature/x`, then implement on `feature/x`, saying it detaches the checkout, then write and stop

### Requirement: A saved preference answers the question
When the user's saved instructions or memory say how to proceed after an interactive define, the agent SHALL take the choice they name without asking how to proceed and SHALL say in one line which choice it took. It SHALL still ask for approval of the review's updates. A preference for a new branch SHALL mean the new-branch choice that fits the checkout. When the saved choice fits none of the choices, the agent SHALL ask.

#### Scenario: Always a new branch, on a feature branch
- **WHEN** the user's memory says to always implement on a new branch and the checkout is on `feature/x`
- **THEN** the agent does not ask how to proceed, takes implement on a new branch off `feature/x`, and says so in one line

#### Scenario: A preference and an update to approve
- **WHEN** the user's memory says to always implement on a new branch and the review's findings call for a change to the design
- **THEN** the agent asks for approval of the update, does not ask how to proceed, and changes no document before the approval

#### Scenario: A preference that does not fit
- **WHEN** the user's instructions say to always implement on the current branch and the checkout is on the default branch
- **THEN** the agent asks how to proceed

### Requirement: Nothing to choose skips the question
When the repository has no commit yet, has no `origin`, or the `implement-on-archon` skill is not available in the session, an interactive define's agent SHALL NOT ask how to proceed and SHALL finish with write and stop, whatever a saved preference says. It SHALL still ask for approval of the review's updates. Without the skill, it SHALL say in one line that the codagent-archon plugin would offer to implement the change.

#### Scenario: No implement skill
- **WHEN** the session has the define plugin but not codagent-archon
- **THEN** the agent does not ask how to proceed, finishes with write and stop, and mentions codagent-archon in one line

#### Scenario: No commit yet
- **WHEN** the repository has no commit
- **THEN** the agent does not ask how to proceed and finishes with write and stop

#### Scenario: No origin
- **WHEN** the repository has no `origin` and the user's memory says to always implement on a new branch
- **THEN** the agent does not ask how to proceed and finishes with write and stop
