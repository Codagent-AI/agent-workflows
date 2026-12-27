# quick-define Specification

## Purpose
Defines how a define runs in quick mode, where the agent makes the decisions and the person is asked only for what the agent cannot settle, from the request to a launched implementation.

## Requirements

### Requirement: Quick mode asks only what it needs up front
In quick mode, the agent SHALL look for the answer in the conversation and the repository first, and SHALL ask the person, during the proposal step, only what it still needs. It SHALL ask nothing when it has enough context.

#### Scenario: Enough context
- **WHEN** the request and the repository settle what the change must do
- **THEN** the agent writes the proposal without asking anything

#### Scenario: Something is missing
- **WHEN** the outcome the person wants is unclear from the request and the repository
- **THEN** the agent asks about it before it writes the proposal

### Requirement: The agent decides the rest
After the questions up front, the agent SHALL write every change document and make every decision without asking for approval, except in the cases where quick mode stops to ask. Token cost, a change larger than expected, design trade-offs, reviewers who disagree, and the agent's own uncertainty SHALL NOT be reasons to ask.

#### Scenario: Design trade-off
- **WHEN** two designs would both work and neither is a material architecture change
- **THEN** the agent picks one, records why in `design.md`, and goes on

#### Scenario: Doubt about the change
- **WHEN** the agent doubts that the change is worth its cost, and none of the five cases applies
- **THEN** it goes on, and says so in the summary

### Requirement: Quick mode stops to ask in five cases
The agent SHALL stop and ask when the request and the conversation have not settled the point and the change cannot do what was asked, would permanently destroy existing data, would remove or break a feature the person did not mention with no reasonable way to keep it, needs something only the person can provide, or needs a material architecture change. After the answer, the define SHALL carry on in quick mode.

#### Scenario: Contradictory request
- **WHEN** the request contradicts itself, so the agent would have to build something different
- **THEN** the agent says so and asks what the person wants

#### Scenario: Data loss
- **WHEN** the only way to make the change deletes saved data that cannot be recovered
- **THEN** the agent asks before it goes on

#### Scenario: Unmentioned feature
- **WHEN** the change would remove an existing feature the person did not mention, and nothing reasonable would keep it
- **THEN** the agent asks before it goes on

#### Scenario: Paid account
- **WHEN** the change needs a new paid account
- **THEN** the agent asks the person for it

#### Scenario: Already settled
- **WHEN** the person's request itself asks to remove a feature
- **THEN** the agent does not ask about removing it

#### Scenario: After the answer
- **WHEN** the person answers
- **THEN** the later steps ask for no approvals

### Requirement: Material architecture changes are defined
A change SHALL count as a material architecture change when it adds something new to run or install, moves a responsibility or data ownership between parts that ship separately, replaces or duplicates a shared mechanism that unrelated features rely on, breaks a public interface or saved data format for existing users, or weakens a security check or widens permissions. Moving code within one package, new files, and optional additions SHALL NOT count by themselves.

#### Scenario: New service
- **WHEN** the design needs a new background process or database
- **THEN** the agent stops to ask

#### Scenario: Code moved within a package
- **WHEN** the design moves a helper from one file to another in the same package
- **THEN** the agent does not ask

#### Scenario: Wider permissions
- **WHEN** the design needs broader file or network access than today
- **THEN** the agent stops to ask

### Requirement: Both crosschecks run in quick mode
Quick mode SHALL run the proposal crosscheck and the approach crosscheck. The agent SHALL check each finding, apply those it agrees with, and write each one it declined, with its reason, in `design.md`.

#### Scenario: Declined finding
- **WHEN** the agent checks a finding and disagrees with it
- **THEN** `design.md` holds the finding and why it was declined

### Requirement: A crosscheck with no successful reviewer stops the define
In quick mode, the agent SHALL go on when at least one reviewer succeeds. When none does, it SHALL run the crosscheck once more, and if none succeeds again, SHALL stop and tell the person why.

#### Scenario: One reviewer fails
- **WHEN** one of two reviewers fails
- **THEN** the agent goes on, and the summary names the one that failed

#### Scenario: Every reviewer fails twice
- **WHEN** no reviewer succeeds in the first crosscheck or in the second
- **THEN** the agent stops, reports the failures, and leaves the define in progress

### Requirement: A change with no behavior to specify has no specs
When a quick define's change has no behavior to specify, the agent SHALL mark it as having no specs and SHALL write its proposal, design and test plan. It SHALL NOT invent a requirement.

#### Scenario: Refactor
- **WHEN** the request is a refactor that leaves behavior the same
- **THEN** the change is defined with no spec, both crosschecks run, and its implementation is launched like any other quick define's

### Requirement: Quick mode plans no live runs
In quick mode, the test plan SHALL rely on local automated tests, and SHALL allow no live runs and no agent sessions, for the automated steps or for acceptance, unless the person asked for one. For one they asked for, it SHALL allow as few runs as the test needs.

#### Scenario: Behavior that only a live run could show
- **WHEN** nothing local can show that part of the change works, and the person asked for no live test
- **THEN** the test plan allows no live run and says what is left untested, and so does the summary

#### Scenario: Change adds instructions for an agent
- **WHEN** a quick define's change adds a skill, and the person did not ask for an agent to try it
- **THEN** the test plan allows no agent session, and the plan and the summary say that no agent has tried the skill

### Requirement: Quick mode finishes one way
Quick mode SHALL commit the change documents on a new branch named after the change, return the person's checkout to where it was, and launch the implementation on that branch with the default branch as the pull request's target. It SHALL NOT ask how to proceed, and SHALL NOT follow a saved preference for how a define finishes.

#### Scenario: From the default branch
- **WHEN** a quick define of `add-dark-mode` finishes on the default branch
- **THEN** the documents are committed on the branch `add-dark-mode`, the checkout is back on the default branch, and the implementation runs on `add-dark-mode`

#### Scenario: From a feature branch
- **WHEN** a quick define finishes on a feature branch with commits that are not on the default branch
- **THEN** the pull request targets the default branch, and the summary says that it carries those commits

#### Scenario: Saved preference
- **WHEN** the person's saved instructions say to implement on the current branch
- **THEN** quick mode still uses a new branch

### Requirement: A failed launch leaves the documents committed
When the implementation cannot be launched, quick mode SHALL leave the documents committed locally, on the new branch or, in a repository with no commits, on the current one. The agent SHALL name the branch and the reason, and SHALL NOT push or open a pull request.

#### Scenario: Launch skill missing
- **WHEN** the `implement-on-archon` skill is not installed
- **THEN** the documents are committed on the new branch, nothing is pushed, and the person is told the branch and the reason

#### Scenario: Default branch missing on origin
- **WHEN** `origin` does not have the default branch the local clone records
- **THEN** the agent reports it as the reason and does not ask for another target

### Requirement: Quick mode ends with a summary
When it finishes, the agent SHALL give the person a short summary of what it decided, the findings it declined, any reviewer that failed, what is left untested, any live runs the plan allows, any doubt about whether the change is worth making, and anything the person may want to reverse.

#### Scenario: Summary
- **WHEN** the implementation has been launched
- **THEN** the person gets the summary with the launch report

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
