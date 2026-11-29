## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

This change is for the Archon pack in `factory-workflows/archon/`, with one line in the `codagent-archon` plugin's `implement-change` skill in `human-workflows/archon/`. Workflow paths below are relative to `factory-workflows/archon/.archon/workflows/codagent/`. Node, file and function names are the ones `design.md` gives.

The pack has two automated layers, and both run in the archon CI job. No new suite or CI job is added.

- **bun tests** in `factory-workflows/archon/tests/*.test.ts`, run by `bun test tests/`. They build real temporary git repositories with `tests/helpers.ts`, with fake `archon`, `gh`, `openspec` and `cloc` commands. The fake `archon` prints forge envelopes and records each call. The page tests render the page script against a small fake DOM.
- **Archon dry-run fixtures** in `implement-change/fixtures/`, run by `bun run test:fixtures`. Agent nodes are stubbed. A dry run reaches only a loop's first pass.

**Where the tests go.** `review-page.test.ts` (500 lines), `review-package.test.ts` (497) and `review.test.ts` (494) have no room under the lint's 500-line limit for tests. As `factory-workflows/archon/AGENTS.md` says, the new cases go in new files in `tests/`, run by the same `bun test tests/`. No existing test is removed or shortened to make room. The new files are:

- `tests/review-ranking.test.ts`;
- `tests/review-factory.test.ts`;
- `tests/review-filing.test.ts`;
- `tests/review-page-sections.test.ts`;
- `tests/acceptance-scope.test.ts`.

Wiring cases go in `tests/params.test.ts`, which already holds the ranking schema test. The reader-check tests are removed from `tests/review.test.ts`.

Each risk goes to the cheapest layer that catches it:

- **The inventory, check, fallback and publisher** read the run's files, git and the forge, so bun tests run them against real repositories and run folders.
- **Filing, answers and the response check** call the forge or read pages, so bun tests run them with the fake `archon`, which can accept or refuse each operation.
- **The page's rendering and sending** are code that builds markup and payloads from data. bun tests run them with the fake DOM and assert which branch rendered and that the data went in, not the wording.
- **The acceptance and review scope** is git logic, so bun tests run it against a real repository with a bare origin.
- **The graph and node inputs** are fixture and wiring matters.
- **The acceptance pass** covers real agents, Archon, GitHub and a browser:
  - the real ranker writing factory items, summaries and the list;
  - the tester sizing a round from `own_changes`;
  - the page's look;
  - one real factory issue.

The prompt changes are static content and get no tests: `rank-review`, `repair-ranking`, `acceptance-test`, `acceptance-fix`, `review-change`, `address-feedback` and the skill's `SKILL.md`. No test checks the page's or a prompt's wording, including that the page never says "converge".

## Integration Tests

### INTEG-1: Tiers, factory items, the list and summaries pass or fail the check, and the fallback fixes them
- **Covers:** review-handoff:
  - "Factory items report what the run did wrong";
  - "A factory item can stand in for a decision, a dispute or a failed acceptance";
  - "A script writes factory items for bad evidence and a placed ranking" (Ranking placed by the script);
  - "Features only tests checked go on a list";
  - "Each item leads with a summary";
  - "Every item is ranked in one tier";
  - "Each item has a type";
  - "Each failed step is an item";
  - "A script checks the ranking";
  - "Items link to where they show";
  - "The ranking asks a question on each item that needs one";
  - "The check covers questions and key evidence";
  - "The fallback keeps the agent's valid questions and picks";
  - "No review round with code review off".
- **Boundary:** `review-inventory.ts`, `review-package.ts`, `review-questions.ts`, `review-list.ts` and `review-factory.ts`, through the `check-ranking` and `place-ranking` ops of the `finish` script, over a real run folder and repository.
- **Setup:**
  - **`step-results.json`:** acceptance, follow-up, description and finalize failed.
  - **The checklist:**
    - a failed row;
    - an unverified row with no test;
    - an unverified row naming an existing test, with finalize passed and its checks passing.
  - **The logs:** an open decision, an open spec-change dispute and an open pull request comment dispute.
  - **Rankings to check:**
    - **acceptance and other failures:**
      - acceptance in yellow;
      - acceptance only in a factory item's sources;
      - follow-up in yellow and in orange;
    - **stand-ins:**
      - a factory item of type `Factory, Agent decision` listing the decision;
      - the same with type `Factory` alone;
      - a factory item listing the checklist row;
      - a factory item listing `failure:finalize`;
    - **factory item shape:**
      - a factory item with two `factory:` codes;
      - a factory item with none;
      - a factory item with a question;
      - a `Factory` item in a tier;
      - a factory item with no links;
    - **the list:**
      - the CI-backed row on the list, in an item, and in neither;
      - a `notTriedLive` entry with empty tests;
      - a `notTriedLive` entry whose source is not a checklist row;
    - **summaries:** 450 and 700 characters, one with a single sentence over 400 characters;
    - **questions:**
      - a yellow item with no question;
      - an orange item with no question;
      - a question offering only keep and leave;
      - a question offering a ranker-named option and keep;
      - yellow items recommending a ranker-named option and recommending follow-up;
    - **with review off:**
      - an orange Late commit with no journey to retest and no question;
      - an item merging a Late commit and a dispute, with no question;
    - **a Late commit** whose shortstat and `Tests:` are in its details.
