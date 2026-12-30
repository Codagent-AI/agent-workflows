# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A completing call does not switch the mode`
- TO: `### Requirement: A completing call switches the mode only at the proposal step`

## MODIFIED Requirements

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

## ADDED Requirements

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
- **THEN** one message shows both updates and asks whether to make them and go on step by step, make them and switch to quick mode, or change something first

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
When the person asks to change something first, the agent SHALL make the changes they agree on, show what changed and ask how to continue again. When the changes replace the approach the reviewers read, it SHALL run the proposal crosscheck on the new proposal before it asks. It SHALL apply a review update only when the person has approved it.

#### Scenario: Smaller edit
- **WHEN** the person picks C and drops one item
- **THEN** the agent drops it, shows the change and makes the offer again, without another crosscheck

#### Scenario: Approach replaced
- **WHEN** the person picks C and replaces the approach
- **THEN** the agent rewrites the proposal, runs the crosscheck on it, and makes the offer again with its result

#### Scenario: Review updates not approved
- **WHEN** the person picks C, asks for a change of their own, and says nothing about the review's updates
- **THEN** the updates are still open in the next offer, and are not in the proposal yet
