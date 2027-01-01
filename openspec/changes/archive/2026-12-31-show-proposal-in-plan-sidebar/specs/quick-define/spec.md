# Spec Delta

## MODIFIED Requirements

### Requirement: The confirmation shows what the person is agreeing to
When it asks for the confirmation, the agent SHALL show a short version of the reviewed proposal, in the plan sidebar in Claude Code and in the conversation elsewhere, with its outcome, what changes, the approach, what is out of scope, and the assumptions and defaults the agent chose. It SHALL also name the findings it declined, any reviewer that failed, any doubt about whether the change is worth making, and whether the change will have no specs, and SHALL give the path of the proposal file.

#### Scenario: Declined finding
- **WHEN** the agent declined a finding of the proposal crosscheck
- **THEN** the person sees the finding and the reason before they confirm

#### Scenario: Doubt about the change
- **WHEN** the agent doubts that the change is worth its cost
- **THEN** the person sees the doubt before they confirm

#### Scenario: In Claude Code
- **WHEN** the agent asks for the confirmation in Claude Code
- **THEN** the plan sidebar holds the short version, with the declined findings, failed reviewers and doubts

#### Scenario: In Codex
- **WHEN** the agent asks for the confirmation in Codex
- **THEN** the conversation holds the short version

### Requirement: The confirmation offers lettered options
The agent SHALL ask for the confirmation with lettered options in its message in the conversation, also when the plan sidebar shows the proposal. The first SHALL be to approve and leave the rest to the agent, marked as recommended. The next SHALL be to approve and work through the rest together, and the last to change something first. When the change will have no specs, the agent SHALL leave out working through the rest together.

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
