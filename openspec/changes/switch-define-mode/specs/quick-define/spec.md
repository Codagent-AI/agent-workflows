# Spec Delta

## ADDED Requirements

### Requirement: The person can hand over a define in progress
When the person asks the agent to take over the rest of an interactive define, at any step, the agent SHALL switch it to quick mode and carry on from where the step was left. The agent SHALL NOT switch a define the person did not ask it to take over. Approval of a step's content SHALL NOT count as asking.

#### Scenario: Take over after the specs
- **WHEN** the person approves the specs of an interactive define and tells the agent to take over the rest
- **THEN** the agent writes the approved specs, and completes the design, the test plan, the approach review and the launch without asking for approval

#### Scenario: Question still open
- **WHEN** the person hands over while the agent is waiting for their answer to a design question
- **THEN** the agent decides the question itself, unless it is one of the cases where quick mode stops to ask

#### Scenario: Ordinary approval
- **WHEN** the person answers "looks good, go ahead" to a proposed design
- **THEN** the define stays interactive

### Requirement: Decisions from before a switch stand
After a switch to quick mode, the agent SHALL keep what the person approved or decided before it, unless that makes the change impossible, in which case it SHALL stop and ask. The agent SHALL decline a review finding that would reverse such a decision, SHALL record it in `design.md` with its reason, and SHALL name it in the summary. When the agent cannot tell who made a decision in the step where the define switched, it SHALL treat it as the person's.

#### Scenario: Finding against an approved requirement
- **WHEN** the approach crosscheck suggests removing a requirement the person approved before the switch
- **THEN** the requirement stays, and `design.md` and the summary name the finding and why it was declined

#### Scenario: Finding that keeps the decision
- **WHEN** a finding points out a missing error case in an approved spec, and adding it reverses nothing the person decided
- **THEN** the agent may add it

#### Scenario: Decision that cannot work
- **WHEN** a decision the person approved makes the change impossible
- **THEN** the agent stops to ask, and does not decline the finding that showed it

#### Scenario: Unclear who decided
- **WHEN** a define switched partway through the specs step, a later session resumes it, and a finding would reverse a requirement written in that step
- **THEN** the agent treats the requirement as the person's, and declines the finding unless the conversation shows that the agent wrote it alone

#### Scenario: Approved live test
- **WHEN** the person approved a test plan with a live test before the switch
- **THEN** the live test and its allowed runs stay in the plan, and the summary names them

### Requirement: A switch does not repeat a finished crosscheck
After a switch during a step with a crosscheck, the agent SHALL use the findings of a crosscheck that already finished for that step with at least one successful reviewer, instead of running another. It SHALL run one when none has run, when no reviewer succeeded, or when the findings are no longer available to it.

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
