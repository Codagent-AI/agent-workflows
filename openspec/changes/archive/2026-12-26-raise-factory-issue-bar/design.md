# Design

## Context

See `proposal.md` for why. The change is for the Archon pack in `factory-workflows/archon/`, with one sentence in the define plugin in `human-workflows/openspec/plugin/steps/test-plan.md`. Paths below start at `factory-workflows/archon/` unless they start with `docs/`, `openspec/` or `human-workflows/`.

Current state that shapes the approach:

- **Live tests.** `.shared/verify-behavior.md` ("Live checks") says to run a live test only when a step asks for it by name. `.shared/implement-change.md` says to invoke live tests "only by name when asked". No command file asks. The implement prompts say to record each row's evidence as the row is completed.
- **Who follows those two files.** The implement, continue and resolve-findings steps follow both. The complete-evidence, review fix, acceptance fix, pull request fix and feedback steps follow `verify-behavior.md`. So a sentence in either file reaches more steps than the implement step.
- **The record.** `live-runs.md` in the artifacts folder is read only by agents. No script reads it.
- **Rounds.** `checkProgress` in `.shared/lib/acceptance.ts` starts another round when the head moved, a tracked file changed, or `acceptance-retest-reason.txt` is not empty. The decision log an agent appends to sits in the artifacts folder, so a new decision is not a tracked change.
- **Reporting.** `review-package/commands/rank-review.md` and `review-package/commands/review-page.md` each say in their own words what the factory is, what is outside it and what is private. Neither says when a problem is worth reporting.
- **The placement's own item.** `placeRanking` in `.shared/lib/review-package.ts` compares the ranking before and after with `placementChanges` in `.shared/lib/review-ranking-fixes.ts` and writes one line for each difference. `rankingNode` in `.shared/lib/finish-run.ts` and `applyPageReview` in `.shared/lib/page-review.ts` add the notes from `stripCommitSources` and `applyEdits`. `addPlacementCard` puts them all in one item, `factory:placed`.

## Goals / Non-Goals

**Goals:**

- One home for each rule, and every prompt that touches the rule agrees with it.
- Less code in the placement than before.
- No new step, script, setting, input or run file, and no change to a workflow file or an output format.

**Non-Goals:**

- A script that reads or enforces `live-runs.md`.
- A change to `checkProgress`. The note stays a request the workflow trusts; the fix step decides whether to write it.
- A change to what the placement mends, places, moves or drops. Only what it reports changes.
- How CI credit works. A row that names a CI test and another local check can still get credit from the CI test alone, as today.
- Rechecks after a merge conflict or a failed push is repaired. Those steps do not follow `verify-behavior.md` today, and this change does not add it.

## Approach

### 1. Where each rule lives

The last change stated rules in one prompt and missed the others. This table is the checklist for the edits. Before finishing, search the pack, `docs/` and `human-workflows/openspec/plugin/` for each rule once more, and fix any file that still says otherwise.

| Rule | Stated in | Also edited to agree | Relies on it, no edit |
| --- | --- | --- | --- |
| The implement step runs each planned live test once, late | `implementation/commands/implement.md`, `implementation/commands/continue-implementation.md` | `.shared/verify-behavior.md` (Live checks), `.shared/implement-change.md` (the opt-in bullet), `implementation/commands/judge-completion.md` | `review-cycle/commands/fix-review-findings.md`, `acceptance/commands/acceptance-fix.md`, `finalize/commands/fix-pr.md`, `feedback/commands/address-feedback.md` |
| Other time limits do not stop a live test | `.shared/verify-behavior.md` (Live checks) | `.shared/verify-behavior.md` (the `timeout 600` bullet), `.shared/implement-change.md` (Running tests), `audit/commands/resolve-findings.md`, `audit/commands/complete-evidence.md` | `checklist/commands/implementor-checklist.md`, which points to the shared documents |
| A row is verified only when every check it names has passed | `.shared/verify-behavior.md` | `audit/commands/audit.md` | `.shared/lib/review-ci.ts` already keeps a row red when it cites a live test CI does not run |
| An attempt that changed nothing outside does not count | `.shared/verify-behavior.md`, `.shared/commands/acceptance-test.md` (Live runs) | `acceptance/commands/acceptance-fix.md`, `review-package/commands/rank-review.md` (the allowance comparison), `AGENTS.md` (the `live-runs.md` row) | `.shared/commands/acceptance-handoff.md`, which continues the tester's session |
| A retest note only for a retest the next round can run | `acceptance/commands/acceptance-fix.md` | `docs/workflow-reference.md` (The acceptance gate), `AGENTS.md` (the `acceptance-retest-reason.txt` row) | `.shared/commands/acceptance-test.md` and `checkProgress` |
| Acceptance runs no automated suites | `human-workflows/openspec/plugin/steps/test-plan.md`, `triage/commands/triage.md` | `.shared/commands/acceptance-test.md` (Out of scope) | none |
| A factory problem needs a cost | `.shared/factory-problems.md` (new) | `review-package/commands/rank-review.md`, `review-package/commands/review-page.md`, `docs/reviewing-a-run.md` (Factory problems), `docs/workflow-reference.md` and `AGENTS.md` (the lists and counts of shared documents) | none |
| The placement reports only what the page may lack | `.shared/lib/review-ranking-fixes.ts` | `.shared/lib/review-package.ts`, `.shared/lib/page-edit-actions.ts`, `docs/reviewing-a-run.md` (the paragraph on the Factory section), `docs/implementing-a-change.md` (step 13, "recording any mends") | `.shared/lib/finish-run.ts` and `.shared/lib/page-review.ts`, which call the changed functions |

