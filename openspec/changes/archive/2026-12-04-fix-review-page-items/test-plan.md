## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

This change is for the Archon pack in `factory-workflows/archon/`, with one role check in `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md`. Workflow paths below are relative to `factory-workflows/archon/.archon/workflows/codagent/`. Node, file and function names are the ones `design.md` gives.

The pack has two automated layers, and both run in the archon CI job. No new suite or CI job is added.

- **Bun tests** in `factory-workflows/archon/tests/*.test.ts`, run by `bun test tests/`. They build real temporary git repositories with `tests/helpers.ts`, with fake `archon`, `gh`, `openspec` and `cloc` commands. The fake `archon` prints forge envelopes and records each call. The page tests render the page script against a small fake DOM.
- **Archon dry-run fixtures** in `implement-change/fixtures/` and `implement-maintenance/fixtures/`, run by `bun run test:fixtures`. Agent nodes are stubbed. A dry run reaches only a loop's first pass.

**Where the tests go.** New cases go in the existing file for their module when it has room under the lint's 500-line limit. `review-package.test.ts` (498 lines) and `pull-request.test.ts` (495) have none. As `factory-workflows/archon/AGENTS.md` says, those cases go in new files in `tests/`, run by the same `bun test tests/`, such as `tests/page-review.test.ts` and `tests/branch-push.test.ts`. No existing test is removed or shortened to make room. Wiring cases go in `tests/params.test.ts`, which already holds the ranking schema test.

Each risk goes to the cheapest layer that catches it:

- **Preparing the page review, applying its edits, the check and the placing** read the run's files and git, so bun tests run them against real repositories and run folders.
- **Findings across rounds and the page-off publish** call the forge, so bun tests run them with the fake `archon`.
- **The page's rendering** is code that builds markup from data. Bun tests run it with the fake DOM and assert which branch rendered and that the data went in, not the wording.
- **The push helper** is git logic, so bun tests run it against a real repository with a bare origin and a failing pre-push hook.
- **The archive link rewrite** reads and writes Markdown files and commits them, so bun tests run it against a real repository with the fake `openspec`.
- **The graph, the node settings and the setting's routing** are wiring and fixture matters.
- **Acceptance rounds counting from 1** is plain logic in `startRound`, `prepare-retest.ts`, `recordAcceptanceFailure` and `acceptanceChanges`, covered by unit tests.
- **The acceptance pass** covers real agents, Archon, GitHub and a browser:
  - the real page review reading the records and returning edits;
  - the published page with those edits applied;
  - pushes on a branch made from `origin/main`;
  - the page-off ending.

The prompt and command changes are static content and get no tests: `review-page`, `rank-review`, `repair-ranking`, `open-draft-pr`, `acceptance-test`, `acceptance-fix`, the docs and the skill's `SKILL.md`. No test checks the page's or a prompt's wording.

## Integration Tests

### INTEG-1: The page review's edits are applied, limited and checked again
- **Covers:** review-handoff:
  - "The page review returns edits that a script applies" (Decision left off by mistake);
  - "The script limits what an edit can do" (Ranked item moved into factory);
  - "Concerns the page review adds have their own source" (Factory item becomes a concern);
  - "Every item is ranked in one tier" (decisions left off with a reason).
- **Boundary:** the `prepare-page-review` and `apply-page-edits` ops of the `finish` script, with `review-page-data.ts`, `review-package.ts` and `review-inventory.ts`, over a real run folder and repository.
- **Setup:**
  - **`step-results.json`:** finalize failed.
  - **The logs:** three open decisions and one open dispute.
  - **The checklist:** one failed row.
  - **Evidence:** two screenshots and two command entries in round 1.
  - **A placed `review-attention.json`:** the finalize failure, the failed row, two of the decisions, the third left off with a reason, the dispute, an orange Risk item, and a ranker-written factory item.
  - **A second run folder** whose ranking `place-ranking` wrote, so it holds a `factory:placed` card.
