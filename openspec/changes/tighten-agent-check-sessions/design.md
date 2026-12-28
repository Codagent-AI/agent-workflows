# Design

## Context

See `proposal.md` for why. The change is for the Archon pack in `factory-workflows/archon/`. Paths below start there unless they start with `docs/` or `openspec/`.

Current state that shapes the approach:

- **`.shared/agent-checks.md` is the one home for these rules.** `.shared/commands/acceptance-test.md`, `.shared/verify-behavior.md` and `feedback/commands/address-feedback.md` point to it. Each adds only what an inconclusive check does in its own step.
- **`acceptance-test.md` knows two kinds of open check.** One that broken setup stopped is an impediment, and the round is not ready. One stopped by something outside the run's control stays open and does not hold the round back. A check the tester ran badly fits neither, so testers called it an impediment.
- **The gate trusts the tester.** It reads the round status line the tester wrote. Whether an open check holds a round back is decided only in the prompts.
- **The fix step works from the findings file.** It starts only when a round is not ready.
- **The review page already covers the rest.** `review-package/commands/rank-review.md` raises one Risk item for each check the plan asks for that is still open or was inconclusive.
- **Scratch is deleted.** The tester's scratch folder goes before the handoff, so a record left there is lost.
- **`$ARTIFACTS_DIR/evidence/` outlives every step.** The checklist steps save their output there. The evidence check looks only at files that a checklist row names, so more files do no harm.

## Goals / Non-Goals

**Goals:**

- The rules stay in `agent-checks.md`, and every prompt that touches one agrees with it.
- The document stays short enough to follow: about 400 words, up from about 180.
- Rules say what must hold and leave the command to the tester.

**Non-Goals:**

- A change to a script, workflow file, output format, setting or input.
- A record of agent sessions in a new format. The record is whatever full log the session's own CLI writes.

## Approach

### 1. `.shared/agent-checks.md`

Keep what it says about when a session is allowed, usual tools, the throwaway copy, stopping from outside, confirming that the agent could see what is checked, and reporting differences. Reorganize it in the order the tester works:

1. **Before the session.** When the check needs a planted fault, confirm that it shows in the throwaway copy. Running the one check that should fail is setup, even when it is a linter or a test. Choose the request. If a user would ask for the instructions by name and the check is whether an agent can follow them, name them. If the check is whether an agent finds or chooses them, or they apply without being asked for, give an ordinary request that does not mention them. Either way add no hints about what is expected.
2. **Starting it.** Start a new session that has none of this conversation, your findings or what you expect. A built-in tool for starting agents is fine only when it can start one without this conversation and leaves a full record that can be read. Otherwise run the agent's CLI as a command, in a mode that writes each message, command and output to a file.
3. **The record.** Save it in `$ARTIFACTS_DIR/evidence/` under a name that says which step and round, which check and which attempt, such as `acceptance-round-2-<check>-attempt-1`. Never write over an earlier one. When you answer the agent over several turns, keep every turn, in one file or in one for each turn. Name every session's record where this step reports its results, discarded sessions included. Search it for the moments that decide the check, and read those in full. There is no need to read the rest. Decide from what it shows, not from the agent's summary. The agent saving no evidence of its own is a finding only when the instructions being checked ask for it. Use safe inputs, as for any evidence. If the record exposes private data, delete it and do not count the check on it.
4. **When the result is inconclusive.** It is when the agent started with this conversation, your findings or expectations, when no record shows what happened, when the request gave the answer away or left out instructions it had to name, when a planted fault did not show, when what is checked was not available, or when another difference could have decided the result. Look for the session's record first, since the CLI may have kept one. If that does not settle it, correct the method and run the check once more before the step ends, if the plan's limits allow. Do not run it a third time. If it is still inconclusive, or no second session is allowed, it counts as not made: say what was wrong with each attempt. When a valid session shows the product misbehaving, that is the result. Do not run it again for a better one.

The closing paragraph on following the instructions yourself stays.

### 2. What an open check does to each step

