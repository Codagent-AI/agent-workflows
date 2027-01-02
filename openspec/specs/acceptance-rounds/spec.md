# acceptance-rounds Specification

## Purpose
Defines how the `codagent-implement-change` workflow tests an implemented change after opening its draft pull request: bounded rounds of independent testing, CI and fixes until the change converges or the rounds run out, then one recheck of the checklist rows still not verified.

## Requirements

### Requirement: Worktree is clean before the pull request opens
The workflow SHALL fail to open the draft pull request while any tracked or untracked file has uncommitted changes.

#### Scenario: Untracked file remains
- **WHEN** an untracked file remains after the session report
- **THEN** the check lists it and one implementor repair runs, and a second failure fails the run

### Requirement: A round starts without the previous round's verdict
At the start of a round, the workflow SHALL clear the previous round's status and handoff.

#### Scenario: Later round
- **WHEN** a round follows round `n`
- **THEN** its index is `n + 1`, and `acceptance-round-status.txt` and `acceptance-handoff.md` are gone

### Requirement: A round keeps the earlier history
At the start of a round, the workflow SHALL keep the tested revision, the findings and any retest reason. It SHALL keep the previous round's exploration log as `exploration-log-round-<n>.md`, where `<n>` is that round's number, so the new round's tester writes a fresh `exploration-log.md`. A round that starts again after a resume SHALL move no log, so the current round's log and the kept logs stay as they were.

#### Scenario: History files remain
- **WHEN** a round starts after round 1
- **THEN** `acceptance-tested-revision.txt`, `acceptance-findings.md` and `acceptance-retest-reason.txt` are still there, `exploration-log-round-1.md` holds round 1's exploration log, and there is no `exploration-log.md` until the new tester writes one

#### Scenario: Round starts again after a resume
- **WHEN** round 3 starts again after a resume and `exploration-log-round-2.md` already exists
- **THEN** `exploration-log-round-2.md` is not overwritten

#### Scenario: Earlier round wrote no log
- **WHEN** round 1 wrote no exploration log, round 2's tester wrote `exploration-log.md`, and round 2 starts again after a resume
- **THEN** `exploration-log.md` still holds round 2's log, and there is no `exploration-log-round-1.md`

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

### Requirement: The tester does not change the repository
The tester SHALL NOT fix defects, change tracked files, commit or push.

#### Scenario: Tester finds a defect
- **WHEN** the tester finds a clear defect
- **THEN** it is recorded in `acceptance-findings.md` and no tracked file changes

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

### Requirement: The tester stops what it starts
The tester SHALL stop every server and long-running command it started before its step ends.

#### Scenario: Server left running
- **WHEN** the tester started a server
- **THEN** the tester stops it and confirms none is running before it ends

### Requirement: CI is awaited only when the tester reports ready
The workflow SHALL wait for CI only when the tester reports `ready: true`.

#### Scenario: Tester is not ready for CI
- **WHEN** the tester reports `ready: false` with a reason
- **THEN** the wait is skipped, the handoff is told that the round is not ready because the tester reported so before CI, and the handoff records the reason

#### Scenario: Tester is ready
- **WHEN** the tester reports `ready: true`
- **THEN** the workflow waits for CI, writes `ci/round-<n>.md`, and passes its path and whether CI holds the round back to the tester's handoff

### Requirement: The tester writes the handoff after the CI wait
The workflow SHALL have the same tester session write the full handoff after the wait in every round, since the rounds can end after any round.

#### Scenario: Handoff resumes the tester
- **WHEN** the CI wait ended or was skipped
- **THEN** the tester session that explored the change resumes and receives the report path, if there is one, and whether CI holds the round back

### Requirement: Convergence needs one revision, tested and ready
The gate SHALL report ready only when all of the following hold at the current `HEAD`: the round status ends with `READY <HEAD>`, the tested revision is `<HEAD>`, the exploration log and the handoff are not empty, and no tracked file has uncommitted changes.

#### Scenario: All conditions hold
- **WHEN** every condition holds
- **THEN** the gate reports `ready: true`, `fix: false` and no reasons

#### Scenario: Status names another revision
- **WHEN** the round status names a commit that is not `HEAD`
- **THEN** the gate reports not ready, with a reason naming both revisions

#### Scenario: Evidence is missing
- **WHEN** the exploration log or the handoff is missing or empty
- **THEN** the gate reports not ready and names the file

#### Scenario: Only an earlier round's log
- **WHEN** the current round's tester wrote no exploration log, and round 1's log is kept as `exploration-log-round-1.md`
- **THEN** the gate reports not ready and names the exploration log

#### Scenario: Head cannot be read
- **WHEN** `git rev-parse` fails
- **THEN** the gate reports not ready because local `HEAD` could not be resolved

### Requirement: A fix is pushed and retested
The workflow SHALL push a fix so the next round retests it.

#### Scenario: Fix is retested
- **WHEN** a fix moved `HEAD`
- **THEN** the fix is pushed and another round starts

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

