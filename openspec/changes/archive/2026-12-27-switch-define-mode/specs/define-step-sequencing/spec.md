# Spec Delta

## MODIFIED Requirements

### Requirement: A define keeps its mode
The system SHALL keep the mode a define started in, whatever mode a later call asks for, except that an interactive define resumed with the mode set to quick SHALL switch to quick mode. The system SHALL say which mode the define is in when it starts or resumes.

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

## ADDED Requirements

### Requirement: A switch to quick mode is saved
When an interactive define switches to quick mode, the system SHALL save the new mode and the step at which it switched in the define's state file. It SHALL NOT advance the define or change its completed steps. A refused resume SHALL leave the define interactive.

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
The system SHALL state, in the step returned by the switch and in every step returned after it, the step at which the define switched, and that the person's decisions from before the switch stand. It SHALL state neither for a define that never switched.

#### Scenario: New session after a switch
- **WHEN** a define that switched at the design step is resumed at the test-plan step in a new session
- **THEN** the text says that the define switched to quick mode during the design step and that the person's earlier decisions stand

#### Scenario: Define started in quick mode
- **WHEN** a step is returned for a define that started in quick mode
- **THEN** the text does not mention a switch

#### Scenario: Quick define resumed as quick
- **WHEN** a define that switched at the design step is resumed at a later step with the mode set to quick
- **THEN** the design step is still recorded as where it switched

### Requirement: A completing call does not switch the mode
The system SHALL refuse a call that completes a step of an interactive define with the mode set to quick. It SHALL say how to switch, and SHALL leave the define as it was.

#### Scenario: Switch asked for while completing a step
- **WHEN** the agent calls `next_step` without `start` and with the mode set to quick for an interactive define
- **THEN** the call is refused and says to resume the define with the mode set to quick, the define is still interactive, and its current step is unchanged

#### Scenario: Quick define completed with its own mode
- **WHEN** the agent completes a step of a quick define with the mode set to quick
- **THEN** the call works as it does with no mode set
