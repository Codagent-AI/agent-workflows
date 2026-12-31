# change-implementation Specification

## Purpose
Defines how the `codagent-implement-change` workflow takes an approved change definition through a checklist, an implementation, an audit and a clean, committed worktree, before it hands the change to verification.

## Requirements

### Requirement: An invalid definition fails the run after the allowed repairs
The workflow SHALL fail the run when the definition stays invalid after the allowed repairs. Each repair SHALL be the implementor's, in a fresh session.

#### Scenario: Repairs run out
- **WHEN** the definition is still invalid after three implementor repairs
- **THEN** the run fails

#### Scenario: Repair cannot proceed
- **WHEN** a repair agent reports it is blocked
- **THEN** the run fails with `REPAIR_BLOCKED: <reason>` before the definition is checked again

### Requirement: Implementor writes a checklist before implementing
The workflow SHALL have the implementor write `<change_dir>/checklist.md` from the definition before any implementation.

#### Scenario: Checklist precedes implementation
- **WHEN** the checklist step ends
- **THEN** the checklist exists before the implement step starts

### Requirement: The checklist is a well-formed table
The workflow SHALL require the checklist to be a table with an `ID` column whose rows all have the header's number of cells.

#### Scenario: Checklist table is malformed
- **WHEN** the checklist is empty, uncommitted, has no table with an `ID` column, or has a row with a different number of cells than the header
- **THEN** the check names each problem, one repair runs in the implementor's session, and a second failure fails the run

### Requirement: The checklist step changes no other file
The checklist step SHALL change no file other than the checklist, and it commits nothing itself.

#### Scenario: Checklist step changes another file or commits
- **WHEN** the step changes a file other than the checklist that was not already changed when it started, or `HEAD` moved
- **THEN** the run fails naming the files, with no repair

### Requirement: The checklist is committed
The workflow SHALL commit the checklist.

#### Scenario: Checklist step writes only the checklist
- **WHEN** the checklist step ends with the checklist written and no other tracked or untracked change beyond what existed when the step started
- **THEN** the workflow commits only the checklist

### Requirement: The committed checklist is saved as the plan
The workflow SHALL save the committed checklist as the plan.

#### Scenario: Plan is saved
- **WHEN** the checklist passes its check
- **THEN** a copy is saved as `planned-checklist.md`

### Requirement: Planned rows stay unchanged through implementation
The workflow SHALL keep every planned row and its planned cells unchanged through implementation.

#### Scenario: Implementation fills only Code, Evidence and Status
- **WHEN** implementation finishes and every planned row still has its planned cells
- **THEN** the evidence check does not report a plan problem

#### Scenario: Planned row is changed or removed
- **WHEN** a planned row's non-done cells differ, or the row is gone
- **THEN** the check reports the row's ID and tells the implementor to restore its planned cells

#### Scenario: Row is added during implementation
- **WHEN** the checklist has a row that matches no planned row
- **THEN** the check reports the row as not in the planned checklist

### Requirement: Implementation continues the checklist session
The workflow SHALL run the implementation in the implementor's session that wrote the checklist.

#### Scenario: Implement resumes the session
- **WHEN** the checklist passes
- **THEN** the implement step resumes the checklist step's session

### Requirement: Implementation leaves a commit
The workflow SHALL fail when the implementation leaves no commit.

#### Scenario: Implementation commits work
- **WHEN** at least one commit exists since the implement step started
- **THEN** the commits check passes

#### Scenario: Implementation makes no commit
- **WHEN** no commit exists since the implement step started
- **THEN** the check fails with the commit it counted from, and one repair runs

#### Scenario: Start cannot be read
- **WHEN** the checkout where the step started is not a git checkout with a commit
- **THEN** the check fails saying it could not read where the node started

### Requirement: Each row has a valid status and the evidence it needs
The workflow SHALL check that each checklist row has a valid status and the evidence its status requires.

#### Scenario: Verified row cites evidence
- **WHEN** a row is `verified` and cites, in backticks, a non-empty file inside the evidence folder
- **THEN** the row passes

#### Scenario: Verified row cites nothing usable
- **WHEN** a `verified` row cites no file, only an empty file, or a path outside the evidence folder
- **THEN** the check reports the row's ID