### Requirement: A push needs a committed, attached branch
The workflow SHALL fail a push when tracked changes are uncommitted or `HEAD` is detached.

#### Scenario: Tracked changes are uncommitted
- **WHEN** a tracked file has uncommitted changes after the fix
- **THEN** the push is not attempted and the check names the files

#### Scenario: Head is detached
- **WHEN** `HEAD` is detached
- **THEN** the push step fails asking for the change branch

### Requirement: The rounds record whether acceptance converged
When the rounds end, the workflow SHALL write `acceptance-preparation-status.txt` as `ACCEPTANCE_COMPLETE` or `ACCEPTANCE_FAILED`, read it back as `ready`, and go on to the archive whether or not acceptance ended ready.

#### Scenario: Converged
- **WHEN** the gate conditions hold at the end
- **THEN** the status is `ACCEPTANCE_COMPLETE`, `ready` is true, and the archive runs

#### Scenario: Did not converge
- **WHEN** the conditions do not hold when the rounds end
- **THEN** the status is `ACCEPTANCE_FAILED`, `ready` is false, the archive and finalize still run, and the review package lists the failed acceptance as an item

### Requirement: A short handoff is written when acceptance did not converge
When acceptance did not converge, the workflow SHALL write a short `acceptance-handoff.md` naming the reasons, the head, the findings and the decision log.

#### Scenario: Short handoff content
- **WHEN** acceptance did not converge
- **THEN** the handoff names the rounds, the local head, each reason, and the paths of the findings and the run's `decision-log.md`

### Requirement: The tester's own handoff is kept
When acceptance did not converge, the workflow SHALL keep the tester's own handoff.

#### Scenario: Tester handoff is kept
- **WHEN** the tester's handoff exists and does not begin with the generated heading
- **THEN** it is renamed `acceptance-handoff-tester.md` and the short handoff links to it

#### Scenario: Script is rerun
- **WHEN** the finishing step runs again after writing its own handoff
- **THEN** it does not move its own handoff over the tester's

### Requirement: An acceptance fix is reviewed before it is pushed
In each round with a fix that does not end the rounds, the workflow SHALL run the review after the implementor's fix and before the push.

#### Scenario: Fix is reviewed
- **WHEN** the implementor's fix in a round is done and the rounds go on
- **THEN** the review runs on what changed since the last reviewed revision, and the push follows it

#### Scenario: Unchanged fix ends the rounds
- **WHEN** a fix that changed nothing ends the rounds
- **THEN** no review runs for it

#### Scenario: Last round
- **WHEN** a round ends at the gate with no fix
- **THEN** no review runs in that round

### Requirement: The implementor fixes a round that did not converge
When a round is not ready and not the last, the implementor SHALL fix the findings, reading the round's CI report as well as the tester's. When the fix merges in the base branch, it SHALL check what the base branch changed, fix what the change now needs, and name in `acceptance-retest-reason.txt` the features those changes could affect that the next round can test. The first round's fix SHALL continue the implementor's session from the pull request step, and each later round's fix SHALL continue the earlier fix's session.

#### Scenario: Implementor triages and commits
- **WHEN** the gate reports not ready on a non-last round
- **THEN** the implementor triages the findings and commits the fix

#### Scenario: Fix reads the CI report
- **WHEN** the tester found nothing, and the round's CI found a merge conflict with the base branch after the tester's pass
- **THEN** the fix resolves the conflict in that round

#### Scenario: Fix merges in the base branch
- **WHEN** the fix merges in the base branch, which renamed a setting the change's new command reads
- **THEN** the fix updates the command and names it in the retest note

#### Scenario: Fix session carries across rounds
- **WHEN** a later round's fix runs
- **THEN** it continues the session of the earlier round's fix

#### Scenario: Last round ends at the gate
- **WHEN** the gate reports not ready on the last round
- **THEN** no fix runs and the rounds end

#### Scenario: Retest reason is cleared
- **WHEN** a fix is about to run
- **THEN** a stale `acceptance-retest-reason.txt` is removed first, so the implementor's new reason is the only one the next tester reads

### Requirement: A fix that changes nothing ends the rounds
The workflow SHALL end the rounds after a fix that left the tested revision as it was, left no tracked change, and wrote no retest reason.

#### Scenario: Fix made no progress
- **WHEN** the fix did none of those three things
- **THEN** nothing is pushed and the rounds end

#### Scenario: Retest reason keeps the rounds going
- **WHEN** the fix changed no file but wrote `acceptance-retest-reason.txt`
- **THEN** the fix counts as progress and the next round runs

#### Scenario: Worktree cannot be inspected
- **WHEN** git fails while the workflow decides progress
- **THEN** the step fails instead of counting the fix as progress

