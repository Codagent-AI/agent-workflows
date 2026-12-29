# Spec Delta

## ADDED Requirements

### Requirement: Quick mode asks the person to confirm the reviewed proposal
In every quick define that goes through the proposal step, the agent SHALL ask the person to confirm the proposal after the proposal crosscheck has finished and the findings the agent agrees with are applied. It SHALL ask however small or clear the change is, and SHALL NOT complete the proposal step before the person confirms.

#### Scenario: Small and clear change
- **WHEN** the request is a one-line change of a default, and the agent needed to ask nothing before writing the proposal
- **THEN** the agent still shows the reviewed proposal and waits for the person to confirm it

#### Scenario: Confirmed
- **WHEN** the person confirms the proposal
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

### Requirement: The confirmation shows what the person is agreeing to
When it asks for the confirmation, the agent SHALL show in the conversation a short version of the reviewed proposal, with its outcome, what changes, the approach, what is out of scope, and the assumptions and defaults the agent chose. It SHALL also name the findings it declined, any reviewer that failed, any doubt about whether the change is worth making, and whether the change will have no specs, and SHALL give the path of the proposal file.

#### Scenario: Declined finding
- **WHEN** the agent declined a finding of the proposal crosscheck
- **THEN** the person sees the finding and the reason before they confirm

#### Scenario: Doubt about the change
- **WHEN** the agent doubts that the change is worth its cost
- **THEN** the person sees the doubt before they confirm

### Requirement: Requested changes to the proposal are confirmed too
When the person asks for changes to the proposal, the agent SHALL make them, show what changed, and ask for the confirmation again. It SHALL NOT run the proposal crosscheck again, unless the person asks for that or their changes replace the approach the reviewers read.

#### Scenario: Smaller scope
- **WHEN** the person asks to drop one item from the proposal
- **THEN** the agent drops it, shows the change and asks again, without another crosscheck

#### Scenario: Different approach
- **WHEN** the person rejects the proposal's approach and names another one
- **THEN** the agent rewrites the proposal, runs the crosscheck on it, and asks for the confirmation of the reviewed version

### Requirement: The confirmed proposal stands
After the confirmation, the agent SHALL keep what the person confirmed for the rest of the define, in later sessions too. It SHALL decline a finding that would reverse it, SHALL record the finding in `design.md` with its reason, and SHALL name it in the summary. When what the person confirmed makes the change impossible, the agent SHALL stop and ask.

#### Scenario: Finding against the confirmed scope
- **WHEN** the approach crosscheck suggests dropping something the confirmed proposal includes
- **THEN** it stays, and `design.md` and the summary name the finding and why it was declined

#### Scenario: Finding within the confirmed scope
- **WHEN** a finding points out a missing error case, and handling it reverses nothing the person confirmed
- **THEN** the agent may apply it without asking

#### Scenario: Confirmed approach cannot work
- **WHEN** the design step shows that the confirmed approach cannot do what was asked
- **THEN** the agent stops to ask

### Requirement: A handover asks only for a confirmation the person has not given
When an interactive define is handed over to quick mode during the proposal step, the agent SHALL ask for the confirmation, unless the person already approved the proposal as it stands after its review. When it is handed over at a later step, the agent SHALL NOT ask for it.

#### Scenario: Handed over before the review
- **WHEN** the person approves the draft, hands over, and the review then leads the agent to change the proposal
- **THEN** the agent asks the person to confirm the changed proposal

#### Scenario: Review changes nothing
- **WHEN** the person approves the draft, hands over, and the agent changes nothing in it after the review
- **THEN** the agent goes on without asking for the confirmation

#### Scenario: Handed over at the design step
- **WHEN** the person hands over an interactive define at the design step
- **THEN** the agent does not ask them to confirm the proposal

## MODIFIED Requirements

### Requirement: Quick mode asks only what it needs up front
Before it writes the proposal in quick mode, the agent SHALL look for the answer in the conversation and the repository first, and SHALL ask the person only what it still needs. It SHALL ask nothing at that point when it has enough context.

#### Scenario: Enough context
- **WHEN** the request and the repository settle what the change must do
- **THEN** the agent writes the proposal without asking anything

#### Scenario: Something is missing
- **WHEN** the outcome the person wants is unclear from the request and the repository
- **THEN** the agent asks about it before it writes the proposal

### Requirement: The agent decides the rest
Apart from the questions up front and the confirmation of the reviewed proposal, the agent SHALL write every change document and make every decision without asking for approval, except in the cases where quick mode stops to ask. Token cost, a change larger than expected, design trade-offs, reviewers who disagree, and the agent's own uncertainty SHALL NOT be reasons to ask.

#### Scenario: Design trade-off
- **WHEN** two designs would both work and neither is a material architecture change
- **THEN** the agent picks one, records why in `design.md`, and goes on

#### Scenario: Doubt about the change
- **WHEN** the agent doubts that the change is worth its cost, and none of the five cases applies
- **THEN** it does not stop for the doubt alone, and says so when it asks for the confirmation of the proposal, or in the summary when the doubt comes up later
