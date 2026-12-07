# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Rounds are numbered from zero and the last is marked`
- TO: `### Requirement: Rounds are numbered from one and the last is marked`

## ADDED Requirements

### Requirement: No push from the base branch
A push SHALL fail, without pushing, when the current branch is the pull request's base branch, or, before the pull request exists, the remote's default branch.

#### Scenario: Run on the default branch
- **WHEN** a push starts while the current branch is `main` and `main` is the remote's default branch
- **THEN** nothing is pushed and the push fails, saying it will not push the base branch

## MODIFIED Requirements

### Requirement: Rounds are numbered from one and the last is marked
The workflow SHALL number rounds from 1, everywhere a round is named: in agent prompts, in folder and file names, and on the page. A round is the last when its number reaches `acceptance_rounds`.

#### Scenario: First round
- **WHEN** the loop starts
- **THEN** the round is round 1, and it is the last one only when `acceptance_rounds` is 1

#### Scenario: Last allowed round
- **WHEN** the round's number reaches `acceptance_rounds`
- **THEN** the round is marked last

#### Scenario: Round files
- **WHEN** the tester records command evidence in the first round
- **THEN** it is saved under a folder named for round 1

### Requirement: A round keeps the earlier history
At the start of a round, the workflow SHALL keep the exploration log, the tested revision, the findings and any retest reason.

#### Scenario: History files remain
- **WHEN** a round starts after round 1
- **THEN** `exploration-log.md`, `acceptance-tested-revision.txt`, `acceptance-findings.md` and `acceptance-retest-reason.txt` are still there

### Requirement: A fresh tester explores the change each round
Each round SHALL start a fresh tester session that explores the change as a user would. A later round SHALL explore the branch's own changes since the tested revision, leaving out the commits a base merge brought in, and SHALL recheck what the fixer's retest note names. When the tested revision is missing or cannot be read, the tester SHALL explore the whole change. A problem that came from the base branch, and that the branch did not cause, SHALL NOT be a finding. A problem the branch causes SHALL be a finding wherever it shows.

#### Scenario: First round covers every user-visible spec behavior
- **WHEN** the tester runs in round 1 on a change that has specs
- **THEN** it exercises every user-visible requirement or scenario the specs add or modify at least once, and then explores further by risk

#### Scenario: First round of a change with no specs
- **WHEN** the tester runs in round 1 on a change that has no specs
- **THEN** it confirms in the running product that the proposal's outcome was reached, exercises each thing the test plan says must keep working at least once, and then explores further by risk

#### Scenario: Later round tests the fix
- **WHEN** the tester runs in a later round
- **THEN** it reproduces each earlier finding and sizes its exploration from the branch's own changes since the revision in `acceptance-tested-revision.txt`

#### Scenario: Base branch merged in
- **WHEN** the fix merged in the base branch, which brought in a new docs page
- **THEN** the next tester does not explore the docs page as part of the change

#### Scenario: Tested revision missing
- **WHEN** a later round starts and `acceptance-tested-revision.txt` is missing
- **THEN** the round starts, and the tester explores the whole change

#### Scenario: Retest note names a feature
- **WHEN** the fix wrote a retest note naming a command, and the branch's own changes since the tested revision touch no product file
- **THEN** the next tester reruns that command

#### Scenario: Problem from the base branch
- **WHEN** the tester finds a stale sentence that the base branch brought in and the branch did not touch
- **THEN** it is not a finding

#### Scenario: Problem the branch causes
- **WHEN** the change's new command breaks a page the base branch brought in
- **THEN** it is a finding

### Requirement: A fix is pushed without force
The workflow SHALL push the branch after a fix without force, as every push does. Every push SHALL target the branch of the same name on the branch's configured remote, or on `origin` when none is configured, and SHALL set that branch as the upstream, replacing an upstream that names another branch.

#### Scenario: Branch has an upstream
- **WHEN** the branch's configured remote and merge ref name the branch itself
- **THEN** the push targets that branch

#### Scenario: Branch has no upstream
- **WHEN** no remote or merge ref is configured
- **THEN** the push targets the branch of the same name on `origin` and sets it as the upstream

#### Scenario: Upstream names another branch
- **WHEN** the branch was created from `origin/main`, so its merge ref is `main`
- **THEN** the push targets the branch of the same name, not `main`, and sets it as the upstream

#### Scenario: Push fails
- **WHEN** the push fails because of a failing pre-push hook, a merge conflict or uncommitted tracked changes
- **THEN** one implementor repair runs in the fix session, and a second failure ends the rounds, leaving the push after the rounds to fail the run

### Requirement: The handoff corrects evidence the page would leave out
After the tester's pass in each acceptance round and each retest, the workflow SHALL read that round's screenshot, command and journey records as the review page does, and give the handoff each problem it finds with its file, or none. Before writing the handoff, the tester SHALL correct each listed record. It MUST correct a command's excerpt to match its saved output, and MUST NOT change a saved output to match its excerpt.

#### Scenario: Reworded excerpt
- **WHEN** a round's command entry quotes wording its saved output doesn't contain
- **THEN** the round's handoff receives that output's file and the problem
- **AND** the tester replaces the excerpt with a run of whole lines from the saved output

#### Scenario: Another round's problem
- **WHEN** round 1 has a bad record and round 2 has none
- **THEN** round 2's handoff receives no problems

#### Scenario: Retest
- **WHEN** a feedback round retests journeys and the retest records a command entry with a bad excerpt
- **THEN** the retest's handoff receives that output's file and the problem