### Requirement: The tester records command evidence
In each round, the tester SHALL record as command evidence, next to its screenshots, the commands it ran whose output shows a behavior it checked. The tester SHALL run each such command through the pack's recorder, which the workflow gives it, for the round's evidence folder, in its pass and in its handoff. The recorder SHALL run the command, save its full output in the round's evidence folder, and save beside it a record of the command, its exit status, the revision of the branch under test and a checksum of the output. The revision SHALL be the branch's wherever the command ran. The recorder MUST NOT overwrite an earlier output or record. Each entry SHALL give a title, its outcome, a verbatim excerpt of the output of at most 20 lines chosen to show the behavior, and the recorded output file, and MAY give labeled links. The command and the revision SHALL come from the record. Command evidence is optional: a round may record only screenshots, or neither.

#### Scenario: Command recorded
- **WHEN** the tester runs the verifier on a broken sample through the recorder in round 2 to check that it fails
- **THEN** round 2's evidence folder holds the full output and a record of the command, its non-zero exit status, the revision and the output's checksum
- **AND** round 2's command evidence has an entry with its title, its outcome, an excerpt of the output and that output file

#### Scenario: Command run in a scratch repository
- **WHEN** the tester records a command it runs inside a scratch repository under the artifacts folder
- **THEN** the record's revision is the head of the branch under test, not the scratch repository's

#### Scenario: Name already used
- **WHEN** the tester runs a command through the recorder under a name the round already has an output for
- **THEN** the recorder refuses and leaves the earlier output and record as they were

#### Scenario: No command evidence
- **WHEN** a round records screenshots and no command evidence
- **THEN** the run reports no evidence problem for it

### Requirement: Bad command evidence is left off the page
An entry whose full output is missing, whose output has no record, whose output does not match its record's checksum, whose excerpt is not in that output, or whose excerpt is longer than 20 lines SHALL be left off the page and listed in the page's factory item for bad acceptance evidence, not as a failed step.

#### Scenario: Excerpt not in the output
- **WHEN** an entry's excerpt does not appear in its saved output
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Full output missing
- **WHEN** an entry's saved output is missing
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Excerpt too long
- **WHEN** an entry's excerpt is 25 lines
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Output typed by the tester
- **WHEN** an entry's output file was written without the recorder, so it has no record
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it as not recorded

#### Scenario: Output changed after it was recorded
- **WHEN** an entry's output file was edited after the recorder saved it
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it as changed after it was recorded

#### Scenario: Recorded entry shown
- **WHEN** an entry's output was recorded and is unchanged, and its excerpt is in it
- **THEN** the page shows the entry with the command from its record

### Requirement: Every push brings in the remote first
Every push the workflow makes to the pull request branch, in the acceptance rounds, finalize and feedback rounds, SHALL push without force. Before it pushes, it SHALL fetch the branch and merge in commits the remote has that the local branch lacks, never rebasing. A merge that conflicts SHALL be aborted and go to the push's agent repair. In those steps agents SHALL commit and never push; the workflow's push SHALL push their commits.

#### Scenario: Branch moved on GitHub
- **WHEN** the remote branch has a commit the local branch lacks, for example after "Update branch" on the pull request
- **THEN** the push merges that commit in, without rebasing or forcing, and pushes

#### Scenario: Merge conflicts
- **WHEN** merging in the remote's commits conflicts
- **THEN** the merge is aborted and the push's agent repair resolves it

#### Scenario: Agent repair commits
- **WHEN** an agent repairs a failed push, a failed CI wait or a pull request whose head does not match, and commits
- **THEN** the agent does not push, and the workflow's push pushes its commit

### Requirement: Transient push errors are retried
A push that fails with a network error, a timeout or a GitHub server error SHALL be retried three times with backoff before it counts as failed.

#### Scenario: Network error
- **WHEN** the push times out twice and then succeeds
- **THEN** the push succeeds and no agent repair runs

### Requirement: Some push failures are left to a person
These push failures SHALL go to no agent. The run SHALL fail and report each in plain words:
- expired or invalid credentials, with the fix: log in again, then resume the run;
- GitHub still unavailable after the retries;
- GitHub refusing a change to `.github/workflows` because the token lacks the `workflow` scope.

#### Scenario: GitHub unavailable
- **WHEN** GitHub returns server errors on the first try and all three retries
- **THEN** the run fails, saying GitHub is unavailable, and no agent runs

#### Scenario: Expired credentials
- **WHEN** the push is refused because the credentials expired
- **THEN** the run fails, saying to log in again and resume the run, and no agent runs

#### Scenario: Missing workflow scope
- **WHEN** GitHub refuses the push because it changes `.github/workflows` and the token lacks the `workflow` scope
- **THEN** the run fails, saying so, and no agent runs

### Requirement: A push that still fails fails the run
Every other push failure, such as a failing pre-push hook, a merge conflict or uncommitted changes, SHALL go to the push's agent repair. A push that still fails after its repair, or that fails for a reason left to a person, SHALL fail the run, and no review page SHALL be written. Resuming the run SHALL retry the push.

#### Scenario: Hook still fails after the repair
- **WHEN** a pre-push hook fails and still fails after the agent repair
- **THEN** the run fails and no review page is written

#### Scenario: Resumed after a failed push
- **WHEN** a run that failed on a push is resumed
- **THEN** it retries the push and goes on

