# Design

## Context

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are relative to `factory-workflows/archon/.archon/workflows/codagent/` unless they start with `factory-workflows/` or `human-workflows/`. `codagent-implement-change` is composed of blocks, each a workflow in its own folder, included by `implement-change/implement-change.yaml`.

The review page that ends a run is built in the `review-rounds` block (`review-rounds/review-rounds.yaml`). Each round includes the `review-package` block (`review-package/review-package.yaml`), then publishes:

```
review-package block:
  prepare-ranking -> rank-review -> check-ranking -> [repair-ranking -> recheck-ranking -> place-ranking]
    -> prepare-reader -> read-review -> flag-items -> rewrite-items -> apply-rewrite
review-rounds block:
  start-round -> … -> review-package -> publish-review-package -> wait-for-review
```

- **Inventory.** `prepare-ranking` (op `prepare-ranking` of the `finish` script, `.shared/scripts/finish.ts`) builds the required items in `.shared/lib/review-inventory.ts`, each with a minimum tier. It writes `review/required.json`, `review/evidence.json`, `review/media-problems.json`, `review/prints-round-<n>.json`, `review/human-checks.json` and `review/answered.json`.
- **Ranking.** `rank-review` (`@reviewer`, fresh session) returns red, orange and yellow arrays under a strict output schema, `&ranking` in `review-package/review-package.yaml`. `repair-ranking` uses the same schema.
- **Check and fallback.** `checkRanking` and `placeRanking` live in `.shared/lib/review-package.ts`. `settleQuestions`, `recommendsWork` and `standardQuestion` live in `.shared/lib/review-questions.ts`. `rankingNode` in `.shared/lib/finish-run.ts` writes the checked or placed ranking to `review-attention.json`. `placeRanking` ends by checking its own result and throws if that fails.
- **Reader check.** Five nodes in the `review-package` block, using `.shared/lib/review-reader.ts` and the commands `review-package/commands/read-review.md` and `rewrite-items.md`. `publish-review-package` depends only on the `review-package` include node.
- **Publisher.** `.shared/lib/publish-review.ts`:
  - `redConcerns()` forces every step failure into red;
  - `visible()` adds `standardQuestion` to any item without one;
  - `stateLine` counts red;
  - `recap()` writes the "Since round" list;
  - `renderPage` passes the tiers to `pageHtml`.
- **The page.** `review-page.js`, `review-page.css`, and the inlined `review-send.ts`, which sends answers.
- **The round.** `.shared/lib/review-round.ts`.
  - `startRound` parses the answer.
  - `begin()` files follow-up issues through `tools.forge.call(OPS.createIssue, …)` and starts the next round.
  - `merged()` ends the run.
  - `handleRefusal` starts a round after a refusal that needs a new head, and otherwise waits again on the same page.
- **Page lookups.** `.shared/lib/review-pages.ts`:
  - `publishedItems` reads a page's red, orange and yellow items;
  - `sharedSources` maps an answered code to the sources its shared question covers, and skips items without questions.
- **The response check.** `checkResponse` in `.shared/lib/review-work.ts` rejects a response entry whose item is not a source on the page's three tiers.

Several modules are at the lint's 300-line limit: `review-package.ts` (299), `review-round.ts` (296) and `review-inventory.ts` (292). Several test files are at or near its 500-line limit for tests: `review-page.test.ts` (500), `review-package.test.ts` (497) and `review.test.ts` (494).

Acceptance rounds run inside the `acceptance` block's loop (`acceptance/acceptance.yaml`):

```
reset-round-evidence -> acceptance-test -> wait-ci / check-round-evidence -> acceptance-handoff -> acceptance-gate
  -> clear-retest-reason -> acceptance-fix -> check-acceptance-progress -> acceptance-review (review-cycle block) -> acceptance-push
```

- `acceptance-test` and the feedback block's `retest-journeys` both run `.shared/commands/acceptance-test.md`.
- `acceptance-review` includes the `review-cycle` block with `mode: acceptance`. That block runs `.shared/scripts/prepare-review.ts` and passes `feedback_revisions: $prepare-review.output.revisions` to `review-change` (`.shared/commands/review-change.md`) in every mode.

Two parts of the loop see the base branch's commits:

- The tester sizes a later round from `acceptance-tested-revision.txt` to HEAD. When that file is missing or unreadable, it explores the whole change.
- `prepare-review` in acceptance mode diffs from the start revision to the working tree, leaving out the change folder.