- **Action:**
  - run `check-ranking` on each ranking;
  - run `place-ranking` on a ranking that still fails, including one that put acceptance in yellow;
  - run `rankingForPublication` with no saved ranking.
- **Assertions:**
  - **Accepted:**
    - acceptance in yellow, or covered by a factory item;
    - follow-up in orange;
    - the `Factory, Agent decision` stand-in, with no other item for the decision;
    - the 450-character summary;
    - the yellow item without a question;
    - the ranker-named option;
    - the questionless Late commit with review off;
    - the Late commit with its shortstat in details;
    - the factory item without links.
  - **Rejected, naming the item or row:**
    - follow-up in yellow;
    - the stand-in typed `Factory` alone;
    - a factory item listing the checklist row or `failure:finalize`;
    - two or no `factory:` codes;
    - a factory item with a question;
    - `Factory` in a tier;
    - the CI-backed row in neither the list nor an item;
    - both bad `notTriedLive` entries;
    - the 700-character summary;
    - the orange item without a question;
    - the keep-and-leave question;
    - the merged Late commit and dispute with no question;
    - the questionless Late commit with review on.
  - **The fallback:**
    - keeps the agent's yellow acceptance and places a missing acceptance red;
    - keeps the agent's valid factory items and list lines;
    - adds the missing CI-backed row to `notTriedLive`, with its behavior and its evidence as the tests;
    - removes the keep-and-leave question from a yellow item;
    - gives a red or orange item without a valid question the standard question, but leaves the questionless Late commit with review off as it is;
    - puts the text of a merged failure in `details`;
    - trims the 700-character summary to at most 400 characters at a sentence end, and the single long sentence at a word, with the rest starting `details`;
    - passes its own check, keeping the agent's other valid items.
  - **The placed-ranking item:** `place-ranking` and `rankingForPublication` each add a `factory:placed` item of type Factory, with no tier and no question, whose details list the check's problems.
  - **Required tiers:**
    - the failed row, the untested row and finalize are required red;
    - follow-up and description are required orange;
    - acceptance is required at any tier;
    - the CI-backed row is required on the list or in an item.
  - **Settling:** the yellow item recommending the ranker-named option moves to orange, and the one recommending follow-up stays yellow.
- **Execution:** `factory-workflows/archon/tests/review-ranking.test.ts`, CI archon job.

### INTEG-2: Failures are placed by tier, bad evidence becomes a factory item, and items rest across pages
- **Covers:**
  - review-handoff "Each failed step is an item", "A script writes factory items for bad evidence and a placed ranking" (Two records name one output file);
  - review-response "A factory item rests after its page", "Settled and answered items stay off later pages" (Yellow item without a question, Note on a yellow item without a question);
  - acceptance-rounds "Bad command evidence is left off the page", "The rounds record whether acceptance converged" (Did not converge);
  - review-page "Plain words for how acceptance ended".
- **Boundary:** `publishPackage` in `publish-review.ts`, the inventory, `review-pages.ts` and `review-factory.ts`, over a real run folder and repository with the fake forge, across two publishes.
- **Setup:**
  - Page 1 is published from a ranking with:
    - a ranker-written factory item `factory:wasted-round`, standing in for an open decision;
    - a factory item standing in for the failed acceptance;
    - a yellow item with no question that covers two decisions.
  - `step-results.json` has acceptance failed after 3 rounds and the description failed.
  - A round's command manifest has two records naming one output file, and one whose excerpt is not in its output.
  - Round 1's saved answer has a blank `note` for the questionless item.
  - For page 2:
    - **an unchanged case:** the ranker repeats `factory:wasted-round` with new text, and the evidence and every decision are unchanged;
    - **a changed case:** the manifest gains a new bad record, the stood-in decision's title changes while the ranker still lists it under `factory:wasted-round`, and the questionless item's `note` is filled.
