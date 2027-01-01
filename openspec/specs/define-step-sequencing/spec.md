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
The system SHALL add the text of the plugin's `steps/<step id>.md`, when that file exists, after the step's own prompt and before the `every_step` text, keeping only the parts for the define's mode.

#### Scenario: A step with a step file
- **WHEN** the proposal, specs, design, or test-plan step is returned
- **THEN** its text holds that step's file, without the parts for the other mode, after the step's own prompt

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
- **THEN** its text says that the next `next_step` call validates the change and commits its documents, that the call turns publishing off when the step says so, and that the agent then carries out the rest of the step

### Requirement: The workflow file is checked at startup
The system SHALL refuse to start, and say what is wrong, when `workflow.yaml` is missing, is not valid YAML, or breaks the workflow rules.

#### Scenario: A malformed workflow
- **WHEN** the file has no name, no description, no steps, a repeated step id, a step with no prompt, a key under `shared_prompts` other than `every_step`, a placeholder other than `{{change_name}}` and `{{review:<file>}}`, a `{{review:<file>}}` whose file is not in the plugin's `reviews/` folder, a file in `steps/`, other than a hidden one, that is not named after a step, a step file that resolves outside the plugin's `steps/` folder, or a part marked for a mode that is not closed, is not on its own line, or names an unknown mode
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
The system SHALL check the current step's file before it returns the next step, except that a quick define whose change declares `skip_specs: true` SHALL need no spec to leave the specs step.

#### Scenario: Files by step
- **WHEN** the agent completes proposal, specs, design, or test-plan
- **THEN** the system requires a non-empty `proposal.md`, at least one non-empty `specs/<capability>/spec.md`, a non-empty `design.md`, or a non-empty `test-plan.md`, respectively. At the specs step, a quick define with `skip_specs: true` needs no spec file.

#### Scenario: A step with no check
- **WHEN** the agent completes approach-review
- **THEN** no file check is made for that step alone

#### Scenario: A quick define with no specs
- **WHEN** a quick define whose change declares `skip_specs: true` finishes
- **THEN** no spec file is required, and the other files are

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
The system SHALL state in every step the rules the plugin's checks rely on, as they apply to the define's mode: every change has at least one spec, except, in a quick define, a change with no behavior to specify, each capability is one folder under `specs/`, an interactive define never sets `skip_specs`, a define writes no `tasks.md` and always writes `design.md`, and every edit stays in the change folder, except that the proposal step may write the text of Claude Code's plan sidebar.

#### Scenario: Any step
- **WHEN** any step is returned
- **THEN** its text holds those rules once

#### Scenario: Proposal shown in the sidebar
- **WHEN** the agent, at the proposal step, puts the proposal in Claude Code's plan sidebar
- **THEN** no rule in the step's text forbids it, and every document of the change is still written in the change folder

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

### Requirement: A new branch is named after the change
A new branch SHALL take the change's name. When a local branch or a branch on `origin` already has that name, it SHALL take the change's name with the first free number added, starting at 2. The choice SHALL show the name.

#### Scenario: Name taken by the current branch
- **WHEN** the checkout is on a branch named `add-dark-mode` and the change is `add-dark-mode`
- **THEN** the new branch off this one is named `add-dark-mode-2`

### Requirement: Implement on a new branch leaves the checkout where it was
For implement on a new branch, the agent SHALL create the branch at the current commit, finish the define on it with publishing off, then return the checkout to the branch or commit it was on. The change folder SHALL be as that branch or commit has it, without the new commit, and other work SHALL stay as it was. The agent SHALL NOT delete files to clear the folder.

#### Scenario: On main
- **WHEN** the user chooses implement on a new branch on `main`
- **THEN** the new branch holds one commit with only the change folder, `main` does not move, the checkout is on `main` without the change folder, and other uncommitted work is unchanged

#### Scenario: A define resumed after its folder was committed
- **WHEN** an earlier commit on `main` already holds part of the change folder and the user chooses implement on a new branch
- **THEN** the checkout is on `main` with the folder as `main` has it committed, and the new branch holds the finished documents

#### Scenario: The checkout cannot return
- **WHEN** a committed file changed after the commit, so git refuses to switch back
- **THEN** the agent reports the commit, the branch that holds it and git's message, and does not launch

### Requirement: A failed finish on a new branch is undone
When the finish fails on a new branch, the agent SHALL return the checkout to where it was and delete the new branch before it reports. Before it retries, it SHALL create the branch again.

#### Scenario: A hook rejects the commit
- **WHEN** a commit hook rejects the commit on the new branch
- **THEN** the checkout is back where it was, the new branch is gone, and the agent reports the failure