- **Action:** run `prepare-page-review`, then `apply-page-edits` with edits that:
  - move the Risk item from orange to yellow, then move it into factory;
  - replace the dispute's item, leaving its details empty;
  - remove one decision with a reason, and the other with no reason;
  - move the left-off decision back to yellow;
  - remove the finalize failure, and remove the open dispute;
  - add a New finding with a slug;
  - add a factory item with a slug;
  - move the ranker's factory item to red with a slug and an item of type Failure;
  - pick one command entry as key evidence;
  - replace one "Not tried live" line and remove another;
  - name an unknown id, and name a known id with sources that don't match it;
  - replace the text of a failed step that publish added and the ranking lacked.
- **Assertions:**
  - **The data file:** each item and each `leftOff` entry has an id, each item has its sources, links are given as targets with a resolved flag, and the file lists the changed files, the artifacts folder and the run log. No forge call was made.
  - **Applied:** the move to yellow, the replacement with the dispute's details cleared, the pick, the live line replaced and the one removed, and the added text on the failed step.
  - **Left off:** the decision removed with a reason is in `leftOff` with that reason, and is not in a tier. The decision moved back is in yellow and no longer in `leftOff`.
  - **Refused or skipped:** the finalize failure, the dispute and the decision without a reason stay where they were. The move into factory leaves the Risk item in yellow. The unknown id and the mismatched sources change nothing.
  - **New sources:** the New finding and the promoted factory item each have a `finding:<slug>` source, and both are in `review/findings.json` with a print in the round's prints file. The promoted item has type Failure and no `factory:` source. The added factory item has a `factory:<slug>` source, type Factory and no questions, and is not in `review/findings.json`.
  - **Checked again:** the saved ranking passes `checkRanking`, with the dispute's questions bound as `rankingNode` binds them. An edit that left a required item below its tier is raised by the placing.
  - **Fix card:** `factory:placed` lists each skipped edit and each change the placing made. In the second run folder, the saved ranking has one `factory:placed` card, listing the first placing's changes as well.
  - **No edits:** with an empty edit list, `review-attention.json` is unchanged and no card is written. In the second run folder, the one card is unchanged.
  - **Empty key evidence:** a `pick-evidence` edit with no files leaves key evidence empty, and the ranking is saved without placing.
- **Execution:** `factory-workflows/archon/tests/page-review.test.ts`, CI archon job.

### INTEG-2: A page review script that fails falls back to the placed page
- **Covers:** review-handoff "A failed page review script leaves the page as placed".
- **Boundary:** `prepare-page-review`, `apply-page-edits` and `publishPackage`, over a real run folder and repository with the fake forge.
- **Setup:** the run folder from INTEG-1. In one case, `prepare-page-review` cannot list the files the pull request changes. In the other, `apply-page-edits` finds `review-page-data.json` corrupt.
- **Action:** run the failing op, then publish.
- **Assertions:**
  - each op returns `ok: false` with the problem, and does not exit with an error;
  - `review-attention.json` is byte for byte as it was placed;
  - the published page has a `factory:page-review` item saying the page was not reviewed, or that its edits were not applied, with the problem;
  - a later `prepare-page-review` that succeeds clears the problem, and the next page has no `factory:page-review` item.
- **Execution:** `factory-workflows/archon/tests/page-review.test.ts`, CI archon job.

### INTEG-3: Findings carry across rounds
- **Covers:** review-handoff "Concerns the page review adds have their own source" (Added concern answered).
- **Boundary:** `inventory`, `apply-page-edits`, answer recording and `publishPackage` across two publishes, with the fake forge.
- **Setup:** `apply-page-edits` adds four New findings to round 1's ranking, each linking to a range in a committed file, and `publishPackage` publishes the page. No print is written by hand.
- **Action:** answer the first, second and fourth with "Leave it for me to handle", and mark the third fixed in the response record. Change the lines the second links to, and delete the file the fourth links to. Run round 2's `prepare-ranking`.
- **Assertions:**
  - the first finding is not required in round 2;
  - the second and the fourth are required again at their tiers;
  - the third is dismissed;
  - a missing `review/findings.json` gives no required findings and no error.
