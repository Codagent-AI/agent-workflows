# Proposal

## Why

This change is for the Archon pack, in `factory-workflows/archon/`.

A person who reads the acceptance evidence should be able to trust what it says, and a round should not miss a problem that was in front of the tester. Five issues show where that fails:

- **#174:** the tester said it had predicted results it had already seen. It is told to predict first, but not to save the prediction, so nobody can tell.
- **#172:** the test plan asked for a result made without the expected answer. The tester had already read the answer, because it must read every approved document in full. #159 added that rule with no exception.
- **#112:** the tester saved output that told the user something false and reported no defect. Its checks covered what the product did, not whether what it said was true.
- **#118:** a live trial's own run had failed checks that a fallback covered up. The tester did not report them. The other half of #118, the overwritten log, is already fixed.
- **#157:** the tester ran a tool with usage reporting on when only local effects were allowed. The fix step then asked for a retest that could not show whether anything had been sent.

For #112, #118 and #157 the instructions leave the case out. For #172 they require the wrong thing. For #174 they ask for a prediction but never for a saved one, and they treat a step without one as a bad sign, which invites a prediction written afterwards.

Wording can close these gaps. It cannot make a tester follow every rule. If later runs show the tester ignoring a rule it read, the next step is to shorten its instructions or change its model tier, not to add more wording.

## What Changes

- **Predictions (#174):** the tester saves a prediction in the exploration log before it runs the command that shows the result, so it writes the log as it goes. When it has already seen the result, it reports a comparison, and that is an acceptable record.
- **Held-back answers (#172):** the tester reads the test plan first. When the plan asks for a result made without the expected answer, the tester leaves the whole file that holds the answer unread, and does not fetch the real result, until it has saved its own. If it saw the answer first, the check is not made. The log and handoff say so, and that alone does not hold an ordinary round back. A retest the person asked for is not ready in that case.
- **What the user is told (#112):** when a check shows the user text about what the product did, will do or offers, the tester compares it with what happens. A false statement is a defect.
- **Problems inside a trial's run (#118):** after a trial that runs a workflow, the tester looks at that run's failed steps, repairs and fallbacks, even when the run passed. It records them in the exploration log. One is a product finding only when it meets the usual standard for a defect, so an expected recovery is an observation.
- **Usage reporting (#157):** when only local effects are allowed, the tester turns off a tool's usage reporting and update checks before its first call to the tool. If a tool may have sent a usage report anyway, the tester records it in the log and handoff, and that alone does not hold the round back.
- **Retests (#157):** the acceptance fix does not ask for a repeat to settle something about a past run that a repeat cannot show. It records what stays unknown in the decision log, and asks the person only when there is something to choose. Retests of affected behavior and open checks stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`: saved predictions, answers the plan holds back, the truth of what the user is told, problems inside a trial's run, usage reporting, what holds a round back, and which retests a fix may ask for.

## High-Level Approach

The rules go where the agent already reads about each subject: the tester's instructions in `.shared/commands/acceptance-test.md` and the fix step's in `acceptance/commands/acceptance-fix.md`. The handoff and the retest's instructions each gain a short clause to match. Each rule is a sentence or two that changes the passage it overlaps, so no two passages disagree. That covers the lines on predictions, reading approved documents in full, when a check may stay open, and reading a failed run's evidence.

Key decisions:

- **No script checks the order of predictions.** The log is written by the tester, so a script could only confirm that text exists. The run log already holds the real order for anyone who checks.
- **The plan decides what is held back.** The tester does not guess. When the plan holds nothing back, it reads everything in full, as now.
- **A spoiled unaided check does not hold the round back.** It is treated like an agent check that stays inconclusive. Another round only for that would cost more than it is worth, and the person still sees it. A later round that runs anyway makes the check.
- **Evidence and schemas stay as they are.** No new file, field or step.

## Out of Scope

- How the define plugin or triage writes a test plan.
- #7, where the tester did not follow a skill it said it followed. It needs eval repetitions to prove a fix.
- #183, #167 and #173, which need decisions about step order and required reviews.
- The CI report fixes in #164 and #88.

## Impact

- `factory-workflows/archon/.shared/commands/acceptance-test.md`, which the review page's retest also uses.
- `factory-workflows/archon/acceptance/commands/acceptance-fix.md`.
- `factory-workflows/archon/.shared/commands/acceptance-handoff.md` and the retest's instructions in `factory-workflows/archon/feedback/feedback.yaml`, one clause or two each.
- `openspec/specs/acceptance-rounds/spec.md`, through this change's delta.
- No change to scripts, settings, artifact names or the run's end state, so nothing outside the pack has to change.
- These are instructions, so no automated test covers their words. Before the merge, fresh sessions that are not told what is being checked replay the #174 and #172 case and the #157 retest decision. They are local agent sessions and change nothing outside. Rules those replays don't reach stay unproven until a real run meets them.