### Requirement: A failed acceptance push ends the rounds
In the acceptance rounds, a push that still fails after its repair, or that fails for a reason left to a person, SHALL end the rounds as not converged instead of failing the run there. The push after the rounds SHALL then try again with no repair and fail the run when it still fails, so resuming the run retries that push without running the rounds again.

#### Scenario: Acceptance push still fails
- **WHEN** an acceptance round's push still fails after its repair
- **THEN** the rounds end as not converged, the push after the rounds tries again with no repair, and when it fails the run fails with no review page

#### Scenario: Resumed after a failed acceptance push
- **WHEN** a run that failed on the push after the acceptance rounds is resumed and the push now succeeds
- **THEN** the run goes on without running the acceptance rounds again, and the page shows that acceptance stopped because the push failed

### Requirement: Screenshots are captured at twice the pixel density
The tester SHALL capture its screenshots at twice the pixel density, such as a device scale factor of 2.

#### Scenario: Page captured
- **WHEN** the tester captures a page in a window 1,200 pixels wide
- **THEN** the screenshot is 2,400 pixels wide

### Requirement: The handoff corrects evidence the page would leave out
After the tester's pass in each acceptance round and each retest, the workflow SHALL read that round's screenshot, command and journey records as the review page does, and give the handoff each problem it finds with its file, or none. Before writing the handoff, the tester SHALL correct each listed record. It MUST correct a command's excerpt to match its saved output. For an output that has no record or no longer matches it, the tester SHALL run the command again through the recorder under a new name and point the entry at the new output, or remove the entry. It MUST NOT write or change a saved output or a record.

#### Scenario: Reworded excerpt
- **WHEN** a round's command entry quotes wording its saved output doesn't contain
- **THEN** the round's handoff receives that output's file and the problem
- **AND** the tester replaces the excerpt with a run of whole lines from the saved output

#### Scenario: Output not recorded
- **WHEN** a round's command entry points at an output the tester wrote without the recorder
- **THEN** the round's handoff receives that output's file and the problem
- **AND** the tester runs the command again through the recorder and points the entry at the new output, or removes the entry

#### Scenario: Another round's problem
- **WHEN** round 1 has a bad record and round 2 has none
- **THEN** round 2's handoff receives no problems

#### Scenario: Retest
- **WHEN** a feedback round retests journeys and the retest records a command entry with a bad excerpt
- **THEN** the retest's handoff receives that output's file and the problem

### Requirement: No push from the base branch
A push SHALL fail, without pushing, when the current branch is the pull request's base branch, or, before the pull request exists, the run's base branch (the `BASE_BRANCH` Archon resolved for the run) or the remote's default branch.

#### Scenario: Run on the default branch
- **WHEN** a push starts while the current branch is `main` and `main` is the remote's default branch
- **THEN** nothing is pushed and the push fails, saying it will not push the base branch

#### Scenario: Run on the default branch with another base
- **WHEN** a push starts before the pull request exists, while the current branch is `main`, `main` is the remote's default branch, and the run was launched with `--base integration`
- **THEN** nothing is pushed and the push fails, saying it will not push the base branch

#### Scenario: Run on its base branch
- **WHEN** a push starts before the pull request exists, while the current branch is `integration` and the run was launched with `--base integration`
- **THEN** nothing is pushed and the push fails, saying it will not push the base branch

### Requirement: Each evidence entry states its outcome
For each screenshot and command evidence entry, the tester SHALL record an outcome: one or two plain sentences on what it did as a user and what came of it. When the behavior made something with its own web address, such as a ticket, a page, a pull request or a deployed resource, the tester SHALL record a labeled link to it. When the tester removed that thing afterwards, the outcome SHALL say so.

#### Scenario: Command that creates a ticket
- **WHEN** the tester files a ticket through the change's command as a user would, and the ticket is created
- **THEN** the entry's outcome says it filed a ticket and the ticket was created, and the entry links to the ticket with a label

#### Scenario: Thing removed afterwards
- **WHEN** the tester deploys a preview to check it and deletes the preview after the check
- **THEN** the entry links to the preview and its outcome says the preview was deleted after the check

#### Scenario: Screenshot outcome
- **WHEN** the tester takes a screenshot of the settings page after saving a new theme
- **THEN** the screenshot's outcome says what the tester did and that the page showed the new theme

### Requirement: A bad outcome or link is dropped on its own
An outcome that is empty or over 400 characters, and a link without a label, with an address that is not `http` or `https`, or with an address on the machine that ran the run, such as `localhost`, SHALL be dropped on its own. The entry SHALL stay on the page. Each dropped outcome or link SHALL be an evidence problem that the round's handoff receives to correct, and that the factory item for bad evidence lists when it is still there.

#### Scenario: Local address
- **WHEN** an entry's link points to `http://localhost:3000/tickets/7`
- **THEN** the page shows the entry without that link
- **AND** the round's handoff receives the problem

#### Scenario: One bad link of two
- **WHEN** an entry has one link to a pull request and one without a label
- **THEN** the page shows the entry with the pull request's link only