- **Execution:** `factory-workflows/archon/tests/review-ranking.test.ts`, CI archon job.

### INTEG-4: The ranking script's fixes
- **Covers:** review-handoff:
  - "Only listed late commits are commit sources";
  - "A script checks the ranking" (Decision left off with a reason, Ranking leaves out an open decision);
  - "Each item has a type" (New finding);
  - "The ranking picks the key evidence";
  - "A script writes factory items for bad evidence and a placed ranking" (Ranking placed by the script, Only a tag added).
- **Boundary:** the `check-ranking` and `place-ranking` ops of the `finish` script and `publishPackage`, over a real run folder and repository.
- **Setup:**
  - a run with one late commit and one commit the finalize review covered;
  - rankings that:
    - cite the covered commit as an item's only source, and as one of two sources;
    - leave an open decision off with a reason, leave one off with an empty reason, and put a dispute in `leftOff`;
    - include a New finding;
    - pick key evidence by file id only;
    - miss a type tag on one item and nothing else;
    - miss a required decision and under-rank a failed row, and hold one valid and one invalid `leftOff` entry;
    - hold a `factory:page-review` or `factory:archive-links` item;
  - a `factory:page-review` item shown in round 1, and round 2's with the same details and with different details.
- **Action:** run `check-ranking` on each ranking, `place-ranking` on those that fail, then publish.
- **Assertions:**
  - the covered commit is removed from both items, and the item left with no source is dropped;
  - the decision left off with a reason is accepted, the empty reason is rejected naming the entry, and the dispute in `leftOff` is rejected;
  - the New finding's type is accepted;
  - each key evidence entry on the page carries the tester's own title, line and excerpt;
  - the ranking missing only a tag gets the tag and no `factory:placed` card;
  - the placed ranking's card names the decision placed in yellow and the row moved to red;
  - the placing keeps the valid `leftOff` entry and drops the invalid one, naming it on the card;
  - a ranking holding `factory:page-review` or `factory:archive-links` is rejected;
  - round 2 shows the `factory:page-review` item only when its details changed.
- **Execution:** `factory-workflows/archon/tests/review-ranking.test.ts` and `tests/review-factory.test.ts`, CI archon job.

### INTEG-5: The page renders evidence, links and rounds correctly
- **Covers:** review-page "Key evidence and screenshots", "Links go to GitHub", "Concern layout", "Screenshot comments".
- **Boundary:** `publishPackage` and `review-page.js`, rendered with the fake DOM.
- **Setup:**
  - **Evidence:** two rounds, with screenshots and command entries in each. Key evidence picks one command entry and one screenshot from round 1. One concern names a command entry from round 2.
  - **Links:** the header's pull request link, an "On GitHub" link, a GitHub link in an item's text, and the contents list.
  - **An old run** whose first round is saved as round 0.
- **Action:** render the pages. Click the concern's evidence link, and press Next in the viewer from round 1's first screenshot.
- **Assertions:**
  - each picked entry renders in full once, in key evidence, and as a one-line link under round 1;
  - the concern's "More" has a link to the round 2 entry, not the entry's command and excerpt, and the click opens the collapsed entry;
  - Next reaches the picked screenshot;
  - each command entry has a "Full output" link whose href is its output file's path relative to the page, opening in a new tab;
  - every link that leaves the page has `target="_blank"`, and the contents list and concern links do not;
  - the rounds are headed Round 1 and Round 2, and the old run's first round is headed Round 0;
  - a comment on a picked command entry goes with the feedback once.
- **Execution:** `factory-workflows/archon/tests/review-page-sections.test.ts`, CI archon job.

### INTEG-6: Publishing with the page off
- **Covers:**
  - pack-settings-and-run-files "A run with the page off ends after finalize";
  - draft-pull-request "Each round's publish rewrites the generated description" (Page off);
  - review-handoff "The run's state line" (Page turned off and finalize failed), "Every run whose acceptance rounds end writes a review page" (Page turned off).
