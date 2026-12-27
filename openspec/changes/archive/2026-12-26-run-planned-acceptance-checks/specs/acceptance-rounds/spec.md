# Spec Delta

## MODIFIED Requirements

### Requirement: Tester scratch files stay under the artifacts folder
The tester SHALL keep the temporary files, clones and server folders it creates itself under `$ARTIFACTS_DIR/.archon/scratch/acceptance-test`, along with any output folder a tool asks it to choose. A tool or project script the test plan approves SHALL run the way its documentation says and keep its other files where it normally does. The tester SHALL NOT redirect it into scratch, or stop or skip it because it keeps files elsewhere. It SHALL clean up what the tool leaves, as the plan or the tool's documentation says.

#### Scenario: Tester leaves scratch files outside the worktree
- **WHEN** the tester needs temporary files or servers
- **THEN** they sit under `$ARTIFACTS_DIR/.archon/scratch/acceptance-test`, and the tester stops every server it started before it ends

#### Scenario: Approved tool keeps its files in its own folder
- **WHEN** the test plan approves a live trial whose launcher uses a fixed clone in the home folder, and whose run writes its logs in the engine's own home
- **THEN** the tester starts it with the launcher's defaults, lets it finish, and then cleans up the way the plan says

#### Scenario: Approved script uses a temp folder in a container
- **WHEN** the test plan approves a trial script that writes to `/tmp` inside the container it starts, and that asks for an output folder
- **THEN** the tester runs it with an output folder in scratch, and removes the container afterwards

## ADDED Requirements

### Requirement: The test plan names the checks acceptance must make
A test plan written with the define plugin SHALL have a line in its acceptance envelope for required checks: those acceptance would not make by exploring, or that must be made in a certain way. Each SHALL say what it checks and how. When there are none, the line SHALL say so. It SHALL NOT list ordinary test cases, or anything the envelope only allows.

#### Scenario: Change adds a skill
- **WHEN** a change adds a skill, the person approves agent sessions, and the plan wants the skill tried by an agent that did not build or test it
- **THEN** the envelope's required checks name that session and say that a separate agent runs the skill while the tester plays the person

#### Scenario: Check made by reading
- **WHEN** a rule lives in several prompts, and the plan allows no agent runs
- **THEN** the envelope's required checks can ask acceptance to read those prompts and compare what they say

#### Scenario: Nothing special to check
- **WHEN** exercising the specs' behaviors covers everything acceptance needs to do
- **THEN** the line says there are none

### Requirement: Acceptance makes each check the plan asks for
Acceptance's required checks SHALL be the user-visible behaviors that the first round covers and each check the test plan asks acceptance to make, wherever the plan says it. A check made by reading SHALL count. Permission in the plan SHALL NOT by itself make something a required check. The tester SHALL make every required check it can before its round ends.

#### Scenario: Plan asks for a reading check
- **WHEN** the plan's risk areas tell acceptance to compare what several prompts say, and the plan allows no agent runs
- **THEN** the tester reads and compares them, and its exploration log says what it found

#### Scenario: Live run is only allowed
- **WHEN** the envelope allows up to three live runs and asks for one check that needs a live run
- **THEN** the tester makes that check, and owes no reason for the runs it did not use

### Requirement: The plan decides how its check is made
When the test plan and the tester's standing instructions differ on how to make a required check, the tester SHALL follow the plan. The plan SHALL NOT thereby give acceptance an automated suite, widen its limits, or make a check count that does not show what it claims.

#### Scenario: Plan asks for a separate session
- **WHEN** the plan says a separate agent session runs the new skill while the tester plays the person
- **THEN** the tester starts that session, and calling the skill's script directly does not count as the check

#### Scenario: Plan asks for a coached check
- **WHEN** the plan's method would tell the tested agent which skill to pick, and the check is whether it picks that skill
- **THEN** the result does not count, and the handoff says the check was not made and why

### Requirement: A required check stays open until it is made
In each acceptance round after the first, the tester SHALL compare the required checks with the earlier rounds' exploration logs. It SHALL make each check that is still open. A change that affects a check already made SHALL open it again. It SHALL take how to make the check from the test plan, whatever the retest note says. A retest the person asks for on the review page SHALL run only what they asked for.

#### Scenario: Setup problem stops round 1
- **WHEN** a setup problem kept round 1 from a required check, and the fix repaired the setup
- **THEN** round 2 makes the check the way the plan describes

