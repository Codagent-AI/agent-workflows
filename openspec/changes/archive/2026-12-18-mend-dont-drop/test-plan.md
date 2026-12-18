## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

Everything here is in the Archon pack, `factory-workflows/archon/`. The tests go in its existing suites and fixtures, with the fake `archon`, `gh` and `openspec` commands the suites already use. The design's Verification section lists the unit tests. The integration tests below follow one record through the scripts that read and write it, where past defects were found. The fix steps' rechecks and the live allowance are rules for agents, so the live trial covers them.

## Integration Tests

### INTEG-1: Each round's exploration log is kept through a retest and a resume
- **Covers:**
  - acceptance-rounds "A round keeps the earlier history" (History files remain, Round starts again after a resume, Earlier round wrote no log);
  - acceptance-rounds "Convergence needs one revision, tested and ready" (Only an earlier round's log).
- **Boundary:** the scripts as the workflow runs them, over one run folder: `acceptance/scripts/reset-round-evidence.ts` for rounds 2 and 3, the same call again as a resume makes it, `feedback/scripts/prepare-retest.ts` for a retest round, and `.shared/scripts/acceptance-gate.ts` after each.
- **Setup:** a temporary repository standing in for the worktree, and an evidence folder holding round 1's `exploration-log.md`, status and handoff at `HEAD`. A second folder where round 1 wrote no log.
- **Action:**
  - start round 2, write round 2's log, and start round 3;
  - run the gate, with only the earlier rounds' logs;
  - write part of round 3's log and start round 3 again, as a resume does;
  - finish round 3's log at `HEAD` and run the gate;
  - run a retest round, then run it again as a resume does;
  - in the second folder, start round 2, write its log, and start round 2 again.
- **Assertions:**
  - `exploration-log-round-1.md` and `exploration-log-round-2.md` hold their own rounds' text;
  - the gate refuses while only earlier rounds' logs exist, and passes once the current log is written;
  - starting a round again moves no file, in both folders;
  - the retest moves round 3's log to `exploration-log-round-3.md` once, and keeps every round file.
- **Execution:** `factory-workflows/archon/tests/acceptance.test.ts`, CI archon job.

### INTEG-2: The acceptance rounds end with the push
- **Covers:**
  - acceptance-rounds "The branch is pushed when the rounds end" (Nothing new to push, Run stops after acceptance, Push still fails), and the removed recheck requirement;
  - pack-settings-and-run-files "A run can stop after the acceptance rounds".
- **Boundary:** the dry-run fixtures of `codagent-implement-change` and `codagent-implement-maintenance`, run by `archon workflow test`, and `archon validate workflows`.
- **Setup:** the fixtures with the stubs for the removed nodes deleted. One fixture with `stop_after: acceptance`. One where the push after the rounds fails and its repair succeeds, and one where it still fails.
- **Action:** run the fixtures.
- **Assertions:**
  - `push-recheck` runs straight after `write-acceptance-status`;
  - with `stop_after: acceptance`, the run ends after the push;
  - a failed push runs its repair and recheck, and a push that still fails ends the run as it does today;
  - the pack validates.
- **Execution:** `bun run test:fixtures` in `factory-workflows/archon/`, CI archon job.

### INTEG-3: One step checks and places the ranking, and the page shows each mend
- **Covers:**
  - review-handoff "A script checks the ranking" (Ranking leaves out a required item, Ranking is still wrong after its repair, Ranking agent's judgment);
  - review-handoff "A script writes factory items for bad evidence and a placed ranking" (Ranking placed by the script, Evidence field cleared, Only a tag added, Only facts filled);
  - review-handoff "The placement mends a field that breaks a rule" (all scenarios);
  - review-handoff "Scripts fill the facts they own" (Required record's link left out).
- **Boundary:** the `place-ranking` op in `.shared/lib/finish-run.ts`, run the way its node runs it on a saved `rank-review` output, then `preparePageReview` and the page data the publisher writes. The `review-package` path in the fixtures.
- **Setup:** a run folder with an open decision, a spec-change dispute, a failed checklist row, a review finding, and `review/evidence.json` with one command evidence ID. Ranking outputs:
  - one that passes, with an open decision in orange;
  - one with a sentence in an item's `evidence`;
  - one offering a retest, beside a work option and a leave option, on an item with no journeys;
  - one leaving off a review finding with a reason;
  - one with an item that has no links, whose sources include the checklist row and the decision;
  - one with a new finding that has no links and no source;
  - one that leaves out the failed row and underranks the dispute;
  - one whose only gaps are a missing type tag and a missing link to a required record.
- **Action:** run the op on each output, then build the page data.
- **Assertions:**
  - the passing ranking is saved unchanged, with the decision still in orange;
  - each broken ranking is saved with the field mended and the rest of the item kept, and the retest item keeps its question with the work and leave options;
  - the left-off finding is placed in its tier;
  - the linkless item gets the row's and the decision's links; the finding with nothing to link is dropped;
  - the failed row is placed in red and the dispute raised to orange, keeping the agent's other items;
  - the `factory:placed` item names each mend and each drop with its reason, and does not name tags added or links filled;
  - the last output is saved with the tag and link filled and nothing else changed, and makes no `factory:placed` item;
  - the page data matches the saved rankings;
  - in the fixtures, `place-ranking` runs right after `rank-review`, with no repair turn.
- **Execution:** `factory-workflows/archon/tests/review-ranking.test.ts`, `factory-workflows/archon/tests/review-package.test.ts` and the workflow fixtures, CI archon job.

### INTEG-4: Page edits are applied and the placement mends them
- **Covers:**
  - review-handoff "The page review returns edits that a script applies" (Check runs after the edits, Replacement of a "Not tried live" line, Factory item added without a slug);
  - review-handoff "The script limits what an edit can do" (Edit removes a failure, Edit names an unknown item, Ranked item moved into factory, Replacement without a required type, Correction with a broken question, Replacement that empties the summary, Question added to a factory item).
- **Boundary:** `applyPageReview` in `.shared/lib/page-review.ts` on a placed ranking and its page data, through the fill, check and placement that follow, to the page data the publisher writes.
- **Setup:** a placed ranking with two disputes sharing one question, a decision, a failed row, a factory item and a "Not tried live" line. One page review result with these edits:
  - a correction that gives each dispute two questions;
  - a replacement that drops a required type tag;
  - two factory adds with the same title and no slug;
  - a replacement naming the `live-` line that gives only a new feature;
  - a replacement that empties the decision's summary;
  - a replacement that gives the factory item a question;
  - a removal of the failed row;
  - an edit naming an unknown ID;
  - a move of a ranked item into factory.
- **Action:** apply the result.
- **Assertions:**
  - the correction's text is on the page and each dispute has one question;
  - the replacement is applied with its type tag back;
  - the "Not tried live" line has the new feature and keeps its tests;
  - the decision keeps its summary and the factory item has no question;
  - the two factory adds get slugs from their title, the second ending in `-2`;
  - the failed row stays, and the unknown edit, the move, the emptied summary and the factory question are skipped;
  - the factory item names each skipped edit and each mend.
- **Execution:** `factory-workflows/archon/tests/page-review.test.ts`, CI archon job.

### INTEG-5: A bad response entry does not hold up the round
- **Covers:** review-response "A bad response entry is mended or set aside" (all scenarios).
- **Boundary:** a saved answer, the implementor's `review-response-round-<n>.json`, the `check-response` op through `.shared/lib/finish-run.ts`, then round 2's required items from `.shared/lib/review-inventory.ts` and closure from `.shared/lib/review-closure.ts`, and round 2's page data, with the fake `archon`.
- **Setup:** round 1's page and a saved answer with a work option on one item and a note. Two copies: one with a plain-text note, one with the note the page sends. The response holds:
  - an entry naming the page item `orange-1`, with a valid status and a log code a log holds, placed before the note's entry;
  - the note's text as an item;
  - a valid `fixed` entry for the work item;
  - a valid entry that names a log code no log holds.
  A third copy holds only the entry with the note's text as its item.
- **Action:** run the check, then build round 2's required items, closure and page.
- **Assertions:**
  - in both note copies, the note's entry is read as `note`, and the `orange-1` entry is set aside, not taken as the note;
  - the work item is off round 2's page; the item `orange-1` stood for, and the log entry its code named, stay open;
  - `review-response-round-1.json.rejected` holds the original file, and the response file holds the valid and mended entries;
  - the problems name each set-aside entry by its position, item and status, and the dropped code;
  - the third copy passes the check, its file reads `note`, and no `.rejected` copy is written.
- **Execution:** `factory-workflows/archon/tests/review-response-unit.test.ts`, CI archon job.

### INTEG-6: A verdict that does not fit is read by its meaning
- **Covers:** change-review "A verdict is read by its meaning" (all scenarios).
- **Boundary:** `.shared/scripts/prepare-review.ts` and `.shared/scripts/record-review.ts` over two review cycles, with the review state and logs they write.
- **Setup:** one cycle with four findings: two `fixed`, one `declined` and one `replied`.
- **Action:** record verdicts `accepted` and `contested` on the fixed findings, `rejected` on the declined one and `accepted` on the replied one, then prepare the next cycle.
- **Assertions:**
  - the fixed finding with `accepted` is closed and not recorded as an accepted decline;
  - the fixed finding with `contested` is open in the next cycle, with the reviewer's reason;
  - the declined finding with `rejected` is contested;
  - the replied finding with `accepted` is closed, as today;
  - each mapped entry's history notes the verdict the reviewer returned.
- **Execution:** `factory-workflows/archon/tests/review.test.ts`, CI archon job.

### INTEG-7: A top-level comment is listed and not acted on
- **Covers:** draft-pull-request "Unresolved threads are actionable feedback" (Author's top-level comment, Request to a review bot, Author of unknown kind, Thread answered by the author).
- **Boundary:** `fetchComments` in `.shared/lib/ci-comments.ts` through the fake `archon` forge, the finalize check, and the CI report.
- **Setup:** a pull request with the author's top-level comment asking for a change, another person's top-level comment that says only `@greptileai`, and a top-level comment from an author of unknown kind. A copy that adds one unresolved thread whose latest comment is the author's.
- **Action:** run the finalize check on each.
- **Assertions:**
  - with no thread, finalize passes and the CI report lists the three comments as informational;
  - with the thread, finalize starts a fix as today.
- **Execution:** `factory-workflows/archon/tests/ci-comments.test.ts` and `factory-workflows/archon/tests/finalize.test.ts`, CI archon job.

### INTEG-8: A live test gets CI credit only when its plan says CI runs it
- **Covers:** review-handoff "A live test gets CI credit only when CI runs it" (all scenarios); live-test-allowance "The test plan marks each live test" (Local test).
- **Boundary:** `testPlanIds` and `citesCiTest` in `.shared/lib/review-ci.ts`, reading a committed `test-plan.md`, with the checklist and a passing finalize from the fake forge, to the tier of each row's item.
- **Setup:** a test plan with three entries: a live test without a `Live in CI` line, a live test with `**Live in CI:** Yes, on each push`, and a test with no live lines. Unverified checklist rows that cite each, one also citing the first test's committed file, and one citing both the first test and the local one.
- **Action:** build the ranking's required items.
- **Assertions:**
  - the rows citing the first test are red, with its file or the other test named too;
  - the row citing the CI-run live test counts as verified;
  - the row citing the local test counts as verified, as today.
- **Execution:** `factory-workflows/archon/tests/review-ci.test.ts`, CI archon job.

## End-to-End Tests

None automated. The real path needs live agents, GitHub and a running Archon. The acceptance pass covers it with the live trial in the envelope below.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - scratch repositories, run folders and Archon homes, removed when done;
  - review pages viewed in headless Chrome, one browser at a time;
  - the trial repository `pacaplan/archon-live-trial` through `bun run live-trial` in `factory-workflows/archon/`.
- **Credentials and secrets:** the `gh` login and the agents' provider logins on this machine. Run `gh` and pushes with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - local scratch repositories, run folders and Archon homes;
  - **one live maintenance trial with the review wait on**, from this branch's pack, about 1.5 to 2 hours. It spends provider usage for every role and opens a public draft pull request on the trial repository, which CodeRabbit reviews. Answer and resume with `--detach`.
    - Maintenance takes bug fixes, not features, so the pass first commits a small fixture on a local branch of the trial clone: a `greet` option that opens an issue on the trial repository through `gh`, with a plain bug, such as an issue title that leaves out the name. It launches with `bun run live-trial --target "<bug report>" --from <fixture branch>`.
    - The bug report says the fix's tests may open issues on the trial repository and must close them, and gives no number. Triage should then write the live lines with the default allowance.
    - The tests' live runs, and the tester's, open and close issues on the trial repository. When the trial ends, the pass closes any issue the run left open and deletes the local fixture branch.
    - The pass may post one top-level comment on the trial's pull request that asks for a change.
    - Round 1's page: answer with a note, a work option on one item and a retest. Round 2's page: check what came back and what closed. Then the pass may cancel the waiting run, and runs `bun run live-trial cleanup <branch>`.
- **Off limits:**
  - pressing Merge on the trial's page, or merging its pull request any other way;
  - resetting or pushing the trial repository's `main`, and its issues other than the ones the run opened;
  - agent-workflows `main` and the Archon fork's `dev`;
  - the shared `archon serve` and its runs, and runs, Chrome or servers another session started;
  - force pushes;
  - the `gh` login, its token scopes and any credential file;
  - `~/.archon/config.yaml` and its role bindings;
  - any repository other than agent-workflows and the trial repository.
- **Permitted substitutes:** the fake forge and fake `gh` in the bun tests for what the trial can't be made to do:
  - an acceptance round after round 2, and a resume;
  - a reviewer returning a verdict that doesn't fit;
  - a response entry that names page item IDs;
  - a push after the rounds that fails;
  - a plan entry with `Live in CI: yes`;
  - the review page off with a person's top-level comment.
- **Known risk areas:**
  - Past defects clustered where a script refused a whole agent output over one field, and where a check ran after the step that could fix it. Look hardest for items that vanish from a page and for rows left `not verified` with no reason.
  - The step that changes code now owns its rechecks. A fixer that skips one leaves no later step to catch it. CI and the ranker's evidence still show it.
  - The allowance is an instruction with a record, and no script enforces it. A live test the implementor doesn't make opt-in runs with the ordinary suite, and CI's runs of a live test aren't noted. These are accepted limits.
  - A live row out of allowance stays red even when acceptance tried it live. This is an accepted limit.
  - Mended items can read worse than repaired ones, and the placement drops fewer items. The page review can rewrite or remove them.
  - With the review page off, a person's top-level comment is not acted on. This is an accepted limit.
  - The fixture changes are wide. A stub left for a removed node could hide a path that no longer runs.
  - Tester judgment is out of scope.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| acceptance-rounds: A round keeps the earlier history | INTEG-1 | - | - |
| acceptance-rounds: Convergence needs one revision, tested and ready | INTEG-1 | - | - |
| acceptance-rounds: The branch is pushed when the rounds end | INTEG-2 | - | - |
| acceptance-rounds: Rows still not verified are rechecked after the rounds (removed) | INTEG-2 | - | - |
| pack-settings-and-run-files: A run can stop after the acceptance rounds | INTEG-2 | - | - |
| review-handoff: A script checks the ranking | INTEG-3 | - | - |
| review-handoff: A script writes factory items for bad evidence and a placed ranking | INTEG-3, INTEG-4 | - | - |
| review-handoff: The placement mends a field that breaks a rule | INTEG-3 | - | - |
| review-handoff: The page review returns edits that a script applies | INTEG-4 | - | - |
| review-handoff: The script limits what an edit can do | INTEG-4 | - | - |
| review-handoff: Scripts fill the facts they own | INTEG-3 | - | - |
| review-handoff: A live test gets CI credit only when CI runs it | INTEG-8 | - | - |
| live-test-allowance: The test plan marks each live test | INTEG-8 | - | - |
| review-response: A bad response entry is mended or set aside | INTEG-5 | - | - |
| change-review: A verdict is read by its meaning | INTEG-6 | - | - |
| draft-pull-request: Unresolved threads are actionable feedback | INTEG-7 | - | - |