#### Scenario: Outcome too long
- **WHEN** an entry's outcome is 900 characters long
- **THEN** the page shows the entry with its title and command, without the outcome

### Requirement: A later round's tester reads the earlier logs
In a round after the first, the tester SHALL read each earlier round's exploration log as history before it explores.

#### Scenario: Third round
- **WHEN** the tester runs in round 3
- **THEN** it reads `exploration-log-round-1.md` and `exploration-log-round-2.md` before it explores, and writes its own observations to `exploration-log.md`

### Requirement: The branch is pushed when the rounds end
After the acceptance rounds end, and before the run stops after acceptance or commits the logs, the workflow SHALL push the branch, so every commit the rounds made reaches the pull request. A push that still fails after its repair SHALL fail the run.

#### Scenario: Nothing new to push
- **WHEN** the rounds end and the pull request already has every commit
- **THEN** the push changes nothing and the run goes on

#### Scenario: Run stops after acceptance
- **WHEN** `stop_after` is `acceptance` and the rounds end
- **THEN** the workflow pushes the branch before the run ends

#### Scenario: Push still fails
- **WHEN** the push after the rounds fails, and fails again after its repair
- **THEN** the run fails

### Requirement: A retest note names only what the next round can test
Before it writes a retest note, an acceptance fix SHALL compare the live runs acceptance has used with those the test plan allows it. The note SHALL NOT ask for a retest that needs a live run that is not left, or a decision or permission from the person. The fix SHALL record such a retest in the decision log as a decision the person has to make.

#### Scenario: Live runs are used up
- **WHEN** the only finding left needs a live retest, acceptance has used every live run the plan allows, and the fix changed nothing
- **THEN** the fix writes no retest note, the decision log names the retest and what the person can decide, the rounds end, and the review page shows the decision

#### Scenario: Live run left
- **WHEN** a finding needs a live retest after the fix repaired the test's setup, and acceptance has one live run left
- **THEN** the fix names the retest in the note, and the next round runs it

#### Scenario: One of two retests can run
- **WHEN** one finding needs a local retest and another needs a live run that is not left
- **THEN** the note names only the local retest, and the decision log names the other

#### Scenario: Fix also changed the product
- **WHEN** the fix committed a product change, and another finding needs the person's permission
- **THEN** the next round tests the product change, and the note does not ask for the retest that needs permission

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
The handoff of each acceptance round SHALL say, for every required check, which round made it, or that it is still open and why. An earlier round SHALL be named only when nothing since then affects its result. A reason SHALL be one the tester could not change, such as a used-up allowance or a missing credential, that a check was inconclusive after its repeat or with no repeat allowed, with its evidence, or that the answer to a check that asked for an unaided result was seen first.

#### Scenario: Check never made
- **WHEN** the rounds end, and no round made the live trial the plan asked for because its live runs were used up
- **THEN** the last handoff names that check as not made and gives the reason

#### Scenario: Check made in an earlier round
- **WHEN** round 1 made a required check and round 2 only retested a fix
- **THEN** round 2's handoff names the check and says round 1 made it

#### Scenario: Check still inconclusive
- **WHEN** a check that runs an agent was inconclusive, and so was its repeat
- **THEN** the handoff names the check as not made, and says what was wrong with each session

#### Scenario: Answer was seen first
- **WHEN** the tester read the expected answer before it saved its own result for a check that asked for an unaided one
- **THEN** the handoff names the check as not made and says where the answer was seen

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
- **THEN** the check is inconclusive, and the tester makes it again with the skills visible, or reports it as not made when the plan allows no other session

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

### Requirement: The tester reads in full what its checks depend on
The tester SHALL read in full the change's approved artifacts and every document or diff a check made by reading covers, except that a file holding an answer the test plan holds back SHALL wait until the tester has saved its own result. Text SHALL count as read only when it reached the tester. When a reply is cut short, the tester SHALL read the missing part before it relies on the text or reports the check as made. Search hits, selected lines and a saved copy SHALL NOT count as reading. Other output MAY be capped or cut.

#### Scenario: Reply is cut short
- **WHEN** the plan asks the tester to compare what fifteen files say, and the reply with their text is cut after the first part
- **THEN** the tester reads the rest of the files before it reports the check as made

#### Scenario: Diff is cut short
- **WHEN** the check compares a prompt with its version on the base branch, and the middle of the diff is cut
- **THEN** the tester reads the missing part of the diff before it says that no rule was lost

#### Scenario: Approved spec is cut
- **WHEN** the tester prints the change's specs together with the diff, and the cut falls inside a spec
- **THEN** the tester reads the missing part of the spec before it decides what to check

#### Scenario: Saved copy holds the full text
- **WHEN** a command's saved output holds the full text of a document, and only part of it reached the tester
- **THEN** the document does not count as read

#### Scenario: Only search hits were seen
- **WHEN** the check is that no rule was lost from a document, and the tester has only searched it for a few phrases
- **THEN** the tester does not report the check as made