- **Action:** publish page 1, write round 1's answer, run `prepare-ranking`, and publish page 2 in each case. Publish page 2 a second time for the same round.
- **Assertions:**
  - **Page 1:**
    - the acceptance failure is covered by its factory item, so no red item is placed for it and the factory item has no fail line;
    - the description failure is placed orange;
    - a `factory:review-media` item lists the duplicate and the bad excerpt with why;
    - neither record shows on the page;
    - no `review-media` step failure appears;
    - `review/factory-shown.json` records each factory item with its round, code, print and sources.
  - **Page 2, unchanged case:**
    - the page has no factory items;
    - the stood-in decision is not required and not on the page;
    - both decisions of the questionless item rest, and it is not on the page;
    - the repeat record for its blank note is not the option ID.
  - **Page 2, changed case:**
    - the review-media item shows again, listing the new record;
    - `factory:wasted-round` shows again, since its stood-in decision changed;
    - the questionless item can show;
    - its note reaches the round's answers as feedback.
  - **Republishing:** the same round keeps that round's factory items.
  - **Page 1's acceptance item:** in a variant with no factory stand-in, the failure is placed red with a fail line holding the 3 rounds.
- **Execution:** `factory-workflows/archon/tests/review-factory.test.ts`, CI archon job.

### INTEG-3: "File issue" choices are filed on feedback and after a merge, and their answers pass the response check
- **Covers:** review-response:
  - "A "File issue" choice files a factory issue";
  - "Factory issues are filed after a merge";
  - "A factory item rests after its page" (Factory item filed);
  - "The run records each answer" (File issue choice saved);
  - "The next page reflects the round";
  - "Merge";
  - "A follow-up issue is filed once".
- **Boundary:**
  - `startRound`, `parseAnswer`, `begin()`, `merged()` and `handleRefusal` in `review-round.ts`, with `review-factory.ts`;
  - `checkResponse` in `review-work.ts`;
  - `recap()` in `publish-review.ts`;
  - `end-run` in `finish-run.ts`.

  All run against a real run folder and the fake `archon` forge.
- **Setup:**
  - **The run:** its pull request is in a repository other than `Codagent-AI/agent-workflows`, with a published page holding two factory items and a questionless yellow item.
  - **The fake forge** can accept or refuse `createIssue` and `merge`. It can refuse a merge for a conflict or for a missing required approval, and can report the pull request already merged.
  - **Answers:**
    - feedback with "File issue" checked on one item, with a note, and unchecked on the other;
    - merge with one checked;
    - a plain-text `merge`.
  - **Responses:** entries for the factory item, for the questionless item's `note`, and for an unknown code.
- **Action:**
  - start the round with each answer;
  - resume a round after it filed;
  - resume a merge that stopped after the merge and before the outcome;
  - start again after a merged run ended;
  - run `end-run` after the merges;
  - run `checkResponse` on the responses;
  - publish the next page after the feedback round.
- **Assertions:**
  - **On feedback:**
    - one `createIssue` call for the checked item, to host `github.com` and repository `Codagent-AI/agent-workflows`;
    - its title is the item's title;
    - its body holds the item's summary, its details, the note, the pull request's link and the run's ID, with the factory marker naming the item's code;
    - none for the unchecked item;
    - the issue's link is recorded on the saved choice.
  - **Resuming:** a resumed round makes no second call.
  - **A refused issue on feedback:**
    - records the `follow-up` step failure;
    - the next page shows it as an orange Failure item;
    - the next round files it again;
    - after the reviewer answers that item with "Leave it for me to handle", no later round tries.
  - **The response check** accepts the factory and `note` entries and rejects the unknown code.
  - **On merge:**
    - `parseAnswer` keeps the `file-issue` choice and no other answer;
    - the forge log shows `merge` before `createIssue`;
    - the saved answer holds the choice.
  - **A refused issue after a merge:**
    - the pull request stays merged;
    - the outcome reason names the issue and `review/unfiled-issues.md`;
    - that file holds its title and body;
    - `end-run` returns `succeeded: true`;
    - starting again after the run ended makes no `createIssue` call.
  - **The resumed merge** files only the issue it had not filed.
  - **A merge refused for a conflict:** the next round's start files the choice.
  - **A merge refused for a missing approval:**
    - the run waits on the same page with the choice saved;
    - a plain-text `merge` that then succeeds files the issue.
  - **A pull request merged elsewhere** before the merge answer arrives: the answer is recorded and the issue is filed.
  - **The next page** after the feedback round:
    - its "Since round" list links the filed issue, through the factory branch of `recap()`, not the follow-up one;
    - it doesn't show the filed item.
