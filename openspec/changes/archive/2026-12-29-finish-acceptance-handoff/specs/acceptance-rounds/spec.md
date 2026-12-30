# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