#### Scenario: Long log
- **WHEN** a build prints a long log, and the tester only needs its last lines
- **THEN** the tester may cap the output

#### Scenario: Plan holds an answer back
- **WHEN** the plan asks for a result made without the expected answer, which the design holds
- **THEN** the tester reads the other approved artifacts in full, and reads the design in full once its own result is saved

### Requirement: The log shows what a check made by reading covered
For a check made by reading, the exploration log SHALL say what the tester read and compared, and SHALL cite the file and line behind each finding.

#### Scenario: Prompts compared
- **WHEN** the tester compared what five prompts say about one rule and found that two disagree
- **THEN** the log names the five prompts, and cites the file and line of the two passages that disagree

#### Scenario: Nothing found
- **WHEN** the tester read both versions of a document in full and found no lost rule
- **THEN** the log names both versions, says that it read and compared them in full, and says that no lost rule was found

### Requirement: Reading is not recorded as command evidence
The tester SHALL NOT record the reading of documents or diffs as command evidence. A command whose output shows a behavior it checked SHALL still be recorded.

#### Scenario: Documents printed to be read
- **WHEN** the tester prints several prompts to compare them
- **THEN** it does not run that command through the recorder, and the round's command evidence has no entry for it

#### Scenario: Search shows a behavior
- **WHEN** a check runs the product's own search command, and its output shows the behavior being checked
- **THEN** the tester records that command as command evidence

### Requirement: A tested agent starts clean
When a check runs a separate agent, that agent SHALL start without the tester's conversation, findings or expectations. An agent that started with any of them SHALL NOT count as separate, and its check SHALL be inconclusive.

#### Scenario: Agent starts with the tester's conversation
- **WHEN** the tester starts an agent with a copy of its own conversation, which says what is being checked, and the agent does everything right
- **THEN** the check is inconclusive

#### Scenario: Agent starts with only the request
- **WHEN** the agent starts in a new session that holds the request and what any session in that project loads
- **THEN** it counts as a separate agent

### Requirement: An agent check is judged from the session's record
The tester SHALL keep a record of what the tested agent did, with its messages, its commands and their output, and SHALL decide the check from that record. The agent's own summary SHALL NOT decide it. Each session's record, a discarded one included, SHALL stay with the run's evidence unless it exposes private data. A later record SHALL NOT overwrite an earlier one. The exploration log SHALL name each retained record. For any deleted record, the log SHALL give a safe attempt identifier and the discard reason without disclosing private data. A record that exposes private data SHALL be deleted and SHALL NOT be used to decide the check. A tested agent that saved no evidence of its own SHALL be a finding only when the instructions being checked tell it to save some.

#### Scenario: Check is about what happened along the way
- **WHEN** the check is whether the agent asks the user a required question before editing a file
- **THEN** the tester finds the question and the subsequent edit in that order in the record before it reports that the check passed

#### Scenario: Only a summary was kept
- **WHEN** the agent's closing message says it asked the user the required question before editing a file, and the tester has no record of the session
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

### Requirement: The handoff is told whether CI holds the round back
After the CI wait, the workflow SHALL state in plain words whether the CI result holds the round back, and why. The handoff and the round's CI report SHALL carry the same statement. CI SHALL NOT hold the round back when its status is `passed` and the head did not move, whether or not the pull request has checks. Every other result SHALL hold it back. This SHALL apply to each acceptance round and each retest.

#### Scenario: Pull request has no checks
- **WHEN** no check appeared during the wait and nothing else is wrong on the pull request
- **THEN** the handoff and the report say that the pull request has no CI checks and that this does not hold the round back

#### Scenario: Checks passed
- **WHEN** every check passed and the head did not move
- **THEN** the handoff and the report say that CI does not hold the round back

#### Scenario: Check failed
- **WHEN** a check failed
- **THEN** the handoff and the report say that CI holds the round back because it failed

#### Scenario: Checks still running
- **WHEN** the wait ended while a check was still running
- **THEN** the handoff and the report say that CI holds the round back because it has not finished

#### Scenario: Conflict without checks
- **WHEN** no check appeared and the pull request conflicts with its base branch
- **THEN** the handoff and the report say that CI holds the round back

#### Scenario: Head moved during the wait
- **WHEN** every check passed, and the local head or the pull request's head moved off the commit CI was read for
- **THEN** the handoff and the report say that CI holds the round back because it does not cover the current head

#### Scenario: Retest without checks
- **WHEN** a feedback round retests a journey on a pull request that has no checks
- **THEN** the retest's handoff is told that this does not hold the round back

### Requirement: The handoff is written whatever the round's result
The tester SHALL write the handoff and the round status in every round and every retest, also when CI holds the round back, a finding is open, or the round is not ready for another reason.

#### Scenario: CI still running
- **WHEN** the CI wait ended with a check still running
- **THEN** the tester writes the handoff, which names the check, and the round status `NOT_READY`

### Requirement: A faulty evidence record does not hold the round back
A faulty screenshot, command or journey record SHALL NOT by itself make a round or a retest not ready. The tester SHALL correct or remove it and then decide readiness from what it tested. A check that was never made SHALL still count as not made.

