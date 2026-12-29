# Design

## Context

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are relative to that folder. See `proposal.md` for why, and the `acceptance-rounds` spec delta for the required behavior.

What shapes the design:

- The acceptance block and the feedback block each run a tester, a CI wait, an evidence check, a handoff and the gate. They share the handoff prompt and the scripts, and each wires its own nodes.
- The gate reads files only. Nothing reads the handoff's returned `ready` and `reason`.
- `wait-ci` already knows the CI status, whether checks appeared and whether the head moved.
- The CI report renderer also serves finalize, where nothing is a round.
- An `if_skipped` fallback is literal text. It cannot hold another node's output.
- A node that resumes a named session continues it with the turns of the nodes before it.

## Goals / Non-Goals

**Goals:**

- The tester never has to work out from raw fields what a CI result means for the round.
- A handoff that ended early gets finished by the session that has the context, once.
- No new state, setting, loop or failure path.

**Non-Goals:**

- Changing the gate, the CI wait, or what finalize reports.
- Judging the content of the handoff. The check looks only at whether the files are there and the status has a valid form.

## Approach

### CI statement

`.shared/lib/ci-report.ts` gains one pure function that takes a CI result and returns one or two sentences. The first match wins:

| CI result | Statement says |
| --- | --- |
| `failed` | CI holds the round back: a check failed, a review blocks the pull request, or it conflicts with its base. The report says which. |
| `error` | CI holds the round back: its result could not be read. |
| `comments` | CI holds the round back: the pull request has comments to deal with. |
| `pending` | CI holds the round back: it had not finished when the wait ended. |
| `passed`, head moved | CI holds the round back: it was read for a commit that is no longer the head. |
| `passed`, no checks | The pull request has no CI checks. This does not hold the round back. Record in the handoff that there is no CI coverage. |
| `passed`, with checks | CI passed and does not hold the round back. |

`wait-ci` writes the statement as the first line of `ci/round-<n>.md`, above the rendered report, and returns it as a new required output field, `effect`. The renderer itself stays as it is, so finalize's reports do not change.

Both blocks pass the statement to the handoff as `ci_effect`, which replaces `ci_status` and `ci_reason`. When the wait was skipped, the fallback says that CI was not awaited because the tester reported the change not ready before it, so the round is not ready. The tester has its own reason in its session and records it in the handoff.

### Prompts

`.shared/commands/acceptance-handoff.md`:

- Shows the CI statement as given, and says to take it as the CI result for this round. Two judgments stay with the tester: a review bot that is still working makes CI unfinished, and a comment or review body that names a confirmed defect is a finding.
- Says that the handoff and round status are written in every round, whatever the result. "On `pending`, report and stop" becomes: name what is still running, and write the handoff and `NOT_READY`.
- Says that a faulty evidence record is corrected or removed, and is not by itself a reason for `NOT_READY`.
- Keeps the rule that skipped, neutral, cancelled and timed-out checks are reported as what they are. It says this affects how they are described, not the CI statement.

`.shared/commands/acceptance-test.md` says that the current round's log is always `exploration-log.md`, that the workflow makes the numbered copies, and that the tested revision is the full 40-character SHA.

### Finishing step

```
acceptance-handoff -> check-handoff -> finish-handoff -> acceptance-gate
                          |            (only when not ok)      ^
                          +------------------------------------+
```

- **`check-handoff`** is a script node with one shared script in `.shared/scripts/`. It takes the round number and returns the standard check result, `ok` and `problems`. It never fails the run. A library function beside the gate's conditions looks at four things:
  - `acceptance-handoff.md` is there and not empty;
  - `exploration-log.md` is there and not empty, and there is no log under the current round's number. A log under that number can only come from the tester, since the workflow numbers a round's log when the next round starts. If it stayed, the next round would not move the current log away, and the old log could pass as the new round's;
  - the last line of `acceptance-round-status.txt` is `NOT_READY` or `READY` and a 40-character SHA;
  - the last line of `acceptance-tested-revision.txt` is a 40-character SHA. This is skipped when the status is `NOT_READY`.
- When one of these fails, `problems` also lists the round's evidence records that are still faulty, read the way the evidence check reads them. Faulty records alone leave `ok` true.
- **`finish-handoff`** is a tester node that runs only when `ok` is false. It resumes the handoff's session, with the tester role and the tester's result schema, so the session's prompt cache is kept. Its short prompt, `.shared/commands/finish-handoff.md`, gives the problems. It tells the tester to finish the handoff by the instructions it already has, to write each missing file, to keep one log, named `exploration-log.md`, to record as tested only a commit it tested, and to decide `READY` or `NOT_READY` itself.
- **The gate** depends on both nodes and gets the pack's `none_failed_min_one_success` trigger rule, so it runs when the finishing step was skipped and does not run when it failed. Its script is not changed.

The feedback block gets the same two nodes, `check-retest-handoff` and `finish-retest-handoff`, between `handoff-retest` and `gate-retest`, under the block's existing retest condition.

### Failure behavior

- The finishing step ends and something is still missing: the gate reports it and the round goes on as today.
- The finishing step itself fails, such as on a provider error: the run fails as it does when the handoff fails, and a resume retries it.
- A run paused before this change resumes from the workflow it captured, so the new nodes do not reach it.

## Decisions

- **A check and one conditional resume, not a loop.** This is the pack's usual shape, and dry-run fixtures cover it. A loop's exit is not covered by them. A second attempt has little to offer when the first did not work.
- **The tester keeps writing the round status.** A script could write it from the returned `ready` value. That would remove one file from the tester's work but not the finishing step, since only the tester can write the handoff and the log. It would also change what the gate reads.
- **The check runs after the handoff only.** The evidence check could also flag a missing log or tested revision before the handoff. That would save a short turn in a rare case, at the price of a second place that checks the same files. The clearer prompt covers most of it.
- **Faulty records alone do not resume the tester.** The review page leaves them out and lists them, by design.
- **`NOT_READY` without a tested revision does not resume the tester.** A tester that could not start the product has no commit to name, and a check that demands one would push it to stamp the head. The cost: if it did test and forgot the file, and the fix changes nothing, one more round runs, as today.
- **`READY` with a tested revision that names another commit does not resume the tester.** This has not been seen, and asking about it risks a false record. The gate still refuses the round.
- **The statement goes in `wait-ci`, not in the renderer.** The renderer also serves finalize, where "the round" means nothing.
- **`effect` is a required output field.** An optional field would let a missing statement through unnoticed. The cost is an edit to each fixture that stubs the CI wait, and those need a stub for the new check anyway.

## Risks / Trade-offs

- [The resumed tester repeats its mistake] → One attempt, then the gate reports the missing file as today. The run is no worse off than before.
- [The finishing step pushes a tester toward `READY`] → The prompt asks only for what is missing and names `NOT_READY` as an equal answer. The gate still checks the tested revision, the status and the worktree at the current head.
- [About 75 fixtures change] → The edits are mechanical: one field and one stub each. The fixture run catches any that were missed.
- [The CI statement and a tester's own reading of a review bot disagree] → The prompt names this exception, as it does today.

## Verification

- Bun tests for each row of the CI statement table, for the statement in the report and in the script's output, for each condition of the handoff check, and for the faulty records in its problems.
- Bun tests for the wiring in both blocks: the statement input and its fallback, the resumed session, the role and schema, and the gate's dependencies.
- Dry-run fixtures for a finished and an unfinished handoff in an acceptance round and in a retest.
- No test reads the prompts.
- `docs/workflow-reference.md` and `AGENTS.md` say that an unfinished handoff is finished once before the gate.
