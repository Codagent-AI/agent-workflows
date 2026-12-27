# Spec Delta

## MODIFIED Requirements

### Requirement: Quick mode plans no live runs
In quick mode, the test plan SHALL rely on local automated tests, and SHALL allow no live runs and no agent sessions, for the automated steps or for acceptance, unless the person asked for one. For one they asked for, it SHALL allow as few runs as the test needs.

#### Scenario: Behavior that only a live run could show
- **WHEN** nothing local can show that part of the change works, and the person asked for no live test
- **THEN** the test plan allows no live run and says what is left untested, and so does the summary

#### Scenario: Change adds instructions for an agent
- **WHEN** a quick define's change adds a skill, and the person did not ask for an agent to try it
- **THEN** the test plan allows no agent session, and the plan and the summary say that no agent has tried the skill
