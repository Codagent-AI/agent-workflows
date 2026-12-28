# Spec Delta

## ADDED Requirements

### Requirement: A tested agent starts clean
When a check runs a separate agent, that agent SHALL start without the tester's conversation, findings or expectations. An agent that started with any of them SHALL NOT count as separate, and its check SHALL be inconclusive.

#### Scenario: Agent starts with the tester's conversation
- **WHEN** the tester starts an agent with a copy of its own conversation, which says what is being checked, and the agent does everything right
- **THEN** the check is inconclusive

#### Scenario: Agent starts with only the request
- **WHEN** the agent starts in a new session that holds the request and what any session in that project loads
- **THEN** it counts as a separate agent

### Requirement: An agent check is judged from the session's record
The tester SHALL keep a record of what the tested agent did, with its messages, its commands and their output, and SHALL decide the check from that record. The agent's own summary SHALL NOT decide it. Each session's record, a discarded one included, SHALL stay with the run's evidence, and the exploration log SHALL name it. No later session's record SHALL replace it. A tested agent that saved no evidence of its own SHALL be a finding only when the instructions being checked tell it to save some.

#### Scenario: Check is about what happened along the way
- **WHEN** the check is whether the agent hits a failure, repairs it and checks again
- **THEN** the tester finds the failed check, the repair and the passing check in the record before it reports that the check passed

#### Scenario: Only a summary was kept
- **WHEN** the agent's closing message says it repaired the failure, and the tester has no record of the session
- **THEN** the message does not decide the check

#### Scenario: Later round makes the check again
- **WHEN** round 1 left a check inconclusive, and round 2 makes it again
- **THEN** both rounds' records are kept, and each round's log names its own

#### Scenario: Tester plays the person
- **WHEN** the tester answers the tested agent over several turns
- **THEN** the record holds every turn

#### Scenario: Agent saved no evidence
- **WHEN** the record shows that the agent did what the skill says, the agent saved no log of its own, and the skill does not ask for one
- **THEN** the check passes, and the missing log is not a finding

#### Scenario: Skill asks for saved output
- **WHEN** the skill tells the agent to save the output of its check, and the record shows that it did not
- **THEN** that is a finding

#### Scenario: Record holds private data
- **WHEN** the record of a session exposes a credential
- **THEN** the tester discards the record and does not count the check on it

### Requirement: The request names the instructions unless finding them is the check
When a check is whether an agent can follow a skill or other instructions that a user asks for by name, the request SHALL name them. When the check is whether an agent finds or chooses the instructions, or when they are meant to apply without being asked for, the request SHALL NOT name them.

#### Scenario: Agent follows a named skill
- **WHEN** the plan asks for an agent that follows the change's new skill
- **THEN** the request names the skill, and adds nothing about what the tester expects to see

#### Scenario: Agent has to choose the skill
- **WHEN** the check is whether a plain request makes an agent pick the skill
- **THEN** the request does not name the skill

#### Scenario: Instructions apply on their own
- **WHEN** the check is whether an agent keeps to a rule in the project's instruction file
- **THEN** the request gives an ordinary task and does not mention the file or the rule

### Requirement: A planted fault is confirmed first
When a check needs a fault for the tested agent to deal with, the tester SHALL confirm that the fault shows before it starts the session.

#### Scenario: Fault does not show
- **WHEN** the tester breaks a file for the agent to repair, and the project's check still passes
- **THEN** the tester changes the fault until the check fails, and only then starts the session

### Requirement: A badly run agent check is repeated once
When the way a check was run made it inconclusive, the step that ran it SHALL first judge the session's record if one can still be found. If that does not settle the check, the step SHALL correct the method and run the check once more before it ends, when the plan's limits allow it. It SHALL NOT run it a third time. A check that showed the product misbehaving SHALL NOT be repeated to get another result.

#### Scenario: Record settles it
- **WHEN** the tester has only the agent's summary, and then finds the session's full record
- **THEN** it decides the check from the record and starts no second session

#### Scenario: Method corrected
- **WHEN** the first request left out the skill that the plan wanted followed
- **THEN** the tester runs the check again in the same round with the skill named, and the exploration log covers both sessions

