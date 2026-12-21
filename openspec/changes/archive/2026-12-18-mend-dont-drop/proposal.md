# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`, with one template change in the define plugin in `human-workflows/openspec/plugin/`.

A run should keep the work its agents did, its checklist rows should be current when the review page is built, and its live tests should stay within what the person approved. Today the same failures recur across runs, and each one either throws work away or shows a false failure on the review page. The causes are in the design, not in missing steps:

- **A script rejects a whole output over one field.** In five recent runs, the ranking check failed on all 14 page builds. Each needed a repair turn, and twice the repair also failed and the fallback changed items. Page review edits, feedback response entries and reviewer verdicts are dropped the same way. The rules live in scripts the agents never saw, some prompts contradict them, and one wrong field costs the whole output.
- **A check runs after the step that could fix it.** The review fix and acceptance fix prompts allow only unit tests, overriding the rule in `factory-workflows/archon/.shared/verify-behavior.md` that a change reruns the checks it touches. A recheck after the acceptance rounds then reruns those rows. By then the tester has cleaned up the setup the checks need, and the recheck may not fix anything, so rows reach the page red.
- **The live limit is told to one agent.** Only the acceptance tester reads the plan's authorized effects. Other steps reran live tests freely, and one run made nearly twice the outside changes the plan approved.
- **A blocker no step can clear.** A person's bare top-level comment on the pull request, such as a request to a review bot, counts as feedback to act on. No step can answer it, so finalize fails on a pull request that is ready to merge.

Earlier fixes added a repair turn, a fallback placement, a recheck, field-level page edits and a per-edit check. Each treated one symptom and kept the step that drops the work, so the failures continued. This change removes steps and fixes the instructions that disagree with the scripts.

## What Changes

- **Fixes rerun the checks they touch.** The audit fix, review fix, acceptance fix, CI fix and feedback steps follow the existing rule: rerun the check of each checklist row the change affects, including the setup the row's test plan entry names, and undo that setup afterwards. A check that CI runs may be left to CI, which already credits it. `not verified` otherwise means the check could not run, and says why.
- **BREAKING: the recheck after the acceptance rounds is removed.** The steps that list and recheck the rows still not verified, and the recheck command, go. The push after the rounds stays.
- **A live allowance in the test plan.** A test that changes an outside system says so in its plan entry: what one run changes and how many runs the automated steps may make. The acceptance envelope says how many live runs acceptance may make in all, across its rounds. Tests without those lines are local. A live test runs only when a step asks for it by name, never through the ordinary test command, hooks or CI, unless its plan entry says CI runs it. Every run, retries included, is noted in one run file before it starts, and a step stops at the allowance, leaving the row `not verified` with that reason. A live test gets CI credit only when its plan entry says CI runs it. Triage writes the same lines for maintenance runs.
- **BREAKING: the ranking is checked and placed by one script.** The check, repair and recheck steps, and the repair command, go. The ranking prompt and schema are corrected where they contradict the check, and scripts fill the links of required items from the records. The placement then keeps the ranker's words, mends a field that still breaks a rule, places any required item the ranking left out, and notes each change to what the ranker wrote. The page review, which already runs on every page, is the model's second look.
- **Page review edits are no longer checked one by one.** The per-edit check goes. Edits keep their guardrails, such as never removing a failure, and an edit is skipped when the placement could not keep the item it leaves at all, such as an item with no title. The placement that already runs after the edits mends any other field that breaks a rule. A factory item added without a slug gets one, and a replacement of a "Not tried live" line changes that line.
- **Feedback responses are mended and kept.** An entry that uses a note's text as its item becomes the note's entry. Any other bad entry is kept in a copy of the agent's file and named as a problem, and settles nothing.
- **Verdicts are read by their meaning.** The review is told which verdicts fit each finding. On a fixed finding, `accepted` counts as `confirmed` and `contested` as `rejected`; on a declined finding, the reverse.
- **Each acceptance round keeps its own exploration log.** At a round's start the previous log is kept under its round number and never overwritten, and the tester and the ranker read every round's log.
- **BREAKING: a person's top-level pull request comment is informational.** It stays in the CI report but no longer counts as feedback to act on, so it starts no fix cycle and does not fail finalize. Review threads and requested-changes reviews still count.

## Capabilities

### New Capabilities

- `live-test-allowance`: how a test plan marks live tests and sets their allowance, how live tests stay out of ordinary runs, how each live run is recorded and stopped at the allowance, and the setup each run brings.

### Modified Capabilities

- `acceptance-rounds`: the recheck after the rounds is removed and the push stays; each round keeps its own exploration log, which later testers read.
- `change-implementation`: every step that changes code reruns the checks of the checklist rows it affects.
- `change-review`: the verdicts each finding takes, read by their meaning.
- `draft-pull-request`: a person's top-level comment is informational, not feedback to act on.
- `maintenance-triage`: the test plan's limits include the live allowance.
- `pack-settings-and-run-files`: the record of live runs and the per-round exploration logs are run files; a run that stops after acceptance has no recheck.
- `review-handoff`: one script checks, mends and places the ranking; page review edits are not checked one by one; a live test gets CI credit only when CI runs it; the ranking reads every round's exploration log.
- `review-response`: response entries are mended, and bad ones are kept aside and named.

