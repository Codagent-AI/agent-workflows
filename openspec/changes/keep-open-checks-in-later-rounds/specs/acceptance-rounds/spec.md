## ADDED Requirements

### Requirement: The tester is told what the round covers
The workflow SHALL tell the tester at the start of its session whether the round is an ordinary acceptance round or a retest the person asked for, and what that round covers. The tester SHALL NOT have to infer it from other inputs or files, and SHALL say in its exploration log which kind of round it was. In an ordinary round, the tester's instructions SHALL NOT describe what a retest leaves out.

#### Scenario: Later round after a fix
- **WHEN** a second acceptance round starts and the fix step left a retest note
- **THEN** the tester is told that this is an ordinary acceptance round, and its log says so

#### Scenario: Person asks for a retest
- **WHEN** the person chooses Retest on the review page for two journeys
- **THEN** the tester is told that this is a retest the person asked for, and is given those two journeys

### Requirement: A retest note only adds to a round
In an ordinary acceptance round, the tester SHALL treat the fix step's retest note as work to do in addition to the open required checks, the earlier findings and the new changes. The note SHALL NOT limit what the round covers.

#### Scenario: Note names one behavior while another check is open
- **WHEN** round 1 left a required check open, and the fix wrote a retest note that names a different behavior
- **THEN** round 2 retests the named behavior and also makes the open check

#### Scenario: Note names part of a required check
- **WHEN** round 1 made part of a required check, and the retest note names another part of it
- **THEN** round 2 also makes the parts that no round has made

### Requirement: An unexplained open check keeps an ordinary round from being ready
In an ordinary acceptance round, the tester SHALL NOT report ready, before the CI wait or in the handoff, while a required check is open without an accepted reason. An accepted reason is a constraint outside the run's control, or an agent check that is still inconclusive after its repeat or with no repeat allowed. That the round retested only a fix, or that its exploration budget ran out, SHALL NOT be an accepted reason.

#### Scenario: Tester could still make the check
- **WHEN** the tester is about to report ready, and a required check it can make is still open
- **THEN** it makes the check before it ends its step

#### Scenario: Check left open without an accepted reason
- **WHEN** the tester ends its step with a required check still open, and the only reason is that the round was about the fix
- **THEN** the round is not ready, and the reason names the check
- **AND** when rounds remain, the fix step learns of the open check, so the next round can make it

#### Scenario: Check blocked from outside
- **WHEN** a required check is open because it needs a credential the run does not have, and nothing else is wrong
- **THEN** the round can be ready, and the handoff names the check with that reason

#### Scenario: Retest the person asked for
- **WHEN** a retest's journeys pass, and acceptance had left another required check open
- **THEN** the open check does not keep the retest from being ready

## MODIFIED Requirements

### Requirement: Acceptance runs no automated suites
The tester SHALL NOT run automated suites, linters or the project's validator to check the change. The implement step and CI run them. A test plan SHALL NOT assign them to acceptance, whether the define plugin or triage writes it. This SHALL NOT stop a check from using the product or following the instructions under test when those run a suite, linter or validator themselves, and SHALL NOT be a reason to leave a required check unmade.

#### Scenario: Plan wants the suite run on the final code
- **WHEN** the person wants the automated suite to run again on the final code while the test plan is written
- **THEN** the plan says the implement step or CI runs it, and the acceptance envelope does not list it

#### Scenario: Older plan assigns a suite to acceptance
- **WHEN** a test plan tells acceptance to rerun an automated suite
- **THEN** the tester does not run it, and its exploration log says so

#### Scenario: Tested agent runs a validator
- **WHEN** a required check has a separate agent follow a skill, and the skill tells the agent to run the project's validator
- **THEN** the tester makes the check and lets the agent run it

#### Scenario: Tester follows the instructions itself
- **WHEN** the plan allows no agent sessions, and the instructions the tester follows in their place include running the tests
- **THEN** the tester runs them as part of following the instructions

#### Scenario: Change delivers a command that runs checks
- **WHEN** a change adds a command for its users that runs linters on their files
- **THEN** the tester runs that command as a user would