#### Scenario: Retest note leaves out how the check is made
- **WHEN** the plan asks for a separate agent session, and the retest note names the check without the session
- **THEN** round 2 still uses a separate agent session

#### Scenario: Fix changes something already checked
- **WHEN** round 1 ran a skill, and the fix then changed that skill's instructions
- **THEN** round 2 runs the skill again

#### Scenario: Check opened again and not repeated
- **WHEN** round 1 made a check, a fix then changed what it checked, and no round could repeat it
- **THEN** the last handoff names the check as not made on the current code, with the reason

#### Scenario: Check already made
- **WHEN** round 1 made a required check, and nothing since then affects it
- **THEN** round 2 does not repeat it

#### Scenario: Person asks for a retest
- **WHEN** the person chooses Retest on the review page for one journey, and acceptance had left a required check open
- **THEN** the retest runs that journey only

### Requirement: The handoff accounts for every required check
The handoff of each acceptance round SHALL say, for every required check, which round made it, or that it is still open and why. An earlier round SHALL be named only when nothing since then affects its result. A reason SHALL be one the tester could not change, such as a used-up allowance or a missing credential, with its evidence.

#### Scenario: Check never made
- **WHEN** the rounds end, and no round made the live trial the plan asked for because its live runs were used up
- **THEN** the last handoff names that check as not made and gives the reason

#### Scenario: Check made in an earlier round
- **WHEN** round 1 made a required check and round 2 only retested a fix
- **THEN** round 2's handoff names the check and says round 1 made it

### Requirement: A check that runs an agent matches ordinary use
When a check runs an agent to see how it behaves, the tester SHALL give it the request a user would send, its usual tools, and no added hints or limits, in a throwaway copy it may change. The tester MAY stop it from outside once the behavior has shown. The tester SHALL confirm from the output that the agent could see what is being checked, and SHALL report anything it added, removed or changed.

#### Scenario: Does an agent pick the skill
- **WHEN** the check is whether a plain request makes an agent pick a new skill
- **THEN** the agent gets only that request and its usual tools in a throwaway repository, and the tester stops it once it picks a skill or starts work without one
- **AND** the evidence shows the skill was available to it

#### Scenario: Agent would change files
- **WHEN** the tested agent would edit files as part of the behavior
- **THEN** it edits the throwaway copy, and the tester does not take its tools away to prevent it

### Requirement: An inconclusive agent check counts as not made
When what is being checked was not available to the tested agent, or something the tester added, removed or changed could have decided the result, the check SHALL be inconclusive and SHALL count as not made, whatever the agent answered.

#### Scenario: Skills were hidden
- **WHEN** the setting that stops the tested agent from editing files also hides its skills, and the agent names the right skill anyway
- **THEN** the check is inconclusive, and the tester makes it again with the skills visible or reports it as not made

#### Scenario: Agent was told the answer
- **WHEN** the tester's added instructions state the condition the agent was supposed to notice
- **THEN** the check is inconclusive

#### Scenario: Harmless difference
- **WHEN** the tested agent ran in a throwaway copy with a temporary home folder, and neither could affect which skill it picks
- **THEN** the check counts, and the result names the difference

### Requirement: Playing the agent shows only that the instructions work
For a required check of an agent following instructions, the tester SHALL start a separate agent session when the plan allows one. The plan allows one only when it asks for the session or says that sessions are authorized. A session SHALL count as a live run only when it changes an outside system. Without a session, the tester MAY follow the instructions itself, and SHALL say so with the result. That SHALL NOT count as a check of whether an agent finds or chooses the instructions on its own.

#### Scenario: No agent session allowed
- **WHEN** the plan allows no agent sessions, and a new skill walks the user through three questions
- **THEN** the tester follows the skill itself in a scratch project, and the result says the tester played the agent

#### Scenario: Plan does not mention agent sessions
- **WHEN** the plan authorizes local scratch files only, and says nothing about agent sessions
- **THEN** the tester starts none

#### Scenario: Session allowed with no live runs
- **WHEN** the plan asks for one agent session in a scratch project, and allows zero live runs
- **THEN** the tester starts the session, and it uses no live run

#### Scenario: Skill selection with no agent session allowed
- **WHEN** the plan allows no agent sessions, and a spec says a plain request makes an agent pick the skill
- **THEN** the handoff names that behavior as not made, with the reason
