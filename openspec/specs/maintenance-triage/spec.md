# maintenance-triage Specification

## Purpose
Decides whether a maintenance work item can be done in one run, and when it can, turns it into a committed OpenSpec change that declares no spec changes, so the rest of the pack can deliver it. When it cannot, the run stops at once and says why.

## Requirements

### Requirement: Triage returns one verdict
After intake, a fresh agent on the `@reviewer` role at the large tier SHALL read the work item and the repository and return exactly one verdict, stop or proceed. The verdict and its reason SHALL be saved in the run's files. No later step SHALL run before it.

#### Scenario: Proceed
- **WHEN** the work item can be done in one run
- **THEN** the verdict is proceed and the change described below is written

#### Scenario: Stop
- **WHEN** the work item cannot be done in one run
- **THEN** the verdict is stop and its reason is saved

### Requirement: Work outside the scope stops the run
Triage SHALL stop when the work needs a new feature or a change to intended behavior, a product or design decision, a spec change, a large migration or rewrite, production data, infrastructure or secrets, or has no way to be verified. A bug or security fix that restores intended behavior is in scope.

#### Scenario: A new feature
- **WHEN** the work item asks for a feature the product does not have
- **THEN** triage stops and says the work needs a defined change

#### Scenario: A bug fix with a clear intended behavior
- **WHEN** the work item reports a failure and says what correct behavior is
- **THEN** triage does not stop for scope

#### Scenario: Nothing can verify the outcome
- **WHEN** the repository has no test, build or command that can show whether the outcome was reached, and the work item gives no way to observe it
- **THEN** triage stops and says the outcome cannot be verified

### Requirement: Unclear or missing information stops the run
Triage SHALL stop when what is intended is unclear, or when the work item lacks something the agent cannot fill in from the repository. The reason SHALL say in one or two sentences which case applies and, for missing information, what to add to the work item.

#### Scenario: A bug report with no expected behavior
- **WHEN** the work item says something fails but not what should happen, and the repository does not settle it
- **THEN** triage stops and asks for the expected behavior

#### Scenario: Information found in the repository
- **WHEN** a detail the work item omits is stated in the repository
- **THEN** triage uses it and does not stop

### Requirement: Triage does not narrow the work item
Triage SHALL proceed only when the change's outcome covers everything the work item asks for. When only part can be done in one run, triage SHALL stop, say which part can be done, and ask the person to narrow the work item or file a new one for that part.

#### Scenario: Only part is in scope
- **WHEN** an issue asks for a bug fix and also for a new feature
- **THEN** triage stops and asks for the issue to be narrowed or a new issue filed for the fix

#### Scenario: A narrowed issue
- **WHEN** the person narrows the issue to the part triage named and launches again
- **THEN** triage judges the narrowed issue afresh

### Requirement: A stop ends the run and leaves nothing
When triage stops, the run SHALL end as needs attention, not failed, with the reason in the run's result. It SHALL leave no change folder and no commit. A new run on the same work item SHALL start fresh.

#### Scenario: The run after a stop
- **WHEN** triage stops
- **THEN** the run ends as needs attention with the reason, no commit was made, and no later step ran

#### Scenario: A relaunch
- **WHEN** the person edits the issue and starts a new run on it
- **THEN** the new run reads the issue again and runs triage again, and the earlier stop has no effect

### Requirement: Proceed writes an OpenSpec change without specs
On proceed, triage SHALL write a change under `openspec/changes/`, creating that folder when it is missing, named for the work and unused by any open or archived change. It SHALL hold `.openspec.yaml` declaring `skip_specs: true`, `proposal.md`, `design.md` and `test-plan.md`, and no spec file and no `tasks.md`. It SHALL NOT create or edit specs.

#### Scenario: A repository with no openspec folder
- **WHEN** triage proceeds in a repository that has no `openspec/` folder
- **THEN** it creates `openspec/changes/<name>/` with the four files and creates nothing else under `openspec/`

#### Scenario: A name already in use
- **WHEN** the name triage would choose belongs to an open or archived change
- **THEN** triage chooses a different name