### 2. Live tests

**The implement prompts** (`implement.md` and `continue-implementation.md`):

- The rule to record evidence as each row is completed gets an exception: a row's live test waits until the end.
- After the maintainability pass, the broader run and the other required checks, the step runs each live test a row names, once, by name. One passing run counts for every row that names the test. It fixes a failure and reruns while the allowance has room. A test CI runs may be left to CI.
- The continue step runs a live test only when it has not passed yet, or when the step's own later change affects a row that names it. The CI exception holds here too.

**`verify-behavior.md`** holds what applies to every step:

- The implement step runs each planned live test. Any other step runs one only to rerun a check its own change affects, to complete a row whose live test never ran, or because the person asked for the run. This replaces "only when a step asks for it by name". Every run still uses the opt-in command.
- The time limits for other checks do not apply to a live test, whichever step states them. A test that may take more than 10 minutes starts detached, with a timeout that leaves room for its cleanup. The general `timeout 600` would stop a longer test partway and leave its outside change behind. The other prompts that give a limit get a few words that point here.
- The marking and counting rules below.
- A row that names more than one check is `verified` only when each has passed for the current code and its output is cited.

**`implement-change.md`** changes its opt-in bullet, which points to `verify-behavior.md` for when to run a live test, and its time limits, as above. It must not tell its reader to run them, because the resolve-findings step follows it too.

**`judge-completion.md`** adds the test plan and `live-runs.md` to what the judge reads, and one sentence under `continue`: a planned live test that was never tried is remaining work when its plan entry allows an automated run, unless CI runs it or the row names something missing that the implementor cannot supply. "Never tried" means `live-runs.md` has no automated line for the test, marked or not. So the judge counts nothing, and a test that keeps failing to start cannot hold the loop open.

### 3. Attempts that changed nothing outside

A line in `live-runs.md` gets a fourth part when the attempt has ended and nothing outside changed, setup included:

```
- implement | E2E-2 | automated
- acceptance round 1 | J1 | acceptance | no outside effect
```

- The step that made the attempt adds the part to its own line, straight after the attempt.
- When the step is not certain, it leaves the line as it is, and the attempt counts.
- A step does not repeat a failed attempt unless it changed something that could make it pass. A marked line gives the run back, so the allowance alone would not stop the same failure from repeating.
- Every count leaves out lines that end in `no outside effect`: the automated steps for a test, the tester for its total, the acceptance fix for what the tester has left, and the ranking when it compares the record with the plan.

The line is still written before the attempt starts. A run that dies partway is therefore counted.

### 4. Retest notes

`acceptance-fix.md` says, where it names the retest note:

- Before writing the note, count the acceptance runs used in `live-runs.md` against `Live runs` in the approved test plan's acceptance envelope.
- Name in the note only retests the next round can run. This covers the note after a base merge as well.
- A retest that needs a live run that is not left, or a decision or permission from the person, goes to `decision-log.md` as a decision for the person. It says what was not tested and what the person can choose.
- Do not change a tracked file only to record this, since that would start a round too.

With no note, no commit and no tracked change, `checkProgress` ends the rounds, as it does today. The decision reaches the page through the decision log. It asks the person to choose, so the ranking may not leave it off as a decision only about the run (section 6).

### 5. No automated suites in acceptance

- `human-workflows/openspec/plugin/steps/test-plan.md`, where it defines the envelope: do not give acceptance automated suites, linters or a validator to run. When the person wants the suite run on the final code, say the implement step or CI runs it.
- `triage/commands/triage.md`, where it writes `test-plan.md`: the same rule, in a few words.
- `.shared/commands/acceptance-test.md` already forbids it. It gains: when the plan asks for one, do not run it, and say so in the exploration log.