Both therefore include commits a base merge brought in. Feedback rounds already avoid this: `feedbackScope` and `reviewRevisions` in `.shared/lib/review-revisions.ts` drop the base branch's commits, found by `baseRevisions`, and show merges with `--remerge-diff`. `reviewRevisions` throws on a revision git cannot read.

## Goals / Non-Goals

**Goals:**

- Failed steps get tiers by cause, and only a wrong change or a wrong merge is red.
- Factory items (type Factory, no tier) get their own section, an optional "File issue", and rest after their page.
- Features that only tests checked go on a "Not tried live" list, and a gap is a concern only by area.
- An item gets a question only when an answer changes what the run does. Otherwise it gets a note box.
- Each item has a summary and collapsed details.
- The reader check is removed.
- Acceptance rounds and their reviews cover only the branch's own changes. The acceptance fixer reads the round's CI report, and it names in its retest note what a base merge needs retested.

**Non-Goals:**

- A separate agent that writes the page's text.
- Leaving open decisions or disputes off the page.
- Filing factory issues without the reviewer's choice, or searching for an existing issue first.
- A setting for the repository that factory issues go to.
- Fixing the factory bugs that factory items report.

## Approach

### Data

- **Item.** `detail` is replaced by `summary` (about 400 characters) and `details` (optional, may be empty). Every reader of `item.detail` changes:
  - prints;
  - `PageItem`;
  - the follow-up issue body;
  - the Late commit check;
  - the page;
  - the fallback's placed and merged items.
- **Ranking** gains two arrays:
  - `factory: Item[]`, with empty `questions` and no tier;
  - `notTriedLive: { feature: string; tests: string; source: string[] }[]`. `source` holds the checklist row IDs the line covers and may be empty.
- **A factory item's type and code.**
  - Its type starts with `Factory`, then lists the type of each required item it stands in for, such as `Factory, Agent decision`.
  - Its sources hold exactly one `factory:<slug>` code. That code identifies the item in `review/factory-shown.json`, in a `file-issue` choice and in the issue's marker. Its other sources are the decisions, disputes or `failure:acceptance` it stands in for.
  - `Factory` appears only in the `factory` array.
- **The strict schema.** The `&ranking` schema in `review-package/review-package.yaml` changes to match. Both `rank-review` and `repair-ranking` use it. Every field stays required: `details` may be `""`, and `factory` and `notTriedLive` may be `[]`.
- **RequiredItem's minimum tier** gains two values:
  - `list`: a checklist row that is not verified but names an existing test, when finalize passed with its checks. It is covered by a `notTriedLive` line or by any item that lists it. The required item carries the row's evidence as `tests`. `checklistItems` currently makes such a row a yellow item.
  - `any`: the failed acceptance, `failure:acceptance`. It is covered by an item at any tier, or by a factory item that lists it.
- **Other minimum tiers.**
  - Follow-up and description failures go to orange.
  - Other step failures stay red.
  - Bad acceptance evidence (`review-media`) leaves the step failures, and its factory item takes its place.
  - The `failures` map's acceptance line becomes "Acceptance didn't end ready after <n> rounds.", where n is the number of rounds that ran. No text the pack writes uses "converge".
- **Choice** (a saved answer entry) gains two option IDs:
  - `file-issue`, sent for a factory item whose box is checked, with the item's `factory:<slug>` code and the optional note. It gets an `issue` link once filed.
  - `note`, sent for each item shown without a question, with its note, which may be blank. A blank `note` asks for no work, so the item rests like a "keep", for every source it covers. A non-blank one reaches the round as feedback.

### Question rules

- `.shared/lib/review-questions.ts` separates two option sets:
  - **No-work options:** keep, leave, drop. A question made only of these is rejected.
  - **Resting options:** the no-work ones, plus follow-up and a blank `note`. An answer made only of these rests the item.
- `recommendsWork` counts any recommended option outside the resting options as work. A yellow item whose recommended option asks for work moves to orange, as today.
- **The late commit exception.** With review off, an item whose sources are all late commits, with no journey to retest them, may have no question at any tier. An item that also covers a decision, dispute or failure gets no exception.
  - `checkRanking` and `placeRanking` both take the run's `review` flag. `rankingNode` already receives it as `input.review`.
- `settleQuestions` with review off removes a question that dropping "Run a review round" leaves with only no-work options. That holds for orange items too.

### Ranking

- **Reader check removed.** Remove the nodes `prepare-reader`, `read-review`, `flag-items`, `rewrite-items` and `apply-rewrite` from the `review-package` block. Delete:
  - `review-reader.ts`;
  - `review-package/commands/read-review.md` and `rewrite-items.md`;
  - `readerNode` and its helpers in `finish-run.ts`;
  - the `finish` ops `prepare-reader`, `flag-items` and `apply-rewrite`.

  `publish-review-package` keeps its dependency on the `review-package` include node.