- **Boundary:** the `publish-review-package` op with `review_page: false`, and `end-run`, with the fake forge.
- **Setup:** two run folders, one where every step passed and one where finalize and the archive failed. Each has an issue URL.
- **Action:** publish with the page off, then run `end-run`.
- **Assertions:**
  - the description has the summary, the issue link and the state line, and no page entries;
  - the state line says the run succeeded in the first, and in the second says it needs attention and names finalize and the archive, with no count of red items;
  - no `review-page*.html`, `review-attention.json` or `review-package.md` is written;
  - `end-run` succeeds for the first and fails for the second.
- **Execution:** `factory-workflows/archon/tests/review.test.ts` or a new `tests/review-page-off.test.ts`, CI archon job.

### INTEG-7: Every push targets the branch of the same name
- **Covers:**
  - acceptance-rounds "No push from the base branch", "A fix is pushed without force";
  - draft-pull-request "Agents write the pull request files and the workflow pushes".
- **Boundary:** the push helper in `pull-request.ts` with `git-network.ts`, against a real repository and a bare origin.
- **Setup:**
  - a branch created from `origin/main`, so its merge ref is `main`;
  - a branch with no upstream;
  - a branch whose upstream already names itself;
  - the repository on `main`;
  - a run folder with and without `pull-request.json` naming a base;
  - a remote whose default branch cannot be read;
  - a failing pre-push hook, and a fake credential refusal.
- **Action:** push each case.
- **Assertions:**
  - the branch from `origin/main` is pushed to its own name, its upstream is set to it, and `origin/main` is unchanged;
  - the branch with no upstream is pushed to `origin` with its upstream set;
  - the push from `main` is refused without pushing, saying it will not push the base branch, as a failure that needs a person;
  - the base in `pull-request.json` is used when it exists;
  - the unreadable default branch refuses the push without pushing, as a failure that needs a person;
  - the hook failure reports a repairable failure, and the credential refusal reports one that needs a person.
- **Execution:** `factory-workflows/archon/tests/branch-push.test.ts`, CI archon job.

### INTEG-8: The archive keeps relative links working
- **Covers:** change-archive "The archive keeps relative links working", "A failed link rewrite does not stop the archive".
- **Boundary:** `archiveChange`, `commitArchive` and `verifyArchive` in `archive.ts`, against a real repository with the fake `openspec` moving the change folder.
- **Setup:** a change whose documents, including a nested `specs/<capability>/spec.md`, hold:
  - a link to a pack file with a line anchor;
  - a reference-style link outside the folder;
  - a link to `./design.md`;
  - a full URL and a link starting with `/`;
  - a relative link inside a fenced code block and one in inline code;
  - a link to a file that does not exist.
- **Action:**
  - archive the change, then run the archive again as a resume;
  - in a second repository, make one document read-only, so the rewrite cannot write it while git can still read it, and archive;
  - in a third repository, fail the archive commit with a hook after the rewrite, then retry the archive as a feedback round does.
- **Assertions:**
  - the outside links, the reference link and the broken link point one level deeper, with their anchors;
  - the other links and the code are unchanged;
  - the archive commit holds the rewritten files, and `verifyArchive` passes;
  - the resume changes no link;
  - in the second repository, every document's links are as they were, the archive is committed, `verifyArchive` passes, `archive/state.json` records the problem, and the published page has a `factory:archive-links` item;
  - in the third repository, the retry changes no link again, and a recorded link problem is carried into the retry's state.
- **Execution:** `factory-workflows/archon/tests/archive.test.ts`, CI archon job.

### INTEG-9: The workflow graph, node settings and the setting's routing
- **Covers:**
  - review-handoff "The page review checks each page before it is published", "A page review agent that fails outright fails the run", "A failed page review script leaves the page as placed" (Preparing the review fails);
  - pack-settings-and-run-files "The review page is a setting", "Agent nodes name a role with a tier fallback", "Agents and scripts share named run files", "The review wait is a setting", "A maintenance launch needs only the target";
  - draft-pull-request "Agents write the pull request files and the workflow pushes".