#### Scenario: The retry after a rejected commit
- **WHEN** the problem is fixed and the agent finishes the define again
- **THEN** the commit is on the new branch, created again, and `main` does not move

### Requirement: Implement on a new branch off this one keeps the checkout
For implement on a new branch off this one, the agent SHALL finish the define on the current branch with publishing off, and SHALL leave the checkout on that branch.

#### Scenario: On a feature branch
- **WHEN** the user chooses implement on a new branch off `feature/x`
- **THEN** `feature/x` holds the commit, nothing is pushed, and the checkout is still on `feature/x`

### Requirement: Implement on this branch detaches the checkout
For implement on this branch, the agent SHALL finish the define on the current branch with publishing off, then detach the checkout at that commit, keeping its files, index and uncommitted work. When the detach fails, the agent SHALL report it and SHALL NOT launch.

#### Scenario: Detached after the commit
- **WHEN** the user chooses implement on `feature/x`
- **THEN** `feature/x` holds the commit, nothing is pushed, the checkout is on no branch at that commit, and uncommitted work is unchanged

### Requirement: A detached checkout is put back or reported
After implement on this branch detached the checkout, when the launch stops without starting a run, the agent SHALL switch the checkout back onto the branch before it reports. When a run starts, the agent SHALL say that the checkout is detached and that the user switches back to the branch after the run.

#### Scenario: The launch stops after the detach
- **WHEN** the launch for `feature/x` stops because a role is unbound
- **THEN** the checkout is on `feature/x` again, and the agent gives the launch's reason

#### Scenario: The run starts after the detach
- **WHEN** the run on `feature/x` starts
- **THEN** the agent says the checkout is detached and to switch back to `feature/x` after the run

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

### Requirement: The agent launches the implementation
After an implement choice, the agent SHALL run `implement-on-archon` in the same session without asking again: on the new branch from the default branch, with no base and the default branch as its pull request target; on the current branch after a detach, with no base; or on the new branch with the current branch as its base. When the launch stops, the agent SHALL say the change is defined, name the branch that holds it, and give the launch's reason.

#### Scenario: Launch after a new branch from main
- **WHEN** the define finished on a new branch `add-dark-mode` from `main`
- **THEN** the agent runs `implement-on-archon` for the change on `add-dark-mode`, with `main` as its pull request target, without another question

#### Scenario: Launch off a feature branch
- **WHEN** the define finished on `feature/x` with implement on a new branch off this one
- **THEN** the agent runs `implement-on-archon` for the change with the new branch's name and `feature/x` as its base

#### Scenario: The launch stops
- **WHEN** the launch refuses because a role is unbound
- **THEN** the agent says the change is defined and committed, names the branch that holds it, and gives the launch's reason

### Requirement: A define has a mode
The system SHALL let the call that starts a define set its mode, interactive or quick, and SHALL save the mode in the define's state file. A start that sets no mode, and a state file that holds none, SHALL mean interactive.

#### Scenario: Quick start
- **WHEN** a new define is started in quick mode
- **THEN** its state file records quick

#### Scenario: Define from an earlier version
- **WHEN** a define whose state file holds no mode is resumed
- **THEN** it goes on as an interactive define

### Requirement: A define keeps its mode
The system SHALL keep the mode a define started in, whatever mode a later call asks for, except that an interactive define resumed with the mode set to quick SHALL switch to quick mode, and that completing the proposal step with a mode set SHALL switch the define to that mode. The system SHALL say which mode the define is in with every step it returns.

#### Scenario: Quick define resumed with the define skill
- **WHEN** a quick define is resumed in a new session with no mode set
- **THEN** the current step is returned for quick mode, and the text says the define is quick

#### Scenario: Interactive define resumed as quick
- **WHEN** an interactive define is resumed with the mode set to quick
- **THEN** the current step is returned for quick mode, and the text says the define is quick

#### Scenario: Interactive define resumed with no mode
- **WHEN** an interactive define is resumed with no mode set
- **THEN** the current step is returned for interactive mode, and the text says the define is interactive

#### Scenario: Quick define resumed as interactive
- **WHEN** a quick define is resumed with the mode set to interactive
- **THEN** the current step is returned for quick mode, and the text says the define is quick

#### Scenario: Next step names the mode
- **WHEN** a step completes and the next one is returned
- **THEN** the text says which mode the define is in

### Requirement: A step's text fits the define's mode
The system SHALL return, for each step, the text that applies to both modes and the text for the define's mode, and SHALL leave out the text for the other mode. This SHALL hold for the step's prompt, its step file, the shared step text, and the messages the system adds.