- **`review-package/commands/rank-review.md`.**
  - The rules proposal item 5 names go.
  - It describes factory items, their code, stand-ins, the list, a gap by area, and summary and details.
  - It tells the ranker to read the risk areas and authorized live checks from the change's `test-plan.md` "Acceptance Testing Envelope" section. No parser is added.
  - It tells the ranker to read `review/factory-shown.json` and reuse an earlier factory item's code for the same problem.
- **`checkRanking` adds these checks:**
  - a summary over 600 characters;
  - a question made only of no-work options;
  - a red or orange item without a question, outside the late commit exception;
  - **factory items:**
    - a `Factory` type outside the `factory` array;
    - a factory item without exactly one `factory:<slug>` source, or with questions;
    - a factory item listing any required item other than a decision, a dispute or `failure:acceptance`, which is rejected naming that item;
  - a `notTriedLive` entry without a feature or tests, or whose source is not a checklist row;
  - every `list` row must be covered.

  A factory item that lists a required decision, dispute or acceptance counts as covering it. Its type must hold that item's type, as for any merged item. The Late commit check looks for the shortstat and `Tests:` in the summary and details together.
- **`placeRanking` (the fallback)** keeps:
  - the agent's valid items, questions, factory items and list lines;
  - the agent's tier for a failure placed at or above its minimum, including acceptance in yellow.

  It also:
  - places a missing failed acceptance red;
  - adds a `notTriedLive` line for each uncovered `list` row, using the row's behavior as the feature and its `tests` as the tests;
  - removes a no-work-only question from a yellow item;
  - gives the standard question to a red or orange item without a valid one, outside the late commit exception;
  - appends text it merges into an item, from a merged failure or an attached source, to `details`, never to `summary`;
  - as its last step before its own check, trims each summary to at most 400 characters, at the last sentence end, or at a word when the first sentence is longer, and moves the rest to the start of `details`.
- **The placed-ranking item.** Whatever places the ranking adds `factory:placed`: the `place-ranking` op, and `rankingForPublication` when no ranking was saved. Its summary says a script placed the items, so their tiers may be off. Its details list the problems from `checkRanking` of the repaired ranking. `place-ranking` already receives that ranking as `result`, so it recomputes the problems.

### Publisher

- **Tier-aware placement.** `redConcerns` is replaced. A step failure that no concern and no factory item covers is placed at its required tier: acceptance red, follow-up and description orange, others red. A failure a concern already covers keeps the ranker's tier and still gets its fail line. A factory item that stands in for the failed acceptance gets no fail line.
- **Bad evidence.** The publisher adds `factory:review-media` from `review/media-problems.json` when that file lists problems. Its details list each bad or duplicate record and why. `stepFailures` no longer reports `review-media`.
- **Factory items already shown.**
  - It drops a script-written item (`factory:review-media`, `factory:placed`) shown on an earlier page when its print, its problem list, is unchanged.
  - It drops a ranker-written item whose code an earlier page showed, but only when every other source it lists is resting. When it lists a decision, dispute or acceptance that changed since that page, or one that is new, the item shows.
  - It records each factory item it shows in `review/factory-shown.json` as `{ round, code, print, sources }`. Only entries from earlier rounds count, so republishing the same round keeps its items.
- **Stood-in items rest.** A decision, dispute or acceptance that a shown factory item listed counts as answered with no work from that round. The inventory reads `review/factory-shown.json` alongside the answers files, and compares the item's print in that round's `review/prints-round-<n>.json`. It is not required again until its own print changes.
- **Other changes.**
  - `visible()` no longer adds a question to yellow or factory items, or to an item under the late commit exception.
  - The concern count and `stateLine` leave out factory items.
  - `review-attention.json` holds the published ranking, factory items and list included.
- **Prints.** A print is built from type, title, summary, details, fail line and the step's problems. A log entry's required item still takes its title from the entry's heading.

### Page

- **`review-page.js` and `review-page.css`** render the new structure:
  - the content order the spec gives;
  - the "Not tried live" section, shown with or without screenshots;
  - "Factory problems", after the concerns, open, with every type tag (Factory first) and an unchecked "File issue" box with a note;
  - a summary with details and named command evidence under "More";
  - a note box on any item without a question;
  - the contents list with the new sections and counts;
  - the Merge dialog's count of factory issues to file.