#### Scenario: Failed or not-verified row gives no reason
- **WHEN** a row is `failed` or `not verified` and its Evidence cell is empty
- **THEN** the check reports that the row does not say why

#### Scenario: Row cites a manual test
- **WHEN** the checklist cites an acceptance test (`JOURNEY-n`, or `AT-n` from an older test plan) or a human-only test (`HUMAN-n`, or `HT-n`)
- **THEN** the check fails and lists the cited IDs

### Requirement: Evidence repairs are limited to two
After the audit's findings are resolved, the workflow SHALL allow up to two evidence repairs.

#### Scenario: Repair completes the evidence
- **WHEN** the first evidence repair after the audit completes the checklist
- **THEN** the repairs end and the clean-worktree check runs

#### Scenario: Evidence repairs run out
- **WHEN** the evidence is still incomplete after two repairs
- **THEN** the run fails

### Requirement: A separate reviewer audits by inspection
The workflow SHALL have the reviewer, on `@reviewer`, audit the implementation against the definition and the checklist without running anything.

#### Scenario: Audit runs nothing
- **WHEN** the reviewer audits
- **THEN** it reads the code, the checklist and the evidence, and runs no test, build or product command

### Requirement: Audit findings go to the implementor
The workflow SHALL pass the audit's findings to the implementor.

#### Scenario: Audit has findings
- **WHEN** the audit lists findings
- **THEN** the implementor resolves them in its own session and the text of the findings reaches that step

#### Scenario: Audit has no findings
- **WHEN** the audit answers `No findings.`
- **THEN** the implementor changes nothing

#### Scenario: Implementor disputes an audit finding
- **WHEN** the implementor holds that an audit finding is not a violation
- **THEN** it does not fix it, and records the finding as the auditor gave it, the requirement and its reason in the run's `dispute-log.md`

### Requirement: Evidence is checked again after the findings are resolved
After the findings are resolved, the workflow SHALL check the evidence again.

#### Scenario: Recheck runs
- **WHEN** the implementor has resolved the findings
- **THEN** the evidence check runs with the findings as input

### Requirement: Only a named row may change its planned cells
The workflow SHALL allow a planned row's planned cells to change only where a finding names that row's ID.

#### Scenario: Finding names the row
- **WHEN** a finding names row `CHECK-2` and the implementor changes `CHECK-2`'s planned cells
- **THEN** the evidence check does not report `CHECK-2`

#### Scenario: No finding names the row
- **WHEN** a planned row changed and no finding names its ID
- **THEN** the check reports the row as changed

#### Scenario: Rows may be added after an audit
- **WHEN** a finding asks for a new row and the implementor adds it
- **THEN** the check does not report the added row

### Requirement: A recorded block stops the run
When an implementor step or the completion judge writes `implementation-blocked.md`, the workflow SHALL fail the next check with the recorded question.

#### Scenario: Implementor records a block
- **WHEN** `implementation-blocked.md` exists after the checklist step, an implement turn, a continue pass, the judge or the resolve-findings step
- **THEN** the check fails, prints the file, and says to update the definition and start a new run

### Requirement: Worktree is clean and committed before verification
Before the session report, the workflow SHALL check that no tracked file has uncommitted changes, and that the implementation left a commit, with one repair for each.

#### Scenario: Tracked file is uncommitted
- **WHEN** a tracked file has uncommitted changes after the audit is resolved
- **THEN** the check fails with the status lines and one repair runs, and a second failure fails the run

### Requirement: Implementor writes a session report
The workflow SHALL have the implementor write its session report to `session-report.md` in the artifacts folder.

#### Scenario: Report lists unverified rows and decisions
- **WHEN** the session report step runs
- **THEN** its prompt requires every row that is not verified and every decision in the run's `decision-log.md`, and the report is written to the fixed file

### Requirement: Autonomous sessions are told to finish
Each agent session that starts fresh SHALL begin its prompt with an instruction that no human is present and the task must be completed.

#### Scenario: Fresh node prompt
- **WHEN** a node with a fresh context runs
- **THEN** its resolved prompt starts with the autonomy preamble

