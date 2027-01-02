# Design

## Context

See `proposal.md` for the motivation. The acceptance tester gets all its rules from `factory-workflows/archon/.shared/commands/acceptance-test.md`, in the acceptance rounds and in a retest the person asks for. Its session then continues with `acceptance-handoff.md`, which takes the accepted reasons for an open check from the tester's Required checks section. The fix step reads `factory-workflows/archon/acceptance/commands/acceptance-fix.md`.

Scripts check that the log, handoff, status and evidence records exist and are well formed. They do not judge what those files say. The tester's prompt is already long, so each edit has to fit into what is there.

## Goals / Non-Goals

**Goals:**

- Each rule is stated once, in the section that already covers its subject.
- No passage left in the prompts contradicts a new rule.

**Non-Goals:**

- A script, schema field, workflow node or new artifact.
- Moving a check to another step, or changing a model tier.

## Approach

### `acceptance-test.md`

| Section | Edit |
|---|---|
| Check methods | Read the test plan first. The rule to read approved artifacts in full gains the exception for files that hold an answer the plan holds back. The tester saves its own result in the exploration log first. The same place says not to fetch the real result before that, and that an answer seen early from any source leaves the check not made. |
| Check methods | With only local effects allowed, turn off a tool's usage reporting and update checks before the first call, version and help included. A report that may have gone out is recorded in the log and the handoff. It is neither a finding nor an impediment, so it does not hold the round back. |
| Required checks | "Record the prediction, action, and observed values" becomes the prediction or comparison, the action and the observed values. An answer seen first joins the accepted reasons for an open check in an ordinary round, in the passages that list those reasons. Like an inconclusive agent check, it is neither a finding nor an impediment. |
| Two habits that find things | Text that tells the user what the product did, will do or offers is compared with what happens. A false statement is a finding. |
| Two habits that find things | Save the prediction in the exploration log before running the command that shows the result. Keep a wrong prediction as it was saved. If the result is already known, report a comparison. |
| Before blaming the environment | Also look for failed steps, repairs and fallbacks inside a workflow run that passed, and log them. The section's rules on evidence apply. Its rule to record a defect when the cause is something the change owns is for unintended failures, so an approved recovery is logged as an observation. |
| When to stop | The sign of drift becomes a step with neither a prediction nor a comparison. |
| Report | The log is written as the round goes, not only at the end. Each step's prediction or comparison is listed, in place of its prediction. |

"What earns a run" says an odd logged string is not worth a run. That stays: it is about choosing extra exploration, while the new rule is about text a check already shows.

When an answer was seen first, the log names where, and does not repeat the answer. A later round's tester reads the earlier logs, so repeating it would spoil the check again.

For a trial's run, the tester starts from step outcomes, warnings, repairs and fallbacks, and opens the full output only of a step that failed or fell back. That is not a check made by reading, so the rule to read in full does not apply to the whole run log.

The rule on user-facing text sits under habits, not Required checks, because a retest the person asks for is told to skip Required checks.

### `acceptance-handoff.md` and the retest's scope

The handoff's list of open checks gains a clause for an answer seen first and one for a usage report that may have gone out. The handoff is written in a later turn, after the CI wait, so the tester needs the reminder there.

`factory-workflows/archon/feedback/feedback.yaml` tells a retest's tester that an inconclusive check leaves the retest not ready. That sentence also covers an answer seen first.

### `acceptance-fix.md`

The paragraph that limits retest notes gains one rule: no repeat to settle something about a past run that a repeat cannot show. What stays unknown goes in the decision log as a fact, with no question unless the person has something to choose. The page's ranking already leaves off a decision that asks nothing.

### Failure behavior

If the tester ignores a rule, the run goes on as it does today. The page reviewer compares the evidence with the run log and can still raise a concern.

## Decisions

**Predictions go in the exploration log, not the exploration plan.** The plan is written before testing and could hold them, but it is not kept per round and the page's agents do not read it. The log is both.

**Hold back whole files.** A tester cannot read a file in full and skip a passage in it. The cost is that the rest of that file is read later. The plan's author can avoid that by keeping the answer in a file of its own.

**An answer seen first does not hold the round back.** The alternative is a not-ready round and a fresh tester. That spends a round on a check that changes no code, and on the last round it fails acceptance. The person sees the unmade check either way.

**A usage report that may have gone out does not hold the round back.** With the new limit on retests, the fix could change nothing and ask for nothing. The rounds would end, and acceptance would fail with no product defect.

**Record trial problems, but report only defects.** Some fallbacks are approved behavior, such as the script that places items a ranking left out. Treating each as a finding would reopen that choice.

**No tests of the wording.** The repository forbids tests of static text, and no code changes.

### Declined review findings

- **Edit the handoff instructions for #118.** The handoff already carries what was found and each material limitation in the log, and the page's ranker and reviewer read the log themselves.
- **A formal audit of later runs.** Factory items on later review pages already surface a rule that fails, which is how these five were found.

## Risks / Trade-offs

- [More rules in a long prompt, and #174 broke a rule the tester already had] → Edit overlapping passages instead of adding sections. If later runs still show rules ignored, shorten the prompt or raise the model tier.
- [A tester could use "seen first" to skip a hard check] → It applies only when the plan asks for an unaided result, and the handoff must say where the answer was seen.
- [Some rules are not replayed before the merge] → They stay named as unproven until a real run meets them.