- **Merge with no concerns.** When no red or orange items are on the page, Merge sends at once with the `file-issue` choices.
- **`review-send.ts`.**
  - Feedback sends every answer, a `note` choice for each item without a question, and the `file-issue` choices. The note box never blocks sending.
  - Merge sends only the `file-issue` choices.
- **The answered page** shows the `file-issue` choices and notes, locked.

### Round

- **Page lookups and the response.**
  - `publishedItems` reads factory items too, with `PageItem` holding `summary` and `details`, so filing and the recap can find a factory item by its code.
  - `sharedSources` treats an item without questions as sharing all of its sources, other than unlinked ones, so its blank `note` rests each one.
  - `responseSources` in `review-work.ts` also accepts the page's factory sources, so the implementor's acknowledgement of a factory item never fails `check-response`.
  - `feedback/commands/address-feedback.md` says a `file-issue` choice was filed by the workflow and asks for no change and no response, and a blank `note` means accepted with no response needed. A filled `note` is feedback like any note.
  - `recap()` says a factory issue was filed, separately from a follow-up issue.
  - `answeredEntry` writes a blank `note` as accepted, not as the option ID.
- **Answers.**
  - `parseAnswer` keeps `file-issue` choices on a merge answer. It currently drops all answers on a merge.
  - A plain-text answer keeps the `file-issue` choices already saved for the page. A later answer from the page replaces them, since the page sends its boxes' current state.
- **A new module, `.shared/lib/review-factory.ts`,** builds factory issue requests:
  - the destination is fixed: host `github.com`, repository `Codagent-AI/agent-workflows`;
  - the marker is `<!-- codagent factory: <owner/repo>#<number> <code> -->`;
  - the title is the item's title;
  - the body holds the summary, details, the note, the pull request link and the run's ID.
- **One filing helper.** `filePageFollowUps` becomes a helper that files a page's choices for a given set of option IDs. It returns each refused request with its title, body and problem.
- **Filing in a feedback round.** `begin()` files both `follow-up` and `file-issue` choices. A refusal records the `follow-up` step failure, which is orange and retried each round under the existing `followUpsLeft` rule. The "Since round" list names filed factory issues with their links.
- **Filing after a merge.** `merged()` files the page's `file-issue` choices only when `review/outcome.json` does not exist yet, so the run files once.
  - Filing happens after the merge succeeds and before the run writes the outcome.
  - For each refusal, it writes the issue's title and body to `review/unfiled-issues.md`. The outcome reason names the unfiled issues and that file.
  - `end-run` still reports `succeeded: true`.
  - A later start on the merged pull request finds the outcome and files nothing.
  - A resumed run that stopped between the merge and the outcome files again, and the marker keeps an issue already filed from being filed twice.
- **Other ways a merge ends the run.**
  - When `startRound` finds the pull request already merged and the incoming answer is a merge, it records the answer and runs `merged()`, so its choices are filed.
  - A refusal that `handleRefusal` turns into a round goes through `begin()`, which files the saved choices.
  - A refusal that waits again keeps them saved for the next answer.

### Acceptance scope

- **The tester's scope.** `acceptance/scripts/reset-round-evidence.ts` gains an output, `own_changes`.
  - In a later round, it checks that `acceptance-tested-revision.txt` holds a revision git can read. If so, it runs `refreshBase`, then `reviewRevisions` from that revision to HEAD, and lists the branch's own revisions one per line with their subjects.
  - In round 0, or when the file is missing, empty or unreadable, `own_changes` is empty. The output then says why, and the tester explores the whole change, as it does today.
  - `acceptance-test` receives `own_changes` as an input. `retest-journeys` in `feedback/feedback.yaml` binds it to `""`.
  - `.shared/commands/acceptance-test.md` tells the tester to:
    - size later rounds from those revisions, reading merges with `git show --remerge-diff`;
    - recheck what `acceptance-retest-reason.txt` names in every round;
    - not report a problem that the base branch brought in and the branch did not cause.
- **The fixer.** `acceptance-fix` in `acceptance/acceptance.yaml` receives `ci_report: { from: $wait-ci.output.report, if_skipped: "none" }`. `acceptance/commands/acceptance-fix.md` tells it to fix what the CI report shows. After merging the base branch, it checks what the base branch changed, fixes what the change now needs, and names the features those changes could affect in `acceptance-retest-reason.txt`.
- **The round review.**
  - In acceptance mode, `reviewScope` in `.shared/scripts/prepare-review.ts` uses `feedbackScope` after `refreshBase`. It returns its `revisions`, and its `files` joined with the files that have uncommitted changes from `git diff --name-only HEAD`, leaving out the change folder, with no duplicates.
  - The `review-cycle` block already passes `revisions` to `review-change` as `feedback_revisions`.
  - `.shared/commands/review-change.md` inspects the listed revisions one at a time in acceptance rounds as in feedback rounds, and the uncommitted files with `git diff HEAD`.

