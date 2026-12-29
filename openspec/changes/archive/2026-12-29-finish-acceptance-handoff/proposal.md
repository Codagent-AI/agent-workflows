# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`.

When acceptance testing passes, the run should say so. Today a round can test everything, find no defect, and still end as "Acceptance didn't end ready", because the tester stumbles in the handoff step that follows the CI wait. The person then reads a false failure, or the run spends another round retesting the same commit.

Four recent runs each had such a round. Two causes showed up, twice together:

- **The tester decided that no CI means not ready (three rounds).** The pull requests had no CI checks. The CI wait reported `passed`, and the handoff prompt allows `READY` when CI is explicitly absent. But the prompt leaves the tester to work that out, and its CI line works against it. The line always carries the explanation of `not run` and the tester's earlier reason, even when the status is `passed`. One tester read `passed (not run means ...)` and concluded that CI did not run. That cost a further round of about 33 minutes on the same commit.
- **The tester ended the handoff without writing its files (three rounds).** It returned "not ready" and left `acceptance-handoff.md` and `acceptance-round-status.txt` unwritten. In one of these it took faulty evidence records, which it was meant to correct in that step, as a reason to stop. It had also saved its exploration log under the wrong name. The gate treats a missing file like a defect and sends the round to the implementor. The implementor cannot write the tester's files, so it changes nothing, and a fix that changes nothing ends the rounds.

Earlier changes gave the handoff more to do, such as correcting evidence records and accounting for every required check. None checked that the handoff was finished.

## What Changes

- The CI wait states in one plain sentence whether CI holds the round back, and why. The handoff receives that sentence in place of the bare status and the tester's earlier reason, and the CI report opens with the same sentence. A pull request with no checks and nothing else wrong gets "does not hold the round back". CI read for a commit that is no longer the head always holds it back.
- The handoff prompt says three things plainly:
  - The handoff and the round status are written in every round, ready or not. This replaces "report and stop" for pending CI.
  - A faulty evidence record is corrected or removed. It is not by itself a reason for the round to be not ready.
  - The current round's log is always `exploration-log.md`. The test prompt says this too.
- After the handoff, a check looks at what the tester must have written: the handoff and the exploration log are there and not empty, the log is not also saved under the round's number, and the round status is `NOT_READY` or `READY` with a full commit SHA. Unless the status is `NOT_READY`, the tested revision must name a full commit SHA too. If something is missing or in another form, the same tester session resumes once to finish. It is told what is missing and which evidence records are still faulty. The gate then runs as it does today, whatever the result.
- The retest in a feedback round gets the same sentence and the same check, since it uses the same handoff.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`:
  - The handoff is told whether CI holds the round back. This replaces passing it the status, or `not run` and the tester's reason.
  - The handoff and round status are written whatever the CI result, and a faulty evidence record alone does not make a round not ready.
  - A handoff that ends without its files is finished once by the same tester before the gate judges the round.
  - All of these also apply to a feedback round's retest.

## High-Level Approach

```
tester pass -> CI wait -> handoff -> files there? -- yes --------------------> gate
                                         |                                      ^
                                         no -> resume the tester once ----------+
```

- **CI sentence.** A small function in the CI report module turns the CI result (its status, whether any check appeared, and whether the head moved) into the sentence. The CI wait script returns it, and the acceptance and feedback blocks pass it to the handoff. When the wait was skipped, the handoff gets a fixed sentence saying the round is not ready because the tester reported so before CI. The tester still makes the judgments that need reading: a review bot that is still working, and comments that name a real defect.
- **Finishing step.** It follows the pack's usual shape of a check, then one agent step that runs only when the check fails. The check reuses the pack's standard check result. The agent step resumes the handoff's session with a short prompt shared by both blocks. There is no loop and no second check, because the gate already names any file still missing.
- **The tester keeps the verdict.** The finishing step asks for what is missing. It does not ask for `READY`, and it tells the tester to record only the commit it really tested. A tester that found a defect writes `NOT_READY`, and the round goes to a fix as today.
- **Why not let the gate or the implementor fill the gap.** A script cannot write an honest handoff, and an implementor that writes the tester's verdict would end the tester's independence.
- **Why not only fix the prompt.** One of the three unfinished handoffs had nothing to do with CI, so clearer CI wording alone would have left it.

Decided by default:

- A missing or misnamed exploration log also triggers the finishing step, since the gate refuses a round without it and only the tester can supply it.
- A missing tested revision does not trigger it when the tester wrote `NOT_READY`. The tester may not have tested any commit, and asking would invite a false record.
- Faulty evidence records alone do not trigger it. The review page already leaves them out and lists them.
- A tested revision that names another commit does not trigger it. Usually the tester did not test this commit, and asking again would invite it to stamp the new one.

## Out of Scope

- What makes a round ready. The gate's conditions stay the same.
- How long the CI wait lasts, how it decides that a pull request has no CI, and the finalize step's CI handling.
- More than one attempt to finish a handoff.
- Where a round goes when the tester's files are still missing after the finishing step. That stays as it is today.

## Impact

- `factory-workflows/archon/acceptance/acceptance.yaml` and `factory-workflows/archon/feedback/feedback.yaml`: handoff inputs, and one check and one tester step before each gate.
- `factory-workflows/archon/.shared/`: the CI report and acceptance modules, the CI wait script, one new script, the handoff and test prompts, and one new short prompt.
- Tests: cases in the existing bun tests, and dry-run fixtures. About 75 existing fixtures stub the CI wait and the handoff. They need the new sentence and a stub for the new check.
- `docs/workflow-reference.md` and the pack's `AGENTS.md`, where they describe the handoff.
- Cost: one short extra tester turn, only in a round whose handoff is unfinished. A run whose handoffs are complete gains one script step per round.
- No new setting, input, role or dependency. File names and the end state of a run stay the same.