### Requirement: Verification is part of the implement workflow
After the session report, the workflow SHALL itself run the review, the clean-worktree check, the draft pull request, the acceptance rounds, the logs, the archive, finalize and the review package.

#### Scenario: Steps after the session report
- **WHEN** the session report is written
- **THEN** the same workflow runs the review, the clean-worktree check, the draft pull request, the acceptance rounds, the logs, the archive, finalize and the review package, with no included verification workflow

### Requirement: The repair before the pull request continues the implementor's session
The clean-worktree repair before the pull request SHALL continue the implementor's session from the session report. The draft pull request step SHALL start a fresh session.

#### Scenario: Pull request step
- **WHEN** the draft pull request step runs
- **THEN** it starts a fresh session, and writes the pull request from the change folder and the branch's commits

#### Scenario: Repair before the pull request
- **WHEN** the clean-worktree check before the pull request fails
- **THEN** its repair continues the session that wrote the session report

### Requirement: The implement turn ends with a record
The implementor SHALL end each implement turn and each continue pass by writing either a completion record, which says what is complete and where its evidence is, or a blocked record, which says why only a person can unblock the work and the decision needed.

#### Scenario: Implementor finishes
- **WHEN** the implementor believes the change is done
- **THEN** it writes the completion record, and the completion check runs

#### Scenario: Implementor is blocked
- **WHEN** only a person can unblock the work
- **THEN** the implementor writes the blocked record, and the run stops

### Requirement: A completion check decides whether the implementation is done
After each implement turn, continue pass and record fix, a script SHALL check that the checklist passes the evidence check, that the completion record exists and is not empty, that the implementation made a commit of its own since it started, and that every checklist row is `verified`.

#### Scenario: Implementation is complete
- **WHEN** all four checks pass
- **THEN** the completion loop ends, no judge runs, and the audit starts

#### Scenario: Implementation is not complete
- **WHEN** any of the four checks fails
- **THEN** the check lists each problem, and the judge decides why

#### Scenario: Judge commits do not count
- **WHEN** the only commits since the implementation started are the judge's record fixes
- **THEN** the check reports that the implementation made no commit

### Requirement: A judge decides why the implementation is not complete
When the completion check fails, an inspection-only judge on `@tester`, in a fresh session, SHALL give one verdict: `blocked`, `continue`, `fix-record` or `complete`. It SHALL read the check's problems, the checklist, the saved evidence, the git history since the implementation started, the implementor's last response, the test plan and the record of live runs, and lean toward `continue` when unsure.

#### Scenario: Only a person can unblock the work
- **WHEN** the judge's verdict is `blocked`
- **THEN** the judge has written the blocked record, and the run stops

#### Scenario: Work remains
- **WHEN** the judge's verdict is `continue` with a list of remaining work
- **THEN** the implementor continues in its own session with that list and ends the pass with a record

#### Scenario: Planned live test never tried
- **WHEN** a row is `not verified` only because its live test was never tried, the plan allows an automated run, and CI does not run the test
- **THEN** the judge's verdict is `continue`, naming the test

#### Scenario: Live test cannot run
- **WHEN** a row says its live test needs a service the run does not have
- **THEN** the judge does not name another attempt as remaining work

#### Scenario: Record is incomplete
- **WHEN** the judge's verdict is `fix-record`
- **THEN** the judge has changed only the checklist's Code, Evidence and Status cells or written the completion record, has committed only the checklist, and the completion check runs again

#### Scenario: Only reasoned gaps remain
- **WHEN** the judge's verdict is `complete`, and the completion check found that every other part passed and every row that is not `verified` is `not verified` with a reason
- **THEN** the completion loop ends and the audit starts

### Requirement: The completion loop is bounded
The workflow SHALL allow at most three continue passes and at most two `fix-record` verdicts in a row, and SHALL fail the run when the judge gives an invalid verdict or a continue pass makes no progress.

#### Scenario: Continue passes run out
- **WHEN** the judge gives a fourth `continue` verdict
- **THEN** the run fails and lists the work that remains

#### Scenario: Record cannot be fixed
- **WHEN** the judge gives a third `fix-record` verdict in a row
- **THEN** the run fails saying the record could not be fixed