### Skill

- In `human-workflows/archon/plugin/skills/implement-change/SKILL.md`, the merge report also names each factory issue the run could not file, and `review/unfiled-issues.md`.
- The plugin version goes up in `plugin/.claude-plugin/plugin.json` and `plugin/.codex-plugin/plugin.json`.

### Module layout

New code goes in new modules so existing files stay within the lint limits:

- `review-factory.ts`:
  - script-written factory items;
  - factory source and code rules;
  - the shown record and resting;
  - issue requests.
- `review-list.ts`:
  - `list` coverage;
  - the fallback's list lines;
  - summary trimming.

`review-package.ts`, `review-round.ts`, `review-inventory.ts` and `publish-review.ts` call into them.

## Decisions

- **Ranker-written factory items rest by code, script-written ones by print.** The ranker rewords its items each round, so comparing text would bring them back on most pages. It reads earlier pages' factory items and reuses a code for the same problem. The alternative, resting by text, needs no ranker judgment but brings the items back almost every time.
- **A reused code never hides a changed required item.** The publisher drops a shown code only while every stood-in source still rests, so a decision that changed shows again even when the ranker reuses the code.
- **Script items are written by code, not required of the ranker.** The publisher writes the bad-evidence item and whatever places the ranking writes the placed-ranking item. The ranker can neither drop them nor word them wrong, and the check needs no rule for them.
- **Risk areas come from the test plan as text.** The ranker reads the envelope section itself. Whether a gap is a concern by area is the ranker's judgment, and the check doesn't enforce it.
- **An unfiled factory issue after a merge doesn't fail the run.** The merge is the outcome that matters. A failed run would send the `implement-change` skill to investigate and resume a merged run. The reason and `review/unfiled-issues.md` carry the issue instead.
- **Factory filing reuses the follow-up loop** and its marker-based resume, instead of a second filing path.
- **The tester's scope comes from a script output on the existing first node of the round**, not a new node. It reuses `reviewRevisions` as feedback rounds do, and keeps today's fallback when the tested revision cannot be read.
- **The implementor owes no response for a filed factory issue or a blank note,** and the response check accepts one when it is given.

## Risks / Trade-offs

- **A ranker that gives a new problem an old code hides it,** for the rest of the run, when the item stands in for nothing open. Accepted: the ranker sees the shown codes and their text.
- **A stood-in decision or dispute comes back only when its heading changes,** as an answered entry does today. Its print takes the title from the entry's heading, not its body. Accepted: changing that would change how every answered entry rests.
- **A run whose forge cannot reach github.com can't file factory issues.** In a feedback round the issue shows as an orange failure. After a merge it is listed as unfiled. Accepted.
- **Risk areas are judged by the ranker,** so a gap can still be ranked as a concern feature by feature. The check can't tell the difference, and the summary and list rules keep such items short.
- **`refreshBase` in `reset-round-evidence` adds a fetch to every later round.** If the fetch fails, the scope uses the base ref the run already has, as `prepareRanking` does.
- **`review-attention.json` changes shape.** Nothing outside the pack reads it.

## Migration Plan

- No data migration.
- A run that started before this change and resumes after it may show an answered item once more, because prints now use summary and details.
- Removing the reader nodes removes the files `review/reader-items.md`, `review/reader-flags.json` and `review/ranking-before-rewrite.json` from new runs.

## Verification

- **Where the tests go.** Tests are added to the existing suites, and static content is never tested. Where a test file has no room under the 500-line limit, the new cases go in a new `tests/<name>.test.ts` file beside it, as `factory-workflows/archon/AGENTS.md` says. No existing test is removed or shortened to make room. The test plan names the files.
- **What they cover:**
  - tiers by cause and the `any` and `list` minimums;
  - the question rules and the late commit exception;
  - summary length and trimming;
  - factory codes, types, sources and stand-ins;
  - the fallback's invariants;
  - publisher placement and resting;
  - filing on feedback and after a merge;
  - the response check and page lookups;
  - the page's sections and payloads;
  - acceptance scope;
  - the workflow wiring.
- **Fixtures.** Every fixture that stubs `reset-round-evidence`, `rank-review`, `repair-ranking` or a reader node is updated for the new outputs and graph.
- **Removed:** the reader-check tests.

## Open Questions

None.