- **Boundary:** the blocks' YAML (`review-package/review-package.yaml`, `review-rounds/review-rounds.yaml`, `draft-pr/draft-pr.yaml`, `implement-change/implement-change.yaml`, `implement-maintenance/implement-maintenance.yaml`, `.pack/pack.yaml`), `params.ts`, and the routing between nodes.
- **Setup:**
  - **Wiring tests** read the parsed YAML.
  - **Fixtures:**
    - update every fixture that stubs `rank-review` or `repair-ranking` for the new `keyEvidence` and `leftOff` schema;
    - stub `prepare-page-review`, `review-page` and `apply-page-edits` in the fixtures that reach publish, in both fixture folders;
    - stub the draft push nodes in every fixture that reaches `publish-draft-pr`;
    - a fixture with `review_page: false`;
    - a fixture where `prepare-page-review` returns `ok: false`;
    - a fixture where `review-page` fails;
    - `draft-pr-blocked`, where `open-draft-pr` reports blocked;
    - a fixture where `push-draft-branch` fails with a hook failure.
- **Action:** run the wiring tests and `bun run test:fixtures`.
- **Assertions:**
  - **`review-page`:** `model: ['@lead', large]`, `context: fresh`, `mutates_checkout: false`, `retry` with one attempt on `schema_unmet`, and the edits schema. No node names `@crosscheck`.
  - **Order:** `prepare-page-review` runs after the check, recheck or placing, and `apply-page-edits` after `review-page`.
  - **Settings:** `review_page` defaults to `true`, a value other than `true` or `false` is refused before any node runs, and both entry workflows pass it to `codagent-setup` and `codagent-review-rounds`.
  - **Page off:** the fixture skips `review-package` and `wait-for-review` even with `review_wait` on, and reaches `publish-review-package` and `end-run`.
  - **Failed prepare:** the fixture skips `review-page` and `apply-page-edits` and reaches `publish-review-package`.
  - **Failed page review:** the run fails at `review-page`.
  - **Draft push:** `push-draft-branch` runs before `publish-draft-pr`. The hook-failure fixture runs `repair-draft-push`, resuming `open-draft-pr` with `output_format: repair`, then `recheck-draft-push`. In `draft-pr-blocked`, `push-draft-branch` is skipped and `publish-draft-pr` fails with the blocked reason.
  - **Happy path:** `happy-path`, `ranking-repaired` and `ranking-placed` reach `publish-review-package` through the three new nodes.
- **Execution:** wiring cases in `factory-workflows/archon/tests/params.test.ts`; fixtures in `implement-change/fixtures/` and `implement-maintenance/fixtures/`; CI archon job.

## End-to-End Tests

None automated. The real path needs live agents, GitHub, a browser and a running Archon. The acceptance pass covers it with the two live trials in the envelope below.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - scratch repositories with bare remotes;
  - run folders written by the publisher from prepared data, viewed in headless Chrome at desktop and phone widths, one browser at a time;
  - the trial repository `pacaplan/archon-live-trial` through `bun run live-trial` in `factory-workflows/archon/`.
- **Credentials and secrets:** the `gh` login and the agents' provider logins on this machine. Run `gh` and pushes with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - local scratch repositories, Archon homes and run folders, removed when done;
  - **two live trials, one at a time.** Each spends provider usage for every role and opens a public draft pull request on the trial repository, which CodeRabbit reviews. Each is cleaned up with `bun run live-trial cleanup <branch>`. Answer and resume runs with `--detach`.
    1. **A change trial with the review wait on**, about 60 to 90 minutes. It runs to the first page. The pass answers it once with feedback, from the page, the Archon CLI or the UI, and lets the feedback round publish its page, so the page review runs twice. It may then cancel the waiting run. To exercise the link rewrite live, the pass may commit a relative link out of the trial change's folder on a local branch of the clone and start the trial with `--from` that branch.
    2. **A maintenance trial with `--input review_page=false`**, about 20 to 30 minutes, with a small target. The pass records the trial repository's `main` before and after. It checks that the run's pushes went to the trial branch, and that the run ended after finalize with the description and no page.
