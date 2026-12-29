# Spec Delta

## MODIFIED Requirements

### Requirement: A switch does not repeat a finished crosscheck
After a switch during a step with a crosscheck, the agent SHALL use the findings of a crosscheck that already finished for that step with at least one successful reviewer, instead of running another. It SHALL run one when none has run, when no reviewer succeeded, or when the findings are no longer available to it. At the proposal step, it SHALL also run one when the person asked for another review, when the approach the reviewers read was replaced, when the review of a revision is still pending, or when it cannot tell whether the findings were handled.

#### Scenario: Findings already reported
- **WHEN** the person reads the approach review's findings and tells the agent to handle them and take over
- **THEN** the agent checks and applies those findings without a second crosscheck, and finishes in quick mode

#### Scenario: One reviewer had failed
- **WHEN** one of two reviewers failed in the crosscheck before the switch
- **THEN** the agent uses the other's findings without a second crosscheck, and the summary names the one that failed

#### Scenario: Earlier crosscheck failed
- **WHEN** no reviewer succeeded in the proposal crosscheck before the switch
- **THEN** the agent runs the crosscheck again

#### Scenario: Findings lost with the session
- **WHEN** a new session takes over at approach review after an earlier session ran the crosscheck, and its findings are not in the conversation
- **THEN** the agent runs the crosscheck again

#### Scenario: Approach replaced after the review
- **WHEN** a proposal's crosscheck has finished, the person hands over, and then replaces the proposal's approach
- **THEN** the agent runs a crosscheck on the new proposal before it asks for the confirmation

#### Scenario: Smaller edit after the review
- **WHEN** a proposal's crosscheck has finished, the person hands over, and then asks to drop one item
- **THEN** the agent uses the findings it has and does not run another crosscheck

### Requirement: Quick mode asks the person to confirm the reviewed proposal
In every quick define that goes through the proposal step, the agent SHALL ask the person to confirm the proposal after the proposal crosscheck has finished and the findings the agent agrees with are applied. It SHALL ask however small or clear the change is, and SHALL NOT complete the proposal step before the person confirms.

#### Scenario: Small and clear change
- **WHEN** the request is a one-line change of a default, and the agent needed to ask nothing before writing the proposal
- **THEN** the agent still shows the reviewed proposal and waits for the person to confirm it

#### Scenario: Confirmed
- **WHEN** the person confirms the proposal and leaves the rest to the agent
- **THEN** the agent goes on to the next step, and asks for no approval in the later steps

#### Scenario: No behavior to specify
- **WHEN** a quick define's change is a refactor with no specs
- **THEN** the agent asks for the confirmation before it goes on to the design

#### Scenario: Question instead of an answer
- **WHEN** the person replies with a question about the proposal
- **THEN** the agent answers it and still waits for the confirmation

#### Scenario: Nobody answers
- **WHEN** the session ends before the person confirms
- **THEN** the define stays in progress at the proposal step, and a later session asks for the confirmation

## ADDED Requirements

### Requirement: The confirmation says what approving starts
When it asks for the confirmation, the agent SHALL say what it does once the person approves: write and review the remaining documents, commit them on a new branch, and launch the implementation on Archon, which opens a pull request. It SHALL say that it asks for no other approval before the pull request is ready for review, unless a problem needs the person.

#### Scenario: Ready to launch
- **WHEN** the agent asks for the confirmation of `add-dark-mode` and nothing prevents a launch
- **THEN** the person reads, before they answer, that approving leads to specs, a design, a test plan, their review, a new branch, an Archon run and a pull request, with no approval in between

#### Scenario: No specs
- **WHEN** the change will have no specs
- **THEN** the agent does not list specs among the documents it will write

### Requirement: The confirmation does not promise a launch that cannot happen
When the repository has no commit or no `origin`, or the `implement-on-archon` skill is not available in the session, the agent SHALL say in the confirmation that approving writes, reviews and commits the documents locally, that it starts no implementation, and why.

#### Scenario: Launch skill missing
- **WHEN** the `implement-on-archon` skill is not installed
- **THEN** the confirmation says that the documents are committed locally and that no implementation starts, and names the missing skill

#### Scenario: Repository with no origin
- **WHEN** the repository has no `origin`
- **THEN** the confirmation promises no Archon run and no pull request

### Requirement: The confirmation offers lettered options
The agent SHALL ask for the confirmation with lettered options in the message that shows the proposal. The first SHALL be to approve and leave the rest to the agent, marked as recommended. The next SHALL be to approve and work through the rest together, and the last to change something first. When the change will have no specs, the agent SHALL leave out working through the rest together.

#### Scenario: Change with specs
- **WHEN** the agent asks for the confirmation of a change that will have specs
- **THEN** the person sees A, leave the rest to the agent, marked as recommended, B, work through the rest together, and C, change something first

#### Scenario: Refactor with no specs
- **WHEN** the change will have no specs
- **THEN** the person sees A, leave the rest to the agent, marked as recommended, and B, change something first

#### Scenario: Asked for full mode with no specs
- **WHEN** the change will have no specs and the person asks to work through the rest together
- **THEN** the agent says that this needs at least one spec, and still waits for an answer

#### Scenario: Answer in words
- **WHEN** the person answers "yes, go ahead" without a letter
- **THEN** the agent takes it as the first option

### Requirement: The person can approve the proposal and work through the rest
When the person approves the proposal and chooses to work through the rest together, the agent SHALL switch the define to interactive mode and go on at the specs step. The approval of the proposal SHALL count, and the agent SHALL NOT ask for it again or repeat the proposal crosscheck. From there the define SHALL run as an interactive one.

#### Scenario: Worked through together
- **WHEN** the person picks B in the confirmation
- **THEN** the agent starts on the specs with the person, asks them to approve each later step, and asks at the end how to finish

#### Scenario: Declined findings kept
- **WHEN** the agent declined a finding of the proposal crosscheck and the person then picks B
- **THEN** `design.md` still holds the finding and why it was declined

#### Scenario: Later handed back
- **WHEN** the person picked B and, at the design step, tells the agent to take over the rest
- **THEN** the define switches to quick mode from the design step, as any interactive define does

### Requirement: A handover says what is left
When a define is handed over to quick mode and the agent does not ask for the confirmation of the proposal, the agent SHALL say once which documents it will still write and review, and that it then launches the implementation or, when that cannot happen, that it does not. It SHALL go on without waiting. It SHALL NOT repeat what it already told the person in the conversation.

#### Scenario: Handed over at the design step
- **WHEN** the person hands over an interactive define at the design step
- **THEN** the agent says that it will write the design and the test plan, have the change reviewed, commit it on a new branch and launch the implementation, and starts on the design without waiting

#### Scenario: Handed over from a new session
- **WHEN** the person starts a new session and asks the agent to take over the rest of a define that is at the test-plan step
- **THEN** the agent says what is left in the same way

#### Scenario: Already told
- **WHEN** the person picked the switch from an offer that said what it starts
- **THEN** the agent does not say it again