- **Execution:** `factory-workflows/archon/tests/review-filing.test.ts`, CI archon job.

### INTEG-4: The page renders the new sections and sends the new choices
- **Covers:** review-page:
  - "A "Not tried live" section";
  - "A "Factory problems" section";
  - "Content order";
  - "Questions";
  - "Send feedback";
  - "Merge";
  - "An answered page is a read-only record";
  - "Concerns";
  - "Page header";
  - "Concern layout";
  - "Contents list".
- **Boundary:** `renderPage` and `pageHtml` in `publish-review.ts`, with `review-page.js` and the inlined `review-send.ts` run in the fake DOM.
- **Setup:** page data with each of these:
  - **All parts present:**
    - screenshots and command evidence;
    - two `notTriedLive` lines;
    - red, orange and yellow concerns;
    - two factory items, one of type `Factory, Agent decision`;
    - a yellow item with no question;
    - an orange questionless Late commit;
    - a concern with details and a named command evidence entry.
  - **One `notTriedLive` line and no evidence at all.**
  - **An empty list and no factory items.**
  - **No red or orange items and one factory item.**
  - **An answered page** whose saved answer has `note` and `file-issue` choices, one merged and one feedback.
- **Action:** render each page, then:
  - toggle a "File issue" box and type its note;
  - type in a note box;
  - leave a red question unanswered and click "Send feedback";
  - answer every question and send;
  - click "Merge", and confirm.
- **Assertions:**
  - **Sections:**
    - the order is header, summary, key evidence, acceptance evidence, "Not tried live", concerns by tier, then factory problems;
    - "Not tried live" shows one line per feature with its tests, including on the page with no evidence, and is absent when the list is empty;
    - factory items render only under "Factory problems", open, with every type tag (Factory first), no tier, and the box unchecked when the page opens;
    - no "Factory problems" section appears without factory items.
  - **Concerns:**
    - details and the command evidence entry render under a collapsed "More";
    - each item without a question, including the orange Late commit, renders a note box;
    - an empty note box doesn't block sending, while the unanswered red question does.
  - **Payloads:**
    - feedback sends every answer, a `note` choice for each questionless item (blank or filled), the `file-issue` choice with its note and the item's code, the round and the head;
    - merge sends the action, round, head and only the `file-issue` choices.
  - **Merge:**
    - the warning's data holds the count of red and orange items and of checked factory items;
    - with no red or orange items, Merge sends at once.
  - **Counts:**
    - the header's count leaves out factory items;
    - the contents list has the new sections with their counts.
  - **Answered pages:** every input is locked, with the `note` and `file-issue` choices shown, and no buttons.
- **Execution:** `factory-workflows/archon/tests/review-page-sections.test.ts`, CI archon job.

### INTEG-5: Acceptance rounds and their reviews leave out the base branch's commits
- **Covers:**
  - change-review "A round's review leaves out the base branch's commits";
  - acceptance-rounds "A fresh tester explores the change each round" (Later round tests the fix, Base branch merged in, Tested revision missing).
- **Boundary:**
  - the `own_changes` output of `acceptance/scripts/reset-round-evidence.ts`;
  - `reviewScope` in `.shared/scripts/prepare-review.ts` in acceptance and feedback modes;
  - `refreshBase`, `baseRevisions` and `reviewRevisions` in `.shared/lib/review-revisions.ts`.

  All run as their nodes run them, against a real repository with a bare origin.
- **Setup:**
  - A branch with `acceptance-tested-revision.txt` at its head.
  - The base branch on the remote gains a docs page after the local base ref was fetched, so the local ref is stale.
  - The branch merges the base branch with one conflict resolution, and then commits a product file change.
  - Further cases:
    - an uncommitted product file change, and an uncommitted change in the change folder;
    - a clean base merge with nothing else;
    - round 0;
    - `acceptance-tested-revision.txt` missing, empty, and holding a revision git cannot read;
    - the remote unreachable when the base is fetched;
    - the same history in a feedback round.