- **Off limits:**
  - merging either trial's pull request;
  - resetting or pushing the trial repository's `main`. If it moves, the pass reports it and does not reset it;
  - agent-workflows `main` and the fork's `dev`;
  - the shared `archon serve` and its runs, and runs, Chrome or servers another session started;
  - force pushes;
  - the `gh` login, its token scopes and any credential file;
  - `~/.archon/config.yaml` and its role bindings;
  - the agent-evals repository.
- **Permitted substitutes:** the fake forge, fake `gh` and failing hooks in bun tests for:
  - expired credentials on the first push;
  - a hook failure on the first push;
  - a remote whose default branch cannot be read;
  - a page review that fails outright, as a failing stub in a fixture.

  None of these can be made to happen live without breaking a login or the trial repository.
- **Known risk areas:**
  - An earlier fresh-reader check that handed findings back to the ranker made pages worse. The page review must not.
  - An edit can land on the wrong item when ids and sources drift.
  - A factory item can become a public issue, so the page review must not copy private details of the run's repository from the run log.
  - A strong model tends to review the code anyway. The pass checks the page review session's time and which diffs it read.
  - The base guard could refuse a push it should allow.
  - The link rewrite could misread unusual Markdown.
  - The page review's real output is seen only on the binding the local config has today, not on the strongest model. This is an accepted limit.
  - A run resumed mid-acceptance across the upgrade mixes round-0 and round-1 files. This is an accepted limit.
  - The trial repository's `main` still holds commits from the earlier stray push. This is an accepted limit.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| review-handoff: The page review checks each page before it is published | INTEG-9 | - | - |
| review-handoff: The page review returns edits that a script applies | INTEG-1 | - | - |
| review-handoff: The script limits what an edit can do | INTEG-1 | - | - |
| review-handoff: A failed page review script leaves the page as placed | INTEG-2, INTEG-9 | - | - |
| review-handoff: A page review agent that fails outright fails the run | INTEG-9 | - | - |
| review-handoff: Concerns the page review adds have their own source | INTEG-1, INTEG-3 | - | - |
| review-handoff: Only listed late commits are commit sources | INTEG-4 | - | - |
| review-handoff: Every run whose acceptance rounds end writes a review page | INTEG-6, INTEG-9 | - | - |
| review-handoff: Every item is ranked in one tier | INTEG-1, INTEG-4 | - | - |
| review-handoff: Each item has a type | INTEG-4 | - | - |
| review-handoff: A script checks the ranking | INTEG-4 | - | - |
| review-handoff: The ranking picks the key evidence | INTEG-4 | - | - |
| review-handoff: A script writes factory items for bad evidence and a placed ranking | INTEG-1, INTEG-4 | - | - |
| review-handoff: The run's state line | INTEG-6 | - | - |
| review-page: Key evidence and screenshots | INTEG-5 | - | - |
| review-page: Links go to GitHub | INTEG-5 | - | - |
| review-page: Concern layout | INTEG-5 | - | - |
| review-page: Screenshot comments | INTEG-5 | - | - |
| acceptance-rounds: No push from the base branch | INTEG-7 | - | - |
| acceptance-rounds: A fix is pushed without force | INTEG-7 | - | - |
| draft-pull-request: Agents write the pull request files and the workflow pushes | INTEG-7, INTEG-9 | - | - |
| draft-pull-request: Each round's publish rewrites the generated description | INTEG-6 | - | - |
| change-archive: The archive keeps relative links working | INTEG-8 | - | - |
| change-archive: A failed link rewrite does not stop the archive | INTEG-8 | - | - |
| pack-settings-and-run-files: The review page is a setting | INTEG-9 | - | - |
| pack-settings-and-run-files: A run with the page off ends after finalize | INTEG-6, INTEG-9 | - | - |
| pack-settings-and-run-files: Agent nodes name a role with a tier fallback | INTEG-9 | - | - |
| pack-settings-and-run-files: Agents and scripts share named run files | INTEG-1, INTEG-9 | - | - |
| pack-settings-and-run-files: The review wait is a setting | INTEG-9 | - | - |
| pack-settings-and-run-files: A maintenance launch needs only the target | INTEG-9 | - | - |
