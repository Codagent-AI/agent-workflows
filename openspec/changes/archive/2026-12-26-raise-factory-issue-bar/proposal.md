# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`, with one sentence in the define plugin in `human-workflows/openspec/plugin/`.

A normal run should end with no factory problem on its review page. When one does appear, it should be worth the reader's time. Each of the last three runs reported some. The earlier change `mend-dont-drop` aimed at the same goal. It fixed the failures that kept coming back, and none of those has been reported since. But each of the next two runs still led to two new factory issues. There are two causes:

- **Some rules contradict each other, or no step carries them out.**
  - The pack says to run a live test only when a step asks for it by name. No step asks. So a live test the person approved in the test plan never runs before acceptance, and its checklist row either stays not verified or is wrongly marked verified.
  - An acceptance attempt that fails before it changes anything outside still uses up one of the approved live runs. In one run, three of six live runs went to a script that failed to load and to a wrongly named test client. The check that still mattered could not be tried.
  - The acceptance fix step may ask for a retest that nobody is allowed to run. The workflow counts any retest note as progress, so it starts another round. One run spent two rounds this way without running anything.
  - A test plan can give acceptance the automated suites, which the tester is told not to run.
- **Nothing says when a factory problem is worth reporting.** The ranking step is told to report every mistake the factory made, and the page review is told to add any it missed. The placement script also writes a factory item whenever it tidies a field, even when the page ends up right. With no lower limit, almost any run has something to report.

`mend-dont-drop` fell short because it treated each reported failure and left the reporting rule alone. It also added rules without following each one through every prompt that touches it.

A reporting limit is not enough alone. Sixteen issues filed from review pages were read against the limit below. It would have left out six. Of the ten real ones, three look fixed by earlier changes and three are fixed here. That is why the change fixes the known contradictions as well.

## What Changes

- **The implement step runs each planned live test.** When the work is ready, after the cleanup pass, the implementor runs each live test a checklist row names, once, by its name and within its allowance. One run can verify several rows. Later fix steps rerun it only when their change affects its row, as they do now. A live test gets the time it needs, since stopping it early would leave its outside change behind. The ordinary test command, hooks and CI still skip live tests, except in CI when the plan entry says CI runs the test.
- **A row is verified only when every check it names has passed.** A row that names a local test and a live test stays `not verified` until both have passed. The audit checks this too.
- **A live attempt that changed nothing outside does not count.** The step still notes each live run before it starts. When the attempt ends and it is certain that nothing outside changed, setup included, the step marks its line, and the line no longer counts. An attempt whose effect is uncertain still counts, and cleaning up still gives nothing back. A failed attempt is not repeated unless something changed that could make it pass. Every step that reads the record counts the same way.
- **A retest note is only for a retest the next round can run.** Before writing one, the acceptance fix step checks the live runs acceptance has left. When the retest needs a run that is not left, or a decision or permission from the person, the step records the decision needed and writes no retest note. With no other fix, the rounds end there, as they already do when a fix changes nothing.
- **A test plan leaves automated suites out of acceptance.** The implement step and CI run them. This holds for a plan written with the define plugin and for one the triage step writes.
- **A factory problem is reported only when it had cost something by the time the page is written.** The ranking and the page review report a factory problem only when the factory's mistake did at least one of these:
  - lost an agent's work, or left a check the change needed undone;
  - put something false on the review page, in the pull request or in a committed record;
  - made the person decide something they otherwise would not have had to;
  - spent a whole round or pass that could not have helped when it started;
  - changed something outside the run that the plan did not allow or no step explains.

  A slip that a later step put right is not reported, unless one of these costs is left. Neither is a step keeping to the pack's own limits, or a field the placement script mended.
