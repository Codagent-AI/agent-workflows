# Spec Delta

## ADDED Requirements

### Requirement: Evidence from running an agent matches ordinary use
A step that runs an agent to verify a checklist row or answer review feedback SHALL follow the rules acceptance follows for a check that runs an agent. An inconclusive check SHALL NOT verify the row, and the step SHALL NOT report it as passed. The row or the response SHALL name anything the step added, removed or changed for the tested agent. This SHALL NOT affect a row checked another way, such as by reading.

#### Scenario: Person asks for agent checks in review feedback
- **WHEN** the person asks on the review page for five checks of which skill an agent picks, and the feedback step makes them
- **THEN** each tested agent gets only the plain request and its usual tools in a throwaway copy, and the step stops each one from outside at its first choice

#### Scenario: Feedback step gave the answer away
- **WHEN** the feedback step added instructions that told the tested agents what to notice
- **THEN** the rows stay `not verified`, and the response says the checks were inconclusive and what was added

#### Scenario: Prompt rule checked by reading
- **WHEN** a row says it is checked by reading a prompt
- **THEN** reading it can verify the row, and no agent has to run