#### Scenario: Continue pass makes no progress
- **WHEN** a continue pass adds no commit and changes no checklist row
- **THEN** the run fails saying the implementation stalled

#### Scenario: Verdict is invalid
- **WHEN** the verdict is missing, malformed or unknown, a `continue` verdict lists no remaining work, a `blocked` verdict has no blocked record, or a `complete` verdict lacks the completion check's agreement
- **THEN** the run fails saying the judge returned no valid verdict

### Requirement: The OpenSpec definition is validated before the implementor starts
The workflow SHALL validate the approved OpenSpec change definition before the implementor starts. Whether the change needs specs SHALL be decided by the OpenSpec validator alone, so a change that declares `skip_specs: true` needs none. The proposal, design and test plan SHALL each be non-empty.

#### Scenario: Valid definition passes without a repair
- **WHEN** the definition has a non-empty proposal, design and test plan, and the OpenSpec validator accepts it
- **THEN** the definition check passes and no repair agent runs

#### Scenario: OpenSpec change is also validated by the OpenSpec CLI
- **WHEN** `openspec validate --type change <name>` fails
- **THEN** the definition check fails and the CLI's output is reported as the problem

#### Scenario: A change that declares no spec changes passes without specs
- **WHEN** the change declares `skip_specs: true`, has no spec file, and has a non-empty proposal, design and test plan
- **THEN** the definition check passes and no repair agent runs

#### Scenario: A change without the marker and without specs fails
- **WHEN** the change does not declare `skip_specs` and has no spec
- **THEN** the definition check fails with the validator's output as the problem

### Requirement: The workflow commits the change's definition
The workflow SHALL commit the change's definition in `openspec/changes/<name>`.

#### Scenario: OpenSpec definition is committed
- **WHEN** the change folder has uncommitted files
- **THEN** the workflow commits that folder, plus a new `openspec/config.yaml` if there is one, with a message naming the change

#### Scenario: Definition is already committed
- **WHEN** the change folder has no staged, unstaged or untracked files and is in `HEAD`
- **THEN** the workflow commits nothing and the step passes

### Requirement: The worktree is clean before implementation
The workflow SHALL require that no tracked file has uncommitted changes before implementation starts.

#### Scenario: Worktree is clean
- **WHEN** no tracked file has uncommitted changes after the definition is committed
- **THEN** the check passes and the checklist step starts

#### Scenario: Tracked file is dirty
- **WHEN** a tracked file has uncommitted changes when implementation is about to start
- **THEN** the run fails telling the operator to commit or remove them

### Requirement: The change is reviewed after the session report
After the session report, the workflow SHALL run the review before the clean-worktree check that precedes the pull request.

#### Scenario: Review follows the session report
- **WHEN** the session report is written
- **THEN** the review runs, and the clean-worktree check before the pull request follows it

#### Scenario: Review is off
- **WHEN** `review_strategy` is `none`
- **THEN** the clean-worktree check before the pull request follows the session report directly

### Requirement: Checklist rows use CHECK codes
The implementor SHALL number checklist rows `CHECK-1`, `CHECK-2` and so on, with no zero padding. The workflow SHALL still read a checklist whose rows use the old `I-n` codes.

#### Scenario: New checklist
- **WHEN** the implementor writes a checklist
- **THEN** its rows are numbered `CHECK-1`, `CHECK-2` and so on

#### Scenario: Old checklist
- **WHEN** a checklist's rows use `I-n` codes
- **THEN** the checks read them as they do `CHECK-n` rows

### Requirement: Every step that changes code reruns the checks it affects
After implementation, each step that changes code SHALL rerun the check of each checklist row its change affects, one command per check with a 10-minute limit, and update the row's status and evidence. This covers the audit fix, the review fix, the acceptance fix, the CI fix and the feedback fix. For a check a CI suite runs, the step SHALL either rerun it or mark the row `not verified`, saying CI covers it. No step's time limit for other checks SHALL stop a live test: it SHALL get the time it needs, cleanup included.

#### Scenario: Review fix touches an integration test outside CI
- **WHEN** a review fix changes code that an integration test no CI suite runs covers
- **THEN** the fix reruns that test and records the new result and evidence on its row