#### Scenario: Step in quick mode
- **WHEN** a step with parts for each mode is returned for a quick define
- **THEN** its text holds the shared parts and the quick parts in their written order, and none of the interactive parts

#### Scenario: Step in interactive mode
- **WHEN** the same step is returned for an interactive define
- **THEN** its text holds the shared parts and the interactive parts, and none of the quick parts

### Requirement: A quick define with no specs skips the specs step
When a quick define completes the proposal or specs step and its change declares `skip_specs: true`, the system SHALL return the design step next without requiring a spec. An interactive define SHALL still need a spec.

#### Scenario: Quick define with no specs
- **WHEN** the proposal step of a quick define completes and the change declares `skip_specs: true`
- **THEN** the design step is returned

#### Scenario: Quick define declares no specs at the specs step
- **WHEN** a quick define reaches the specs step, then declares `skip_specs: true` and calls `next_step` to complete that step
- **THEN** the design step is returned without requiring a spec, and strict validation still runs at finish

#### Scenario: Interactive define with no specs
- **WHEN** an interactive define's change declares `skip_specs: true` and has no spec file
- **THEN** completing the specs step is refused and names the missing file

#### Scenario: Unreadable declaration
- **WHEN** the agent calls `next_step` to complete the proposal or specs step of a quick define and the change's `.openspec.yaml` is not valid YAML
- **THEN** the call is refused, names the file, and leaves the current step unchanged

### Requirement: A switch to quick mode is saved
When an interactive define switches to quick mode, the system SHALL save the new mode and the step at which it switched in the define's state file. A resume that switches SHALL NOT advance the define or change its completed steps. A refused resume SHALL leave the define interactive.

#### Scenario: Switch at the design step
- **WHEN** an interactive define at the design step is resumed with the mode set to quick
- **THEN** the state file records quick and the design step as where it switched, design is still the current step, and the proposal and specs steps are still completed

#### Scenario: Later steps and finish
- **WHEN** a define that switched at the design step completes design and the steps after it
- **THEN** each later step is returned for quick mode, and the define finishes as a quick define does

#### Scenario: Define from an earlier version
- **WHEN** a define whose state file holds no mode is resumed with the mode set to quick
- **THEN** it switches to quick mode as an interactive define does

#### Scenario: State that does not fit
- **WHEN** a state file records a switch but its mode is not quick
- **THEN** the file is unusable, as any state file that does not fit

#### Scenario: Resume refused
- **WHEN** the resume that asks for the switch is refused, such as when OpenSpec's guidance cannot be fetched
- **THEN** the state file is unchanged and the define is still interactive

### Requirement: Steps after a switch say where it happened
The system SHALL state, in the step returned by the switch and in every step returned after it while the define stays in quick mode, the step at which the define switched, and that the person's decisions from before the switch stand. It SHALL state neither for a define that never switched, or that has switched back to interactive.

#### Scenario: New session after a switch
- **WHEN** a define that switched at the design step is resumed at the test-plan step in a new session
- **THEN** the text says that the define switched to quick mode during the design step and that the person's earlier decisions stand

#### Scenario: Define started in quick mode
- **WHEN** a step is returned for a define that started in quick mode
- **THEN** the text does not mention a switch

#### Scenario: Quick define resumed as quick
- **WHEN** a define that switched at the design step is resumed at a later step with the mode set to quick
- **THEN** the design step is still recorded as where it switched

### Requirement: A completing call switches the mode only at the proposal step
The system SHALL refuse a call that completes any step after the proposal with a mode that is not the define's. For quick, it SHALL say to resume the define with the mode set to quick. For interactive, it SHALL say that a quick define can switch only when its proposal completes. It SHALL leave the define as it was.

#### Scenario: Switch asked for while completing a step
- **WHEN** the agent calls `next_step` without `start` and with the mode set to quick for an interactive define at the design step
- **THEN** the call is refused and says to resume the define with the mode set to quick, the define is still interactive, and its current step is unchanged

#### Scenario: Quick define completed with its own mode
- **WHEN** the agent completes a step of a quick define with the mode set to quick
- **THEN** the call works as it does with no mode set

#### Scenario: Interactive asked for at a later step
- **WHEN** the design step of a quick define is completed with the mode set to interactive
- **THEN** the call is refused with that reason, and the define is still quick and at the design step

### Requirement: Completing the proposal can switch the mode
When a call completes the proposal step with a mode that is not the define's, the system SHALL check the step as usual, save the new mode, and return the next step for that mode. For quick, it SHALL record the proposal step as where the define switched. For interactive, it SHALL record no switch to quick mode. A refused call SHALL leave the define as it was.