- **Action:** run `reset-round-evidence` and `prepare-review` in acceptance mode for each case, and `prepare-review` in feedback mode.
- **Assertions:**
  - **`own_changes`:**
    - lists the merge and the product commit, not the base branch's commits;
    - is empty in round 0;
    - is empty with a reason when the tested revision is missing, empty or unreadable, and the node still succeeds;
    - with the remote unreachable, falls back to the local base ref without failing.
  - **Acceptance-mode `prepare-review`:**
    - `revisions` and `files` hold the conflict resolution and the product file, not the docs page;
    - the uncommitted product change is in `files` once;
    - the uncommitted change in the change folder is not;
    - after the clean merge alone, `needed` is false.
  - **Feedback mode** leaves out the base branch's commits the same way.
- **Execution:** `factory-workflows/archon/tests/acceptance-scope.test.ts`, CI archon job.

### INTEG-6: The workflow graph and node inputs
- **Covers:**
  - review-handoff "Every run whose acceptance rounds end writes a review page", and the removed reader-check requirements;
  - acceptance-rounds "The implementor fixes a round that did not converge" (Fix reads the CI report), "A fresh tester explores the change each round".
- **Boundary:** the blocks' YAML, `review-package/review-package.yaml`, `acceptance/acceptance.yaml` and `feedback/feedback.yaml`, with their bindings and schemas, and the routing to the page.
- **Setup:**
  - **Wiring tests** read the parsed YAML.
  - **Fixtures:**
    - update every fixture that stubs `reset-round-evidence`, `rank-review`, `repair-ranking` or a reader node, for the new outputs and graph;
    - in one fixture that reaches `acceptance-fix`, stub `wait-ci` with a report holding a distinct marker;
    - stub `reset-round-evidence` with an `own_changes` marker.
- **Action:** run the wiring tests and `bun run test:fixtures`.
- **Assertions:**
  - **Removed:** the `review-package` block has no node `prepare-reader`, `read-review`, `flag-items`, `rewrite-items` or `apply-rewrite`.
  - **The `&ranking` schema:**
    - each item requires `summary` and `details` and has no `detail`;
    - the top level requires `factory` and `notTriedLive`;
    - `rank-review` and `repair-ranking` still use the same schema.
  - **New inputs:**
    - `acceptance-test` takes `own_changes` from `reset-round-evidence`;
    - `retest-journeys` binds `own_changes` to `""`;
    - `acceptance-fix` takes `ci_report` from `wait-ci` with `if_skipped: "none"`.
  - **Fixtures:**
    - `happy-path`, `ranking-repaired` and `ranking-placed` reach `publish-review-package`, with no reader node;
    - `resolved-text-contains` shows the CI report marker in `acceptance-fix`'s prompt and the `own_changes` marker in `acceptance-test`'s.
- **Execution:** wiring cases in `factory-workflows/archon/tests/params.test.ts`; fixtures in `implement-change/fixtures/`; CI archon job.

## End-to-End Tests

None. The real path needs live agents, GitHub, a browser and a running Archon. The acceptance pass covers it under the envelope below.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - scratch repositories with bare remotes;
  - run folders written by the publisher from prepared data, viewed in headless Chrome at desktop and phone widths, one browser at a time. Prepared data covers:
    - a run with no screenshots;
    - one with factory items and the list;
    - one with every tier and a failed acceptance;
    - an answered page;
  - the trial repository `pacaplan/archon-live-trial` and its change `add-greeting-config`, through `bun run live-trial`.
- **Credentials and secrets:** the `gh` login and the agents' provider logins on this machine. Run `gh` and pushes with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - local scratch repositories, Archon homes and run folders, removed when done;
  - **one live trial:**
    - It runs with the review wait on: the first page, then one feedback round.
    - It spends provider usage for every role, takes about 60 to 90 minutes, and opens a public draft pull request on the trial repository.
    - The pass may answer the trial's run from the page, the Archon CLI or the UI, and resume that run.
    - In the feedback round, the pass checks "File issue" on one factory item, with a note that starts "[live trial]". This files one real issue in `Codagent-AI/agent-workflows`, which the pass closes afterwards with `gh issue close`.
    - If the first page has no factory item, the pass reports that and files nothing.
    - Cleanup runs `bun run live-trial cleanup <branch>`.
- **Off limits:**
  - merging the trial's pull request, and the trial repository's main;
  - agent-workflows main and the fork's `dev`;
  - the shared `archon serve` and its runs, and run `f3e11780`;
  - Chrome or servers another session started;
  - force pushes;
  - the `gh` login, its token scopes and any credential file.
