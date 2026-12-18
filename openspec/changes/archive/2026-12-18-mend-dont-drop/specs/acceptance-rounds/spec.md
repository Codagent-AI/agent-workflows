# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Rows still not verified are rechecked after the rounds
**Reason**: Each step that changes code now reruns the checks of the rows it affects, with their setup, so a row is current when that step ends. A recheck after the rounds ran after the tester had removed the setup the checks needed, and could not fix what it found.
**Migration**: None for users. A row a fix could not rerun stays `not verified` with its reason and shows on the review page as before. Anything that names the removed steps, `list-unverified` and `recheck-unverified`, must stop naming them.