### Requirement: The proposal states a verifiable outcome
`proposal.md` SHALL state the outcome the work must reach and how to tell success from nothing having changed. The proposal SHALL NOT assume that specs describe the behavior the work touches.

#### Scenario: A bug fix
- **WHEN** the work is a bug fix
- **THEN** the proposal states the failure to be removed and the observation that shows it removed

#### Scenario: A refactor
- **WHEN** the work is a refactor
- **THEN** the proposal states the behavior that must stay unchanged and how it is observed

### Requirement: A plan in the work item is used
When the work item already holds a plan, triage SHALL use it as the implementation plan in `design.md` and add only the details that are missing. It SHALL depart from the plan only where the repository makes it impossible to follow, and SHALL record each departure and its reason in `design.md`. A departure that would change the outcome SHALL stop the run instead.

#### Scenario: A detailed plan
- **WHEN** the work item lists the steps to take
- **THEN** `design.md` follows those steps and adds only what they lack

#### Scenario: A step the code does not allow
- **WHEN** one step of the plan cannot be followed in this repository
- **THEN** `design.md` names the step, the departure and the reason

#### Scenario: A departure that changes the outcome
- **WHEN** no way around a step keeps the outcome the work item asks for
- **THEN** triage stops

### Requirement: The test plan sets the testing limits
`test-plan.md` SHALL state how the outcome is checked, what acceptance testing may run, which credentials and services it may use, and what it must clean up. It SHALL use the limits the work item gives. When the work item gives none, the limits SHALL be local testing only, nothing paid, and no change to outside systems. When the work item allows changes to outside systems, the test plan SHALL mark each live test and set its allowed runs and acceptance's live runs, as the define plugin's test plan does. When the work item allows them but gives no number, each live test SHALL be allowed two runs in the automated steps, and acceptance SHALL be allowed as many live runs as there are live tests.

#### Scenario: No limits in the work item
- **WHEN** the work item says nothing about testing limits
- **THEN** the test plan allows local testing only, with nothing paid and no change to outside systems, and has no live tests

#### Scenario: Limits in the work item
- **WHEN** the work item names a sandbox the tester may use
- **THEN** the test plan allows it

#### Scenario: Outside changes allowed with no number
- **WHEN** the work item allows a test that creates records in a shared system and gives no number of runs
- **THEN** the test plan marks that test live, with two runs in the automated steps, and allows acceptance one live run

#### Scenario: Outside changes with a number
- **WHEN** the work item allows at most three records created in a shared system
- **THEN** the test plan's live runs, counted by what one run creates, add up to no more than three records

### Requirement: Triage changes only its change folder
Triage SHALL change no code, make no commit, create no `tasks.md`, and change no file outside its change folder. A stop SHALL leave no change folder and no changed file. After it proceeds, the run SHALL check that, validate the change with the OpenSpec validator, and commit the change folder alone before the checklist is written. A failure of that check SHALL fail the run with no repair. A problem the validator reports SHALL go through the same repairs as any definition.

#### Scenario: A file outside the folder
- **WHEN** triage left a changed file outside its change folder
- **THEN** the run fails with no repair and the folder is not committed

#### Scenario: A name in use
- **WHEN** the change name is used by an open or an archived change
- **THEN** the run fails with no repair

#### Scenario: A valid change
- **WHEN** the change passes validation and nothing else changed
- **THEN** the change folder is committed as one commit and the checklist step follows

#### Scenario: A validation problem
- **WHEN** the validator reports a problem
- **THEN** the definition repairs run before the commit

### Requirement: The test plan compares with the run's base branch
When a check in the test plan compares the work with a branch, triage SHALL name the run's base branch, even when the repository's general instructions name another. When the work item asks for a comparison with another branch, triage SHALL keep that branch.

#### Scenario: Repository's instructions assume the default branch
- **WHEN** a maintenance run's base branch is `integration`, and the repository's instructions say to check the changelog against `main`
- **THEN** the test plan checks the changelog against `integration`

#### Scenario: Work item names another branch
- **WHEN** the work item asks that the output match the one on `release`
- **THEN** the test plan compares the output with `release`