#### Scenario: Plan allows no second session
- **WHEN** the plan allows one agent session, and that session was inconclusive
- **THEN** the tester starts no other session, and the check stays open

#### Scenario: Product misbehaved
- **WHEN** a session that was run well shows the agent skipping a step the skill requires
- **THEN** the tester records a finding and does not run the session again in that round

### Requirement: A check the tester could not run well does not hold the round back
In an ordinary acceptance round, an agent check that is still inconclusive only because of how it was run, after its repeat or when the plan allows none, SHALL stay open with its reason, and SHALL NOT by itself keep the round from being ready. A setup problem that the run can fix SHALL still do so. In a retest that the person asked for, an inconclusive check SHALL leave the retest not ready.

#### Scenario: Repeat was inconclusive too
- **WHEN** both sessions for a planned check were inconclusive because of how the tester ran them, and nothing else is wrong
- **THEN** the round is ready, its handoff names the check as not made with the reason, and no fix runs for it

#### Scenario: Another finding starts a round
- **WHEN** a check is still open for that reason, and the round also found a defect in the product
- **THEN** the round is not ready because of the defect, and the next round makes the open check again

#### Scenario: Setup can be fixed
- **WHEN** the tested agent cannot start because the change's own install script fails
- **THEN** the tester records the problem, and the round is not ready

#### Scenario: Person asked for the retest
- **WHEN** the person chose Retest for a journey, and its agent check is still inconclusive after the repeat
- **THEN** the retest is not ready, and the reason says why

## MODIFIED Requirements

### Requirement: Acceptance runs no automated suites
The tester SHALL NOT run automated suites, linters or the project's validator. The implement step and CI run them. A test plan SHALL NOT assign them to acceptance, whether the define plugin or triage writes it. Running one check in a throwaway copy, only to confirm that a planted fault shows, is setup and MAY be done.

#### Scenario: Plan wants the suite run on the final code
- **WHEN** the person wants the automated suite to run again on the final code while the test plan is written
- **THEN** the plan says the implement step or CI runs it, and the acceptance envelope does not list it

#### Scenario: Older plan assigns a suite to acceptance
- **WHEN** a test plan tells acceptance to rerun an automated suite
- **THEN** the tester does not run it, and its exploration log says so

#### Scenario: Linter confirms a planted fault
- **WHEN** a tested agent has to repair a file that the project's linter rejects, and the tester has broken that file in a throwaway copy
- **THEN** the tester may run the linter on that file there before the session, and the result says nothing about whether the change is correct

### Requirement: An inconclusive agent check counts as not made
When what is being checked was not available to the tested agent, or something the tester added, removed or changed could have decided the result, the check SHALL be inconclusive and SHALL count as not made, whatever the agent answered.

#### Scenario: Skills were hidden
- **WHEN** the setting that stops the tested agent from editing files also hides its skills, and the agent names the right skill anyway
- **THEN** the check is inconclusive, and the tester makes it again with the skills visible, or reports it as not made when the plan allows no other session

#### Scenario: Agent was told the answer
- **WHEN** the tester's added instructions state the condition the agent was supposed to notice
- **THEN** the check is inconclusive

#### Scenario: Harmless difference
- **WHEN** the tested agent ran in a throwaway copy with a temporary home folder, and neither could affect which skill it picks
- **THEN** the check counts, and the result names the difference

### Requirement: The handoff accounts for every required check
The handoff of each acceptance round SHALL say, for every required check, which round made it, or that it is still open and why. An earlier round SHALL be named only when nothing since then affects its result. A reason SHALL be one the tester could not change, such as a used-up allowance or a missing credential, or that a check was inconclusive after its repeat or with no repeat allowed, with its evidence.

#### Scenario: Check never made
- **WHEN** the rounds end, and no round made the live trial the plan asked for because its live runs were used up
- **THEN** the last handoff names that check as not made and gives the reason

#### Scenario: Check made in an earlier round
- **WHEN** round 1 made a required check and round 2 only retested a fix
- **THEN** round 2's handoff names the check and says round 1 made it

#### Scenario: Check still inconclusive
- **WHEN** a check that runs an agent was inconclusive, and so was its repeat
- **THEN** the handoff names the check as not made, and says what was wrong with each session