### 6. Factory problems

The new `.shared/factory-problems.md` holds, once:

- what the factory is, and what is outside it;
- the five costs from the spec, judged from the run's records at the time the page is written. A "whole round or pass" is an acceptance round, a review round, an implementation pass or a finalize cycle;
- what is not reported: a slip put right later with none of the costs left, a step keeping to the pack's limits, a field the placement mended;
- the exception: an item that stands in for an open dispute or a failed acceptance needs no cost, because the page must show those somewhere;
- what is private and must be left out, since a filed issue is public.

`rank-review.md` and `review-page.md` point to it through `$PACK_DIR/.shared/factory-problems.md`, as other prompts do for the shared documents, and drop their own copies of those rules. Each keeps what only it does:

- **The ranking** keeps the item's shape, the script-owned codes, the reuse of codes from `review/factory-shown.json`, the stand-in rule and the allowance comparison. "Include unexplained run behavior" becomes a change outside the run that no step explains. A decision that is only about the run and had no cost goes to `leftOff` with that reason. A decision that still asks the person to choose something is never one of these: it stays an ordinary item with a question.
- **The page review** keeps tracing each item to its cause. It removes an item whose problem had no cost, unless the item stands in for a dispute or a failed acceptance. It adds one only for a problem that had a cost, and its own "unexplained run behavior" narrows the same way. It removes a ranked decision, and does not restore a left-off one, that is only about the run, had no cost and asks the person nothing. It is told that whatever else `review/required.json` lists cannot be removed, only corrected, so it does not send edits the script must skip.

The cost rule binds the two agents. The items the scripts write, for bad evidence, a page review that could not finish, archive links and the placement, keep their own rules.

### 7. The placement's own item

`placeRanking` already collects `drops`, a map from each dropped item to its reason. A drop matters only when the page lacks something. So one test decides:

> Report a dropped item unless every source it lists is on the placed page or was already settled. Always report a dropped factory item that has no factory code of its own.

"On the page" means a source of any placed item or of a "Not tried live" line. "Settled" means `context.dismissed`. An item with no valid source is always reported. This one test replaces a judgment for each drop reason. An item another item covers is quiet. So is an item with broken text whose record the script then places itself. An item that also held a finding the page lacks is reported, even when its other source was covered or settled. The second sentence covers a factory item that lists only the decision it stands in for: the script drops it and places the decision, so every source is on the page while the factory problem is not. A factory item is one from the factory section or with the type Factory.

One case never reaches `drops`. The page review can remove an item or a "Not tried live" line that the page must have, and the placement then puts it back. Today a "Placed" note shows that. With those notes gone, the removal would be undone in silence. So the edit is refused before it applies, and is named like any other skipped edit.

Changes in code:

- `review-ranking-fixes.ts`: replace `placementChanges` with a small function that returns a line for each reported drop, from the placed ranking, `drops` and the settled sources. Delete what only it used: `itemChanges`, `mergedNote`, `rows`, `noteChanged`, `linkNotes`, `fieldNotes`, `questionNote`, `hasRetest`, `comparable` and `leftOffReason`.
- `stripItemSources` keeps its note for an item dropped because none of its sources were listed. It loses the note for a source removed from an item that stays.
- `addPlacementCard` keeps the code `factory:placed`. Its title and summary say that review items or page edits were left out, not that the script adjusted the items.
- `page-edit-actions.ts`: `pickEvidence` returns no note. Notes for skipped edits to items and "Not tried live" lines stay. `removeItem` and the removal in `editLive` also refuse when the item or line covers a required source, other than a decision, that nothing else in the ranking covers.
- `takePlacementCard` stays, so a drop noted when the ranking was placed is still on the page after the page review.

`factory:placed` keeps its name, so the reserved code list, `factory-shown.json` and the issue filing need no change.

### 8. Docs

- `docs/workflow-reference.md`: the rounds also end when the only retest left needs the person or a live run that is not left.
- `docs/workflow-reference.md` and `AGENTS.md`: three shared documents, not two. `AGENTS.md` also lists them in its layout.
- `docs/reviewing-a-run.md`: a factory problem is shown only when it cost something, with the five costs in a sentence. The Factory section names items and edits the script left out, not every change it made.
- `docs/implementing-a-change.md`, step 13: the script no longer records its mends.
- `AGENTS.md`: the `live-runs.md` and `acceptance-retest-reason.txt` rows.

## Decisions