#### Scenario: Quick to interactive
- **WHEN** a quick define's proposal step is completed with the mode set to interactive
- **THEN** the state file records interactive and the proposal step as completed, and the specs step is returned for interactive mode

#### Scenario: Interactive to quick
- **WHEN** an interactive define's proposal step is completed with the mode set to quick
- **THEN** the state file records quick, the proposal step as completed and as where the define switched, and the specs step is returned for quick mode

#### Scenario: Handed over, then switched back
- **WHEN** an interactive define was handed over at the proposal step, and that step is then completed with the mode set to interactive
- **THEN** the define is interactive, and the text of its later steps does not mention a switch

#### Scenario: Proposal missing
- **WHEN** the proposal step is completed with another mode and `proposal.md` is empty
- **THEN** the call is refused as it is with no mode set, and the define keeps its mode

#### Scenario: Guidance cannot be fetched
- **WHEN** OpenSpec's guidance for the specs step cannot be fetched during the switch
- **THEN** the call is refused, and the define keeps its mode and is still at the proposal step

### Requirement: A change with no specs cannot switch to interactive
The system SHALL refuse a call that completes the proposal step of a quick define with the mode set to interactive when the change declares `skip_specs: true`. It SHALL say that an interactive define needs a spec, and SHALL leave the define as it was.

#### Scenario: Refactor
- **WHEN** the proposal step of a quick define that declares `skip_specs: true` is completed with the mode set to interactive
- **THEN** the call is refused with that reason, and the define is still quick and at the proposal step

### Requirement: An interactive define offers the quick path after its proposal review
When the proposal crosscheck of an interactive define has finished with at least one successful reviewer, the agent SHALL ask how to continue, with lettered options in its message: first, go on step by step, marked as recommended; then, switch to quick mode; last, change something first. It SHALL ask together with approval of the review's updates, or on its own when there are none. It SHALL NOT ask when the person already said how to continue.

#### Scenario: Review leads to updates
- **WHEN** the agent agrees with two findings of the proposal crosscheck
- **THEN** the person sees both updates, in the plan sidebar in Claude Code when the sidebar file can be written, or in the message otherwise, and one message asks whether to make them and go on step by step, make them and switch to quick mode, or change something first

#### Scenario: Review leads to no updates
- **WHEN** the agent has no updates to propose after the crosscheck
- **THEN** it says so and asks only how to continue

#### Scenario: Person keeps going
- **WHEN** the person picks A, or approves in words without a letter
- **THEN** the agent makes the updates it showed and goes on to the specs step in interactive mode

#### Scenario: Person switches
- **WHEN** the person picks B
- **THEN** the agent makes the updates it showed, and the define goes on at the specs step in quick mode, with no second crosscheck or confirmation of the proposal

#### Scenario: Every reviewer failed
- **WHEN** no reviewer succeeded in the proposal crosscheck
- **THEN** the agent reports the failure and does not make this offer

#### Scenario: Already decided
- **WHEN** the person said earlier in the define that they want to approve every step
- **THEN** the agent asks only for approval of the review's updates, if there are any

### Requirement: The offer to switch says what it starts
In that offer, the agent SHALL say what switching starts, as the confirmation of a quick define does. When the repository has no commit or no `origin`, or the `implement-on-archon` skill is not available in the session, it SHALL say that the documents are committed locally, that no implementation starts, and why.

#### Scenario: Ready to launch
- **WHEN** nothing prevents a launch
- **THEN** the switch option says that the agent writes and reviews the remaining documents, commits them on a new branch and launches the implementation, which opens a pull request, with no other approval in between

#### Scenario: Implementation cannot be launched
- **WHEN** the `implement-on-archon` skill is not available in the session
- **THEN** the switch option says that the documents are committed locally and that no implementation starts, and names the missing skill

### Requirement: Changes asked for in the offer come before a switch
When the person asks to change something first, the agent SHALL make the changes they agree on, show what changed and ask how to continue again. When the changes replace the approach the reviewers read, it SHALL run the proposal crosscheck on the new proposal before it asks. It SHALL apply a review update only when the person has approved it. While the sidebar shows the proposal, the changes reach `proposal.md` when the person approves, as the `proposal-sidebar` capability requires.

#### Scenario: Smaller edit
- **WHEN** the person picks C and drops one item
- **THEN** the agent drops it, shows the change and makes the offer again, without another crosscheck

#### Scenario: Approach replaced
- **WHEN** the person picks C and replaces the approach
- **THEN** the agent revises the proposal, runs the crosscheck on the revised version, and makes the offer again with its result

#### Scenario: Review updates not approved
- **WHEN** the person picks C, asks for a change of their own, and says nothing about the review's updates
- **THEN** the updates are still open in the next offer, and are not in the proposal yet
