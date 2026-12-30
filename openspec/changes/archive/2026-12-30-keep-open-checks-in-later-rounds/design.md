# Design

## Context

See proposal.md for the motivation. All paths below are under `factory-workflows/archon/` unless they start with `docs/`.

Two workflow steps run the command `.shared/commands/acceptance-test.md`:

- `acceptance-test` in `acceptance/acceptance.yaml`, once per acceptance round. It passes `journeys: ""`.
- `retest-journeys` in `feedback/feedback.yaml`, when the person chose Retest. It passes the chosen journeys, and empty `own_changes` and `scope_reason`.

The command opens with a condition on `journeys`. It repeats the review retest's exceptions in its sections on check methods, required checks and the report. `acceptance-handoff.md`, which continues the same session, repeats one more. An ordinary tester reads all of them, next to a file whose name contains "retest".

Archon substitutes a value inside a longer text in a step's `with:` input, and its dry-run fixtures resolve inputs with the same code. This was tried on the retest step with the pack's fixtures.

## Goals / Non-Goals

**Goals:**

- An ordinary tester reads nothing about review retests.
- Each rule that applies to one kind of round is written once, in the step that starts that kind of round.
- A later round sees its open checks before it sees the latest fix.

**Non-Goals:**

- New scripts, settings, run files or workflow steps.
- Changing how the gate, the CI wait or the review page work.

## Approach

**One input replaces another.** The command's `journeys` input becomes `round_scope`, a short text each caller writes in its workflow file. The command shows it at the top, after the autonomy preamble, as what this round covers. It then follows the rest of the command within that scope.

| Caller | What `round_scope` says |
|---|---|
| `acceptance-test` | This is an ordinary acceptance round. It covers every required check that is still open or that a change reopened, the earlier findings, anything the fix step's retest note names, and further exploration. The note adds work and never limits the round. |
| `retest-journeys` | This is a review retest the person asked for. Run only these journeys, with fresh evidence, and report failures without fixing them. The sections on required checks and additional exploration do not apply. Open required checks do not affect readiness. An agent check of one of these journeys that is still inconclusive after its repeat, or with no repeat allowed, leaves the retest not ready. The log and the handoff account only for these journeys. Then the journeys, from `$INPUTS.journeys`. |

The wording is the implementor's to improve. What each text covers is not.

**The command, `acceptance-test.md`:**

- The opening condition goes, and so does every other mention of a review retest or selected journeys. The exceptions they held are in the retest step's `round_scope`.
- The input list names the earlier rounds' `exploration-log-round-<n>.md` files, `acceptance-findings.md` and `acceptance-retest-reason.txt`.
- The paragraph that sizes a later round from the revisions since the last tested one moves into "Size additional exploration", with `scope_reason` and `own_changes`. It sits before "Required checks" today. The rule on defects from the base branch stays in the general part. The retest's scope then excludes the moved text with the rest of that section.
- In a later round, the tester first lists the open and reopened required checks from the approved artifacts and the earlier logs, in `exploration-plan.md`. Only then does it size additional exploration from the revisions since the last tested one. "Zero additional steps" is about additional exploration only.
- The rule for `ready` gains a condition. In an ordinary round, `ready` is true only when every required check is made, still holds from an earlier round, or is open for one of the two accepted reasons. The tester makes a check it can make before it ends the step. If it ends with one still open for another reason, `ready` is false, the reason names the check, and the tester records it in `acceptance-findings.md` as an impediment, because the fix step reads that file and not the reason.
- The report section asks the log to say which kind of round it was.
- The live-run rule says the total covers all rounds, without naming retests.
- The suite ban is stated by purpose, once, in "Out of scope". Other places that mention the ban agree with it.

**The handoff, `acceptance-handoff.md`:**

- The two mentions of review retests go. The handoff covers what the round's scope covers.
- The round status rule gains two conditions. The round did what its scope asks. In an ordinary round, no required check is open without an accepted reason. The allowances for a check that still holds from an earlier round, or that was inconclusive, are about required checks only. They do not loosen a retest, whose scope asks for fresh evidence and is not ready when an agent check is inconclusive.

`finish-handoff.md` stays as it is. It tells the same session to decide from its testing and the handoff instructions.

**Data flow.** `start-round` gives the retest's journeys, as JSON, to the feedback block, which places them inside `round_scope`. Nothing parses that text. The tester reads it.

**Failure behavior.** A tester that reports not ready because of an open check goes to the fix step, as with any other reason. The fix step does not get the tester's reason and is told not to audit its log, so the open check has to be in the findings file. The fix step can then name it in the retest note, as its instructions already allow for a retest that needs no product change, and the next round makes it. If it writes no note and changes nothing, the rounds end as not converged and the review page shows it.

**Docs.** `docs/implementing-a-change.md` (step 10) and `docs/workflow-reference.md` (the acceptance gate section) say that a later round makes every open check whatever the retest note says, and that a round with an unexplained open check is not ready. The row for `acceptance-retest-reason.txt` in the pack's `AGENTS.md` says that the note adds to the round.

## Decisions

- **The scope is text, not a mode name.** A mode name such as `ordinary` would need the command to explain both modes, which puts the exception back in front of every tester.
- **The exceptions live in a workflow file.** Prompts usually sit in command files. This text is a few lines, belongs to one step, and has to be out of the shared command to do its job. A separate command file for the retest would copy or indirectly load the rest of the tester's instructions.
- **The readiness condition is in both the test step and the handoff.** The test step is where the tester can still make the check, and its answer decides whether the run waits for CI. The handoff writes the status the gate reads.
- **The accepted reasons do not change.** They are the ones `acceptance-rounds` already allows in the handoff.

## Testing

- The `feedback-retest` fixture asserts that the journey data reaches the retest step inside its new input. Archon takes one expected text per step, so this replaces that fixture's recorder assertion for the step. The `feedback-retest-unfinished` fixture still makes the recorder assertion. The data is set by the fixture, so this tests the wiring and not the wording. The other fixtures that reach either step run with the renamed input.
- No test reads the prompts, the scope texts or the docs. People review them.
- `bun run test:fixtures`, `bun test tests/` and `bun run lint` pass.

## Declined review findings

- **Split the tester's prompt into two commands and a shared guide.** The aim is met by moving the exception into the review retest's own input. The split would be a larger rewrite with a new way to miss a rule.
- **Clarify the suite ban in the define plugin's test plan step and in triage.** No plan has left out a check for this reason. The plan in the run the proposal describes asked for the check, and the tester skipped it.
- **Add the open-check rule to `finish-handoff.md`.** It already points to the handoff instructions, which carry the rule.

## Risks / Trade-offs

- [The tester still drops open checks after being told the scope] → The review page raises a required check that was not made. The proposal says to move to a stronger tester model next.
- [Later rounds take longer and cost more] → Expected. They stop skipping work the person approved.
- [A tester reports not ready over a check it could have made, and the fix step has nothing to do] → The rule tells it to make the check first. At worst the rounds end not converged and the person sees why.
- [A tester uses the purpose rule to run the project's suite] → The ban on running suites to check the change stays, and only the product or the instructions under test can call for one.
- [An exception is lost when the text moves] → Acceptance compares the retest step's old and new instructions.

## Migration Plan

A run keeps the workflow files it started with, so runs in progress are not affected. To roll back, revert the change.