## High-Level Approach

```
checks     today:    fix (unit tests only) -> ... rounds ... -> recheck (may not fix) -> push
           proposed: fix (reruns what it touched) -> ... rounds ............................ -> push

ranking    today:    rank -> check -> repair (model turn) -> recheck -> place (fallback)
           proposed: rank -> place (check, mend, note) -> page review -> edits -> place
```

- **Fix the instructions first, then mend.** Where a prompt or schema contradicts a check, the prompt or schema changes. Where a script owns a fact, such as a required item's link or type, the script fills it. What still breaks a rule is mended only when the fix is clear: an unknown evidence ID is cleared, a retest option with no journeys is dropped. Each such change is noted on the factory item the placement already writes. Filled facts are not noted.
- **The ranking check keeps its rules.** Every required item, and the tier it needs, stays as specified. Only the response to a failure changes: the script places a missing item at once instead of asking for a repair.
- **One place mends.** Page review edits go straight to the placement that already runs after them, instead of through a second check of their own. The edit step asks only whether the placement could keep the item, so a broken field never costs a whole item.
- **The step that changes code checks it.** This makes some fix turns slower, but a row is current when the step ends, and no later step has to rerun it after its setup is gone. CI already credits the checks it runs, so a fix may leave those to CI.
- **The allowance is an instruction with a record, not script enforcement.** Each round's tester is a fresh session, so the record is how it learns what is left. The automated steps count runs of each live test, since they run tests by name. Acceptance counts its live runs in all, since the tester exercises the product rather than running tests by name. Both are counted in runs, with the effect of one run beside each test, so no step adds up different kinds of effects.
- **A live row that runs out of allowance is red.** If a fix could not rerun a live check, the row stays `not verified` with that reason and shows red, even if acceptance later exercised the same behavior. The person sees why and decides.
- **Defaults.** When the work item allows live changes but gives no number, triage allows two runs of each live test in the automated steps, and acceptance as many live runs as there are live tests. When it doesn't allow them, there are no live tests.
- **The current round's log keeps its name.** Readers of `exploration-log.md` keep working, and the gate sees the current tester's log, not an earlier one.

## Out of Scope

- Tester judgment: acceptance ending ready without playing the agent a change instructs, or passing text that misleads the user. A fix would need a new reviewing step or more prompt rules.
- Crediting a checklist row from acceptance's evidence.
- Script enforcement of the live allowance.
- Live-trial targets the review page offers, and problems inside a live trial's own run.
- A merge conflict reported as missing CI, which is a small bug to fix on its own.
- Refusing a hand-written review answer that names page item IDs.
- Renaming the ranking item's `evidence` field.

## Impact

- **Workflows:** `factory-workflows/archon/acceptance/acceptance.yaml` loses the list and recheck steps; `factory-workflows/archon/review-package/review-package.yaml` loses the check, repair and recheck steps and describes the ranking's fields. `factory-workflows/archon/acceptance/commands/recheck-unverified.md` and `factory-workflows/archon/review-package/commands/repair-ranking.md` are deleted.
- **Scripts** in `factory-workflows/archon/.shared/lib/`: `finish-run.ts`, `acceptance.ts`, `artifacts.ts`, `review-package.ts`, `review-ranking-fixes.ts`, `page-review.ts`, `page-edit-actions.ts`, `review-work.ts`, `review.ts`, `review-ci.ts`, `review-inventory.ts`, `ci-comments.ts` and `ci-report.ts`, with their tests, including the wiring checks in `factory-workflows/archon/tests/params.test.ts`. About 80 test fixtures name the removed steps.
- **Prompts**, all under `factory-workflows/archon/`: `.shared/verify-behavior.md`, `.shared/implement-change.md`, `.shared/commands/acceptance-test.md`, `.shared/commands/review-change.md`, `audit/commands/resolve-findings.md`, `review-cycle/commands/fix-review-findings.md`, `review-cycle/commands/re-review.md`, `acceptance/commands/acceptance-fix.md`, `finalize/commands/fix-pr.md`, `feedback/commands/address-feedback.md`, `review-package/commands/rank-review.md`, `review-package/commands/review-page.md` and `triage/commands/triage.md`.
- **Define plugin:** `human-workflows/openspec/plugin/steps/test-plan.md`.
- **Docs:** `factory-workflows/archon/AGENTS.md`, `docs/implementing-a-change.md`, `docs/workflow-reference.md`, `docs/reviewing-a-run.md`, `docs/roles-and-settings.md`, `docs/coming-from-agent-runner.md` and `docs/glossary.md`.
- **Outside the repository:** anything that names the removed steps, such as a cost report keyed by step name, needs an update. With the review page off, a reviewer on the forge must use a review thread or a requested-changes review for finalize to act on it.