| Step | File | Edit |
| --- | --- | --- |
| Acceptance round | `.shared/commands/acceptance-test.md`, "Required checks" | In the paragraph on open checks, add the third kind. An agent check still inconclusive after its repeat, or with no repeat allowed, only because of how it was run, stays open with the reason in the exploration log. It is not an impediment, goes in no findings file, and does not make the round not ready. |
| Acceptance round, log | same file, "Report" | For a check that ran an agent, name the record of every session, and say why any was discarded. |
| Acceptance round, suites | same file, "Out of scope" | Beside setup and builds, allow the one check that confirms a planted fault in a throwaway copy. |
| Acceptance round, setup | "Required checks" | No change. Setup that the run can fix is still an impediment. |
| Retest from the review page | same file, "Check methods" | Keep the sentence that leaves the retest not ready. Say "still inconclusive after its repeat, or with no repeat allowed". |
| Handoff | `.shared/commands/acceptance-handoff.md`, item 3 | Beside constraints the tester could not change, name a check still inconclusive after its repeat, or with no repeat allowed, with what was wrong with each attempt. The status rule needs no edit, because such a check is not an impediment. |
| Checklist row | `.shared/verify-behavior.md`, "Recording evidence" | An inconclusive result leaves the row `not verified` after the repeat, or when none is allowed. When the repeat settles it, the row cites the repeat's record and names the discarded one. |
| Review feedback | `feedback/commands/address-feedback.md` | The response is `declined` with the reason after the repeat, or when none is allowed. When the repeat settles it, the one-line note says in plain words that the first try was discarded and why. File names go in the checklist row, or in the saved record's own name when there is no row, because the page shows the note to the person. |

A later round that runs for another reason still makes open checks, by the existing rule. It may make this one again, with one repeat of its own. The exploration log of the earlier round tells it what went wrong.

### 3. Documents

- `AGENTS.md`: the `evidence/` row of the run files table also names the records of agent sessions, and the tester as a writer.
- `docs/workflow-reference.md`: the same row in its table of files.
- `docs/implementing-a-change.md`, step 10: add that a check which runs an agent is repeated once when it was run badly, and that one still unclear is shown on the review page and does not cost a round.

Before finishing, search the pack and `docs/` for each rule once more and fix any file that still says otherwise.

## Decisions

- **Wording before a command.** A command that starts and records a session would make two of the rules mechanical. It would also need a change to the engine and a contract for every CLI. The instructions have never said that a session must start without the tester's conversation or that its record must be kept, and 8 of the 12 sessions seen did start clean. So the wording goes first. `proposal.md` says what would show that it was not enough.
- **An open check does not hold the round back.** The alternative is to leave the round not ready, as testers did. The fix step cannot repair how the tester ran a check, so that costs a fix, a push, CI and a new round for another try at the same thing. The page shows the gap either way, as a Risk item, and the person can ask in their feedback for the check to be made. The feedback step then runs it by these same rules. The page's own Retest does not cover it, because Retest reruns journeys that a late commit touches. A run without a review page shows the gap only in the handoff and the exploration log.
- **Records go in `evidence/`, not in the command recorder's folder.** The recorder keeps output for the review page, needs a short excerpt for each entry, and warns against long logs. A tester may still record a short command that shows the deciding lines of a session's record.
- **All steps repeat, not only acceptance.** A badly run check in the feedback step costs the person a review round. One rule for all of them also keeps the shared document free of special cases.

## Risks / Trade-offs

- [A tester calls a real defect a badly run check, and the round ends ready] → The repeat rule covers only faults in the method, and the log must say what was wrong with each attempt. The check is still shown to the person as not made.
- [A required check ends unmade more easily than before] → It gets two attempts in the round, which is as many as two rounds gave it before, and the page raises it.
- [The tester still starts an agent with its own conversation] → The rule now makes that check inconclusive. A prompt cannot force it. `proposal.md` names the next step.
- [Full records are large or hold private data] → They stay in the run's artifacts, which are not committed or published. The tester searches them instead of reading them whole, uses safe inputs, and deletes one that exposes private data.
- [A longer shared document is followed less well] → It stays near 400 words and in working order.

## Migration Plan

None. A run picks up the new wording when it starts from a pack that has it. Reverting the change restores the old rules.

## Declined findings

From the review of the proposal:

- **Build a command that starts and records a session now, instead of changing the wording.** One reviewer preferred this. See "Wording before a command" above.
- **Change the fix step so that it writes no retest note for such a check.** The fix step works from the tester's findings. A check left open this way is no longer reported there, so the fix step has nothing to act on.