#### Scenario: Acceptance fix touches a unit-tested function
- **WHEN** an acceptance fix changes a function a checklist row's unit test covers
- **THEN** the fix reruns that unit test and updates the row

#### Scenario: Check left to CI
- **WHEN** a CI fix changes code that a test in the CI suite covers
- **THEN** the fix either reruns that test or leaves its row `not verified`, saying CI covers it

#### Scenario: Check runs too long
- **WHEN** a rerun check that is not a live test is still running after 10 minutes
- **THEN** the step stops it and leaves the row `not verified`, saying it timed out

#### Scenario: Live test takes longer
- **WHEN** a live test takes 20 minutes, and stopping it early would leave its outside change behind
- **THEN** the step lets it finish and clean up, and records its result

#### Scenario: Rerun check fails
- **WHEN** a check the step reruns fails
- **THEN** the step fixes the cause and reruns the check, or marks the row `failed` and says what fails

### Requirement: A row is verified only when every check it names has passed
A checklist row SHALL be `verified` only when every check it names has passed for the current code and the row cites each one's saved output. Until then it SHALL be `failed` or `not verified`, saying which check is missing. The audit SHALL report a `verified` row that lacks passing output for a check it names.

#### Scenario: Local half passed
- **WHEN** a row names a unit test and a live test, and only the unit test has run
- **THEN** the row is `not verified`, and its evidence says the live test has not run

#### Scenario: Fix changes code under both checks
- **WHEN** a fix changes code that a verified row's unit test and live test both cover, the unit test passes again, and the live test has no run left
- **THEN** the row is `not verified`, saying the live test's allowance was used up

#### Scenario: Audit finds a half-verified row
- **WHEN** a `verified` row names two tests and cites output for only one
- **THEN** the audit reports the row and names the test without output

### Requirement: Evidence from running an agent matches ordinary use
A step that runs an agent to verify a checklist row or answer review feedback SHALL follow the rules acceptance follows for a check that runs an agent. That includes repeating a badly run check once before the step ends. An inconclusive check SHALL NOT verify the row, and the step SHALL NOT report it as passed. The row or the response SHALL name anything the step added, removed or changed for the tested agent. This SHALL NOT affect a row checked another way, such as by reading.

#### Scenario: Person asks for agent checks in review feedback
- **WHEN** the person asks on the review page for five checks of which skill an agent picks, and the feedback step makes them
- **THEN** each tested agent gets only the plain request and its usual tools in a throwaway copy, and the step stops each one from outside at its first choice

#### Scenario: Feedback step gave the answer away
- **WHEN** the feedback step added instructions that told the tested agents what to notice, and the one repeat of each check was inconclusive too or could not be made
- **THEN** the rows stay `not verified`, and the response says the checks were inconclusive and what was added

#### Scenario: Prompt rule checked by reading
- **WHEN** a row says it is checked by reading a prompt
- **THEN** reading it can verify the row, and no agent has to run

#### Scenario: Repeat settles the check
- **WHEN** the feedback step's first session was inconclusive because of an added hint, and the repeat without the hint shows the behavior
- **THEN** the repeat's record is the row's evidence, and the response says in plain words that the first try was discarded and why

### Requirement: Planned rows do not ask for a CI result
A planned checklist row SHALL name the test, the command, or what will be checked by reading to verify its behavior, and SHALL NOT ask for a result from the pull request's CI, which does not exist until the pull request opens. When a test or command runs locally, the local result SHALL be the row's evidence.

#### Scenario: Test plan asks for local and CI results
- **WHEN** the test plan says the existing server tests must pass locally and in CI
- **THEN** the row's check is the local test run, and a passing local run is enough to mark the row `verified`

#### Scenario: Test that only CI runs
- **WHEN** a planned test does not fit the local time limits, or is a live test the plan has CI run
- **THEN** the row names the test, and the implementor marks it `not verified` and names its CI coverage