- **Permitted substitutes:** the fake forge in bun tests for:
  - filing after a merge;
  - a refused issue;
  - refused merges;
  - a pull request merged elsewhere.

  None of these can happen live without merging the trial's pull request or breaking the forge.
- **Known risk areas:**
  - `parseAnswer` drops every answer on a merge today.
  - The response check, `sharedSources` and `publishedItems` know only the three tiers' items with questions.
  - A stood-in decision, dispute or acceptance must rest with its factory item and come back when it changes, even when the ranker reuses the code.
  - Filing after a merge must never block, undo or fail the run, and must happen once.
  - A ranker that reuses a code for a new problem hides it. This is an accepted limit.
  - A stood-in entry comes back only when its heading changes. This is an accepted limit.
  - A run whose forge cannot reach github.com cannot file factory issues. This is an accepted limit.
  - `refreshBase` can fail in a round, and the scope then uses the local base ref.
  - A missing tested revision must not stop a round.
  - The page used to skip its evidence sections when a run had no screenshots, and "Not tried live" must still show.
  - Whether a gap is a concern by area is the ranker's judgment, and the check does not enforce it.
  - Command excerpts are on the page, so secrets must never be in a command or an excerpt.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| review-handoff: Factory items report what the run did wrong | INTEG-1 | - | - |
| review-handoff: A factory item can stand in for a decision, a dispute or a failed acceptance | INTEG-1, INTEG-2 | - | - |
| review-handoff: A script writes factory items for bad evidence and a placed ranking | INTEG-1, INTEG-2 | - | - |
| review-handoff: Features only tests checked go on a list | INTEG-1 | - | - |
| review-handoff: Each item leads with a summary | INTEG-1 | - | - |
| review-handoff: Every run whose acceptance rounds end writes a review page | INTEG-6 | - | - |
| review-handoff: Every item is ranked in one tier | INTEG-1 | - | - |
| review-handoff: Each item has a type | INTEG-1 | - | - |
| review-handoff: Each failed step is an item | INTEG-1, INTEG-2 | - | - |
| review-handoff: A script checks the ranking | INTEG-1 | - | - |
| review-handoff: Items link to where they show | INTEG-1 | - | - |
| review-handoff: The ranking asks a question on each item that needs one | INTEG-1 | - | - |
| review-handoff: The check covers questions and key evidence | INTEG-1 | - | - |
| review-handoff: The fallback keeps the agent's valid questions and picks | INTEG-1 | - | - |
| review-handoff: No review round with code review off | INTEG-1 | - | - |
| review-handoff: reader check requirements (removed) | INTEG-6 | - | - |
| review-page: A "Not tried live" section | INTEG-4 | - | - |
| review-page: A "Factory problems" section | INTEG-4 | - | - |
| review-page: Plain words for how acceptance ended | INTEG-2 | - | - |
| review-page: Content order | INTEG-4 | - | - |
| review-page: Questions | INTEG-4 | - | - |
| review-page: Send feedback | INTEG-4 | - | - |
| review-page: Merge | INTEG-4 | - | - |
| review-page: An answered page is a read-only record | INTEG-4 | - | - |
| review-page: Concerns | INTEG-4 | - | - |
| review-page: Page header | INTEG-4 | - | - |
| review-page: Concern layout | INTEG-4 | - | - |
| review-page: Contents list | INTEG-4 | - | - |
| review-response: A "File issue" choice files a factory issue | INTEG-3 | - | - |
| review-response: Factory issues are filed after a merge | INTEG-3 | - | - |
| review-response: A factory item rests after its page | INTEG-2, INTEG-3 | - | - |
| review-response: The run records each answer | INTEG-3 | - | - |
| review-response: The next page reflects the round | INTEG-3 | - | - |
| review-response: Settled and answered items stay off later pages | INTEG-2 | - | - |
| review-response: Merge | INTEG-3 | - | - |
| review-response: A follow-up issue is filed once | INTEG-3 | - | - |
| acceptance-rounds: A fresh tester explores the change each round | INTEG-5, INTEG-6 | - | - |
| acceptance-rounds: The rounds record whether acceptance converged | INTEG-2 | - | - |
| acceptance-rounds: The implementor fixes a round that did not converge | INTEG-6 | - | - |
| acceptance-rounds: Bad command evidence is left off the page | INTEG-2 | - | - |
| change-review: A round's review leaves out the base branch's commits | INTEG-5 | - | - |