#### Scenario: Only the records are faulty
- **WHEN** the tester found no defect, CI does not hold the round back, and a command record has a bad excerpt
- **THEN** the tester corrects or removes the record and writes the round status `READY` for the tested commit

### Requirement: An unfinished handoff is finished once by its tester
After the handoff of each acceptance round and each retest, the workflow SHALL check that the tester's files are complete. When they are not, the same tester session SHALL resume once to finish the handoff before the gate judges the round. When they are, no tester step SHALL run.

#### Scenario: Handoff and status not written
- **WHEN** the tester ends its handoff without writing the handoff file and the round status
- **THEN** its session resumes once and is told that both are missing, and the gate runs after it

#### Scenario: Log saved under another name
- **WHEN** round 2's tester saved its log as `exploration-log-round-2.md` and there is no `exploration-log.md`
- **THEN** its session resumes and is told to keep the log as `exploration-log.md`

#### Scenario: Log saved under both names
- **WHEN** round 2's tester left both `exploration-log.md` and `exploration-log-round-2.md`
- **THEN** its session resumes and is told to keep only `exploration-log.md`

#### Scenario: Status in another form
- **WHEN** the round status is `READY` without a commit SHA
- **THEN** the tester's session resumes and is told what the status must look like

#### Scenario: Ready without a full tested revision
- **WHEN** the round status is `READY` with a full commit SHA, and the tested revision is missing or holds a short SHA
- **THEN** the tester's session resumes and is told what the tested revision must look like

#### Scenario: Not ready and nothing tested
- **WHEN** the tester could not test any commit, wrote its handoff, its log and `NOT_READY`, and recorded no tested revision
- **THEN** the tester does not resume

#### Scenario: Faulty records remain
- **WHEN** the tester ended its handoff without its files, and a command record of the round is still faulty
- **THEN** the resumed session is also told which record is faulty and why

#### Scenario: Handoff is complete
- **WHEN** the tester wrote every file and the round status is `NOT_READY`
- **THEN** the tester does not resume, and the gate judges the round

#### Scenario: Only a record is faulty
- **WHEN** the tester wrote every file and one command record is still faulty
- **THEN** the tester does not resume, and the page leaves the record out and lists it

#### Scenario: Still missing after finishing
- **WHEN** the resumed session ends and the handoff is still missing
- **THEN** the tester does not resume again, and the gate reports not ready and names the file

#### Scenario: Retest handoff unfinished
- **WHEN** a retest's tester ends its handoff without writing the round status
- **THEN** the retest's session resumes once before the retest is judged

### Requirement: What makes the tester's files complete
The tester's files SHALL count as complete when all of these hold:
- the handoff and `exploration-log.md` exist and are not empty;
- there is no exploration log under the current round's number;
- the round status is `NOT_READY` or `READY` with a full commit SHA;
- the tested revision names a full commit SHA, unless the round status is `NOT_READY`.

#### Scenario: Complete and ready
- **WHEN** the handoff and the log are written, and the status and the tested revision each name a full commit SHA
- **THEN** the files count as complete

#### Scenario: Earlier round's log
- **WHEN** round 2's files are written and `exploration-log-round-1.md` holds round 1's log
- **THEN** the files count as complete

### Requirement: Finishing a handoff keeps the tester's own verdict
The finishing step SHALL ask the tester for what is missing and SHALL leave the verdict to the tester. The tester MUST record as tested only a commit that it tested.

#### Scenario: Tester found a defect
- **WHEN** the tester found a defect, ended without its files, and its session resumes
- **THEN** it writes the handoff and `NOT_READY`, and the round goes on as any round that is not ready

#### Scenario: Current commit was not tested
- **WHEN** the tested revision is missing and the tester did not test the current head
- **THEN** the tester does not name the current head as tested, and writes `NOT_READY`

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
In an ordinary acceptance round, the tester SHALL NOT report ready, before the CI wait or in the handoff, while a required check is open without an accepted reason. An accepted reason is a constraint outside the run's control, an agent check that is still inconclusive after its repeat or with no repeat allowed, or a check that asked for an unaided result and whose answer was seen first. That the round retested only a fix, or that its exploration budget ran out, SHALL NOT be an accepted reason.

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

#### Scenario: Answer was seen first
- **WHEN** the only open check asked for an unaided result, and the tester had already seen the answer
- **THEN** the round can be ready, and the handoff names the check with that reason

### Requirement: A prediction is saved before the result is seen
The tester SHALL report a prediction only when it saved that prediction in the exploration log before the result reached it. When it had already seen the result, it SHALL report a comparison of the expected and observed values instead. A comparison SHALL be an acceptable record of a check.

#### Scenario: Prediction first
- **WHEN** the tester predicts that an import creates three records, saves that in the log, and then runs the import
- **THEN** the log reports a prediction and the observed count