- **The implement step runs live tests, not the audit's evidence step or acceptance.** It wrote the code and can fix what the test finds. Acceptance has its own allowance, and its evidence does not credit a row. A separate step would add a node for one instruction.
- **Say who runs live tests in the implement prompts, not in the shared file they follow.** `implement-change.md` also reaches the resolve-findings step, which would then run every live test again after small fixes.
- **Run them last.** The default allowance is two automated runs. A run while the work still changes would be spent on code that is about to change.
- **Mark the line instead of deleting it.** Deleting hides that an attempt happened. Writing the line only after a success would miss a run that died partway. A marked line keeps both facts.
- **Let the agent judge "nothing outside changed".** A script cannot know what an arbitrary test touches. The rule leans to counting: when in doubt, the line stays unmarked.
- **Stop the empty round in the fix step, not in `checkProgress`.** A script would have to read a free-text note to tell which retest needs what. The fix step already knows why it wants the retest.
- **One shared document for factory problems.** The alternative was the list in both prompts. Two copies is how the ranking and the page review came to differ from each other, and the document replaces text in both.
- **Costs, not a severity level.** Each cost can be checked against the run's records. A level such as "minor" is an opinion, and two agents would read it differently. Time wasted inside a step was considered as a sixth cost and left out for the same reason: how much is too much is an opinion. A wasted pass is on the list, and a full analysis of a run covers time.
- **One test for drops.** The alternative was to sort the drop reasons into quiet and reported. "All of its sources are covered" is quiet, but "a source was already settled" can hide a second source the page then lacks. Asking whether the page lacks a source gives the right answer for every reason, including ones added later.
- **Refuse a removal the placement would undo.** The alternative was to compare the page before and after again, which is the code this change deletes. The page ends up the same, and the item keeps its own words instead of the script's default ones.
- **No note for mends.** The page is right after a mend, so there is nothing for the reader to do. The ranking agent's own output stays in the run's node outputs for anyone analyzing the run.

## Risks / Trade-offs

- [An agent marks an attempt that did change something, and the allowance is passed] → The rule asks for certainty and names setup. The person's limit is the number of outside changes, and an attempt with none does not use it.
- [Attempts that never start could repeat without limit] → A step may not repeat one without a change that could make it pass, and each attempt is a line in the record.
- [Live tests make the implement step longer] → Once per test, at the end. The allowance already bounds it.
- [A live test spends its runs in the implement step, and a later fix has none left] → The row becomes `not verified` with that reason, as today. The default of two leaves one for a fix.
- [A real factory problem is left off] → The costs cover lost work, false statements, extra decisions, wasted rounds and outside changes. The run's records keep everything, and the first five runs are read in full, as the proposal says.
- [An agent skips the shared document] → Both prompts name it where they ask for factory items, the way other steps are pointed to the shared documents.
- [Nobody notices that the ranking agent keeps making mistakes the script mends] → Reading a run's ranking output against the page still shows it. It is not the reader's problem.
- [A refused removal puts a factory problem on the page] → The page review's prompt says which items it can only correct. A refusal after that is a real loss of the reviewer's work.
- [The defensive path that builds a page with no saved ranking no longer says so] → Every required item is still on that page. A ranking step that fails ends the run before a page is published.

## Verification

Tests cover code only. No test reads a prompt, a shared document or a doc.

In `tests/`, in the existing files:

- **Drops:** an item with no usable link is named with its reason. Of two items with one source, the second is dropped without a note. An item with invalid text whose required record is then placed gets no note. An item with one settled source and one the page lacks is named. An item whose sources are all settled is not. An item with no valid source is named. A factory item that lists only a decision and no factory code is named. A factory item dropped because a ranked item covers its stood-in decision is named, since the page lacks its factory problem.
- **Mends:** a cleared evidence field, a dropped retest option, a replaced link, a filled label, a restored dispute question, a raised tier, a placed decision and an invalid left-off entry each leave no `factory:placed` item. The tests that assert on those notes today assert the mended result and no item instead.
- **Page edits:** each skipped edit to an item or a line is still named. Removing a required "Not tried live" line, an unverified row's item or a late commit is refused and named when nothing else covers it, and applied when another item does. Removing a line the page does not need still works. A skipped edit beside a mended one names only the skipped one. An unknown evidence pick leaves the picks as they were and no item. A drop noted by the first placement is still there after the page review.
- **Commit sources:** an item left with no listed commit is named, and one that only loses an unlisted commit is not.

The tests that assert on the placement's notes today are in `review-ranking.test.ts`, `review-fixes.test.ts`, `review-outcomes.test.ts`, `review-page.test.ts`, `page-review.test.ts` and `page-review-mends.test.ts`. The workflow fixtures do not change.

## Migration Plan

One pull request. A run already started keeps the pack it started with. A run's old `live-runs.md` lines have no fourth part and count as before. Rollback is a revert.
