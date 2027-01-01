# quick-define Specification

## Purpose
Defines how a define runs in quick mode, from the request to a launched implementation. The person confirms the reviewed proposal and answers questions the agent cannot settle.

## Requirements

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

### Requirement: The confirmation shows what the person is agreeing to
When it asks for the confirmation, the agent SHALL show a short version of the reviewed proposal, in the plan sidebar in Claude Code when the sidebar file can be written, or in the conversation otherwise, with its outcome, what changes, the approach, what is out of scope, and the assumptions and defaults the agent chose. It SHALL also name the findings it declined, any reviewer that failed, any doubt about whether the change is worth making, and whether the change will have no specs, and SHALL give the path of the proposal file.

#### Scenario: Declined finding
- **WHEN** the agent declined a finding of the proposal crosscheck
- **THEN** the person sees the finding and the reason before they confirm

#### Scenario: Doubt about the change
- **WHEN** the agent doubts that the change is worth its cost
- **THEN** the person sees the doubt before they confirm

#### Scenario: In Claude Code
- **WHEN** the agent asks for the confirmation using the Claude Code sidebar
- **THEN** the plan sidebar holds the short version, with the declined findings, failed reviewers and doubts

#### Scenario: In Codex
- **WHEN** the agent asks for the confirmation in Codex
- **THEN** the conversation holds the short version

### Requirement: Requested changes to the proposal are confirmed too
When the person asks for changes to the proposal, the agent SHALL make them, show what changed, and ask for the confirmation again. It SHALL NOT run the proposal crosscheck again, unless the person asks for that or their changes replace the approach the reviewers read. While the sidebar shows the proposal, the changes reach `proposal.md` when the person confirms, as the `proposal-sidebar` capability requires.

#### Scenario: Smaller scope
- **WHEN** the person asks to drop one item from the proposal
- **THEN** the agent drops it, shows the change and asks again, without another crosscheck

#### Scenario: Different approach
- **WHEN** the person rejects the proposal's approach and names another one
- **THEN** the agent revises the proposal, runs the crosscheck on the revised version, and asks for the confirmation of it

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