#### Scenario: Result came with the inputs
- **WHEN** one command returns the inputs and the results of six cases, and the tester then picks two of them to report
- **THEN** the log and the evidence report a comparison for those two, and do not say that the tester predicted them

#### Scenario: Wrong prediction
- **WHEN** the saved prediction was three records and the import creates four
- **THEN** the log keeps the prediction as it was saved, next to the observed value

### Requirement: An answer the plan holds back stays unread until the tester has its own
When the test plan asks for a result made without the expected answer, the tester SHALL read the plan before the other approved artifacts. It SHALL leave each file that the plan says holds the answer unread, and SHALL NOT fetch the real result, until it has saved its own result in the exploration log. It SHALL then read those files in full.

#### Scenario: Answer is in an approved document
- **WHEN** the plan asks the tester to classify five cases before reading the expected classes in the design
- **THEN** the tester saves its own classes, then reads the whole design and compares them

#### Scenario: Real results are available from a command
- **WHEN** the same check's real results can be listed with a command
- **THEN** the tester does not run that command until its own result is saved

#### Scenario: Plan holds nothing back
- **WHEN** the plan does not ask for a result made without the expected answer
- **THEN** the tester reads every approved artifact in full before it tests

### Requirement: A check whose answer was seen first counts as not made
When the tester saw the expected answer or the real result before it saved its own, from any source, a check that asked for an unaided result SHALL count as not made. The exploration log and the handoff SHALL say so and name where the answer was seen, without repeating the answer. That alone SHALL NOT keep an ordinary acceptance round from being ready. It SHALL leave a retest the person asked for not ready.

#### Scenario: Diff showed the answer
- **WHEN** the tester read a diff that shows the expected answer before it saved its own result
- **THEN** the log and the handoff name the check as not made and say the diff showed the answer, and neither repeats the answer
- **AND** the round can still be ready

#### Scenario: Another round runs anyway
- **WHEN** round 1 left such a check not made, and a defect starts round 2
- **THEN** round 2's tester makes the check, and does not read the answer first

#### Scenario: Person asked for the retest
- **WHEN** the person chose Retest for a journey that asks for an unaided result, and the tester saw the answer first
- **THEN** the retest is not ready, and the reason says why

### Requirement: What the product tells the user is checked against what happens
When a check shows text that tells the user what the product did, will do or offers, the tester SHALL compare the text with what happens. A false statement SHALL be a finding.

#### Scenario: Choice is described wrongly
- **WHEN** a command offers a choice that says it keeps the current branch, and picking it creates a new branch
- **THEN** the tester reports a finding, even when the repository ends in the approved state

#### Scenario: Success message is false
- **WHEN** a command says it saved the file, and the file did not change
- **THEN** the tester reports a finding

### Requirement: Problems inside a trial's own run are recorded
After a check runs a workflow, the tester SHALL look in that run's records for failed steps, repairs and fallbacks, even when the run passed, and SHALL record each one in the exploration log. One SHALL be a finding only when it is a defect of the change by the standard the tester uses for any other behavior.

#### Scenario: Fallback covered up a failed check
- **WHEN** a trial's run passes, and in it a check failed, its repair failed, and a script supplied the result instead
- **THEN** the exploration log records the failed check, the failed repair and the fallback, with where the run shows them

#### Scenario: Recovery is the approved behavior
- **WHEN** the specs say that a script fills in what a step leaves out, and the trial's run shows it doing so
- **THEN** the log records it as an observation, and it is not a finding

#### Scenario: Change broke the step
- **WHEN** a step of the trial's run fails because of the change, and a fallback hides the failure from the final output
- **THEN** the tester reports a finding

### Requirement: Usage reporting is off when only local effects are allowed
When the test plan allows only local effects, the tester SHALL turn off a tool's usage reporting and update checks before its first call to the tool, including calls that only show its version or help.

#### Scenario: Tool reports usage by default
- **WHEN** the plan allows only local effects, and a third-party tool documents a setting that turns off its usage reporting
- **THEN** the tester's first call to the tool already has that setting

### Requirement: A possible usage report does not hold the round back
When a tool may have sent a usage report although only local effects were allowed, the tester SHALL record that in the exploration log and the handoff. That alone SHALL NOT keep the round from being ready.

#### Scenario: Notice appears on the first call
- **WHEN** a tool's first output says that usage reporting is on, the tester turns it off, and every check then passes
- **THEN** the log and the handoff say that the first call may have sent a report, and the round can be ready

### Requirement: A fix does not repeat a round to settle the past
An acceptance fix SHALL NOT ask for a retest to settle something about a past run that a repeat cannot show. It SHALL record what stays unknown in the decision log, and SHALL put it as a decision for the person only when there is something to choose.

#### Scenario: Unknown whether data was sent
- **WHEN** the only concern left is whether a tool sent a usage report in round 1, and the fix changes nothing
- **THEN** the fix writes no retest note, and the decision log says what stays unknown without asking the person to decide

#### Scenario: Repeat can still answer something
- **WHEN** the fix repaired a setup problem that kept round 1 from a required check
- **THEN** the retest note names that check