- **A decision about the run alone does not become a factory problem by itself.** A factory item can still stand in for a dispute or a failed acceptance, which must appear somewhere, with or without a cost. A decision that is only about the run is left off with a reason unless its problem meets the list above. A decision that still asks the person to choose, such as whether to allow a retest, always stays on the page.
- **The placement script reports only what the page may lack.** It still mends fields, places missing items and moves items to their required tier, but quietly. It writes a factory item only when it drops an item because the item could not be shown, or skips a page review edit to an item or a line. An edit that removes something the page must have is now skipped, not undone afterwards. Dropping an item is quiet too when everything it covered is on the page or was already settled.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-test-allowance`: the implement step runs each planned live test, and an attempt that changed nothing outside does not count.
- `change-implementation`: a row is verified only when every check it names has passed, and the audit checks that. The 10-minute limit on a rerun check does not stop a live test. The completion judge treats a planned live test nobody tried as remaining work.
- `acceptance-rounds`: a fix writes a retest note only for a retest the next round can run, and a test plan gives acceptance no automated suites.
- `review-handoff`: a factory item needs a cost from the list above, and the placement script's own factory item names only dropped items and skipped edits.

## High-Level Approach

```
live test   today:     approved in the plan -> "only when a step asks" -> no step asks
            proposed:  approved in the plan -> implement runs it once, when the work is ready

rounds      today:     retest nobody may run -> counts as progress -> empty round
            proposed:  retest nobody may run -> decision for the person -> rounds end

reporting   today:     every mistake + every mended field -> factory item
            proposed:  only a cost that remains: work, truth, a decision, a round, an outside change
```

- **Mostly wording.** All but the last change edit prompts. They add no step, no script, no setting and no run file.
- **Each rule is followed through every prompt that touches it.** The last change failed here. The design lists, for each rule, every prompt, spec and doc that states it or reads its result.
- **Live tests run once, late.** The default allowance is two runs. Running a live test while the work still changes could spend both and leave none for a later fix.
- **The placement change removes code.** The notes for mended fields go. The ranker's own output stays in the run's records, so a person analyzing a run can still compare the two.
- **The limit is a list of costs, not a severity score.** An agent can check each cost against the run's records. A score would be a judgment that drifts.

**How we will know.** Read the next five runs of the pack in full, not only their pages. For each, compare the page with the run's records both ways: every reported problem has a cost from the list, and every such cost in the records reached the page. The change works when most of those pages have no factory problem, no problem named in this proposal comes back, and the records show nothing that should have been reported. Problems inside a trial that a run starts of the pack itself are counted apart.

## Out of Scope

- Problems inside a live trial that a tester starts from within a run, such as a trial whose server ended. They arise only when the pack tests itself.
- Tester judgment, such as passing text that misleads the user.
- Crediting a checklist row from acceptance's evidence.
- Script enforcement of the live allowance.
- Deciding whether an earlier run already reported the same problem.
- The factory item for acceptance evidence that cannot be shown. The tester already gets the chance to correct it, so what remains is evidence the page lacks.
- A merge conflict reported as missing CI, which is a small bug to fix on its own.

## Impact

- **Prompts** under `factory-workflows/archon/`: `.shared/implement-change.md`, `.shared/verify-behavior.md`, `implementation/commands/implement.md`, `implementation/commands/continue-implementation.md`, `implementation/commands/judge-completion.md`, `audit/commands/audit.md`, `audit/commands/resolve-findings.md`, `audit/commands/complete-evidence.md`, `.shared/commands/acceptance-test.md`, `acceptance/commands/acceptance-fix.md`, `triage/commands/triage.md`, `review-package/commands/rank-review.md` and `review-package/commands/review-page.md`. A new shared document, `.shared/factory-problems.md`, replaces the rules the last two each stated for themselves.
- **Scripts** in `factory-workflows/archon/.shared/lib/`: `review-ranking-fixes.ts`, `review-package.ts` and `page-edit-actions.ts`, with their tests. More code goes than comes.
- **Define plugin:** `human-workflows/openspec/plugin/steps/test-plan.md`.
- **Docs:** `docs/implementing-a-change.md`, `docs/reviewing-a-run.md`, `docs/workflow-reference.md` and `factory-workflows/archon/AGENTS.md`.
- **No change** to the workflow files, the run's inputs or the answer format.