### Requirement: A CI result is not remaining implementation work
The completion judge SHALL NOT name a pull request, a push or a CI result as remaining work. For a `not verified` row, a check with named CI coverage SHALL NOT hold up the verdict `complete` if it passed locally, it does not fit the local time limits, or the test plan assigns the live test to CI. The judge SHALL apply these conditions per check and still require each other eligible local check to pass. The existing live-test allowance and setup requirements SHALL continue to apply.

#### Scenario: Only the CI result is missing
- **WHEN** all work is done, and the only row that is not `verified` passed its local tests and waits for the CI job it names
- **THEN** the judge's verdict is `complete`, and the audit starts

#### Scenario: Local check was skipped
- **WHEN** a row is `not verified`, one of its tests is eligible to run locally and fits within the time limits, the test plan does not assign it to run live in CI, and the implementor left it to CI without running it
- **THEN** the judge's verdict is `continue`, naming the local test

#### Scenario: Other work remains
- **WHEN** one row waits only for CI and another row has unfinished work
- **THEN** the judge's verdict is `continue`, and the remaining work names only the unfinished work

### Requirement: Checks that compare with a branch use the target branch
A check that compares the work with a branch SHALL compare with the target branch: the base the run last recorded for its pull request, or, before the pull request opens, the run's base branch. This SHALL hold when the repository's general instructions name another branch. A check that the approved definition makes about another branch on purpose SHALL stay as defined.

#### Scenario: Version check copied from the repository's instructions
- **WHEN** a run's base branch is `integration`, and the repository's instructions say to compare the version with `main`
- **THEN** the checklist row compares the version with `integration`

#### Scenario: Base branch is the default
- **WHEN** a run's base branch is `main`, and the repository's instructions say to compare the version with `main`
- **THEN** the checklist row compares the version with `main`

#### Scenario: Pull request has another base than the run
- **WHEN** the run's base branch is `main`, and the pull request the run recorded has the base `integration`
- **THEN** a version check that an acceptance fix reruns compares with `integration`

#### Scenario: Definition compares with another branch on purpose
- **WHEN** a run's base branch is `integration`, and the approved test plan says the export format must match the one on `release`
- **THEN** the checklist row compares the export format with `release`

### Requirement: A row planned with another branch is checked against the target branch
When a planned checklist row compares with a branch it should not, the implementor SHALL run the check against the target branch, SHALL use that result as the row's evidence, and SHALL say so there. The planned cells SHALL stay as written. The completion judge and the audit SHALL accept that evidence. A pass against the wrong branch SHALL NOT verify the row, and the audit SHALL report a row verified that way.

#### Scenario: Planned row names the wrong branch
- **WHEN** a planned row compares the version with `main`, the run's base branch is `integration`, and the check passes against `integration`
- **THEN** the row is `verified`, its evidence says the check ran against `integration`, and its planned cells are unchanged

#### Scenario: Check fails against the target branch
- **WHEN** a planned row compares the version with `main`, the run's base branch is `integration`, and the check fails against `integration`
- **THEN** the implementor treats it as any failed check, and a pass against `main` does not verify the row

#### Scenario: Audit reads the row
- **WHEN** the audit finds a row that names `main`, with passing evidence against the run's base branch `integration`
- **THEN** the audit does not report the row for the branch it names

#### Scenario: Row verified against the wrong branch
- **WHEN** a row is `verified` with output from a comparison with `main`, the run's base branch is `integration`, and the definition does not ask for `main`
- **THEN** the audit reports the row

#### Scenario: Judge reads the row
- **WHEN** another row is `not verified` with a reason, so the judge runs, and it finds a row that names `main` with passing evidence against the run's base branch `integration`
- **THEN** the judge does not name a comparison with `main` as remaining work

### Requirement: No other branch is merged to make a check pass
A step SHALL NOT merge a branch other than the target branch into the work to make a check pass, and the audit SHALL NOT ask for such a merge. A merge the person asks for SHALL NOT be affected.

#### Scenario: Check fails because another branch moved on
- **WHEN** a version check fails only because `main` has a newer version, and the run's base branch is `integration`
- **THEN** no step merges `main` into the work, and the audit does not ask for it

#### Scenario: Person asks for the merge
- **WHEN** the person asks on the review page to merge `main` into a pull request against `integration`
- **THEN** the feedback round may merge it
