## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are relative to that folder. `lib/` means `.shared/lib/`. Function and file names are the ones `design.md` gives.

The pack has two automated layers, and both run in the archon CI job. No new suite or CI job is added.

- **Bun tests** in `tests/*.test.ts`, run by `bun test tests/`. They build real temporary git repositories with `tests/helpers.ts`, with fake `archon`, `gh`, `openspec` and `cloc` commands. The fake `archon` prints forge envelopes and records each call. The page tests render the page script against the fake DOM in `tests/review-dom.ts`.
- **Archon dry-run fixtures** in `implement-change/fixtures/` and `implement-maintenance/fixtures/`, run by `bun run test:fixtures`. Agent nodes are stubbed. A dry run reaches only a loop's first pass.

**Where the tests go.** New cases go in the existing file for their module when it has room under the lint's 500-line limit. `review-package.test.ts` (498 lines) has none, so the composed cases the design places there go in a new `tests/review-closure.test.ts`, run by the same `bun test tests/`, as `AGENTS.md` allows. No test is removed or shortened to make room. The tests the design's Removals list names are removed or rewritten because they pin removed behavior.

**Why composed tests.** Every bug behind this change passed the unit tests of each script on its own and failed only when one script read what another wrote. So the main obligations drive the real scripts in order, across three rounds, with fixtures shaped like real agent outputs. Each risk still goes to the cheapest layer that catches it:

- **Closure, logs and responses** read the run's files, the logs and the published pages, so bun tests run the real scripts against real repositories and run folders.
- **Refusing no-work feedback and filing after Merge** run in the page and in the run's server, and call the forge. Bun tests render the page with the fake DOM and run the server's answer path with the fake `archon`.
- **Reviewed commits and requested fixes** are git and review-record logic, so bun tests run them against a real repository with recorded review results.
- **What agents may write** is set by the YAML schemas. Contract tests build outputs those schemas allow and run them through the real decoders.
- **Evidence** is manifest validation and page rendering, covered by bun tests with real round folders.
- **The wiring and the stubbed agent outputs** are fixture matters.
- **Real agents, a real page and real answers** are the acceptance pass, with one live trial in the envelope below.

The prompt changes are static content and get no tests: `address-feedback.md`, `rank-review.md`, `review-page.md`, `acceptance-test.md` and the fixers' prompts. No test checks the page's or a prompt's wording.

## Integration Tests

### INTEG-1: Answers decide what stays open, across three rounds
- **Covers:**
  - review-response "Answered decisions and disputes stay closed", "Asked-for work keeps an item open until it is done", "Work that needs a spec change becomes a dispute", "An item its answer did not cover stays open", "A failure answered with no work comes back when it changes", "A log entry written for an answer closes with it", "The run reads what each answer asks from its page", "Answered items stay off later pages", "A factory item stays off later pages once shown";
  - review-handoff "A decision log records what the definition did not settle" (Entry records the reviewer's answer), "A script checks the ranking" (Decision settled in an earlier round, Log text is not read, Grouped answer, Declined answer stays open).
- **Boundary:** the real entry points in order, over one run folder and repository: `prepareRanking`, check and place, `applyPageReview`, publish, `startRound`, `checkResponse`, `prepareReview`, `recordReview`, `endReviewRound`, and the next round's `prepareRanking`. Answers are saved the way `applyAnswer` saves them. The fake `archon` stands in for the forge.
- **Setup:**
  - **Round 1's records:** three open decisions, two open disputes, one failed checklist row, a `failure:*` source, and a decision a factory card stands in for. One question is shared by two items.
  - **Round 1's answers:** one decision and one dispute accepted with standard options; one decision answered with the ranking's own option of kind `accept` and an unfamiliar id; the failed row left; the shared question answered once; one dispute answered with a work option; a yellow item without a question given a blank note, and another given a note with text.
  - **Round 1's response:** the work item `declined` in one variant, `fixed` in another, and absent in a third. One response entry has `logged` naming a new decision code the implementor wrote while carrying out the answer, and one names a code no log holds. One `spec-change` entry names the dispute it logged, and another names none.
  - **A factory card turned into a concern** by the page review, keeping its `failure:acceptance` source, and answered with no work.
  - **Round 2's answer** in one variant is a plain-text note with no item choices.
  - **Edits between rounds**, as agents make them:
    - the accepted decision gains a bold line, a `Settled in review round 1` line and a list marker;
    - the accepted dispute is renamed;
    - a new decision is logged after the accepted one;
    - the left row's text is reworded in round 2, and the `failure:*` problem list is unchanged;
    - the stood-in decision is edited.
- **Action:** run rounds 1, 2 and 3 through the entry points above.
- **Assertions:**
  - the accepted decision, the renamed dispute, the decision answered with the unfamiliar `accept` option and the stood-in decision are off pages 2 and 3;
  - the new decision shows on page 2;
  - the logged code is off page 2 and closes with its answer; the unknown logged code fails `checkResponse` with the existing message;
  - the `spec-change` entry's dispute shows on page 2 and its original item does not; with no dispute named, the original item shows;
  - the promoted concern's `failure:acceptance` stays off page 2 while the acceptance problems are unchanged, and shows when they change;
  - after the note-only answer, every item page 2 showed is on page 3;
  - the work item is off page 2 when `fixed`, and shows on page 2 when `declined` or absent;
  - the reworded row shows on page 2 with its new text; the unchanged `failure:*` source does not;
  - the shared question closes both items it covers;
  - the blank-note item is closed and the item with a note is open;
  - an answer whose saved choice claims `accept` for an option the page offered as `work` is read as work;
  - an option id the page never offered counts as work;
  - no `review/answered.json` is written and no page item has a repeat line.
- **Execution:** `tests/review-closure.test.ts` and `tests/review-factory.test.ts`, CI archon job.

### INTEG-2: No-work feedback is held back, and Merge files follow-ups
- **Covers:**
  - review-response "Feedback that asks for no work is refused", "Follow-up issues are filed after a merge", "Merge", "A follow-up answer files an issue";
  - review-page "Feedback that asks for no work is held back", "Merge".
- **Boundary:** `asksForWork` in `lib/review-send.ts` as the page runs it (the published page rendered with the fake DOM) and as the server runs it (`applyAnswer` in `lib/review-round.ts`), then `fileAfterMerge` and the next round's `begin` with the fake `archon`.
- **Setup:** a published page whose items offer accept, follow-up and work options, a factory item with "File issue", and step results with every step passed. Copies with finalize failed and with the archive failed.
- **Action:**
  - on the page, choose only accepts and follow-ups and press Send feedback; then add a note and press it again; then check only "File issue" and press it;
  - send the same answers to the server, and send plain text;
  - resume a saved no-work answer (`resumePending`);
  - in the finalize-failed copy, send no-work feedback from the page and to the server;
  - Merge with one follow-up choice and one "File issue" check; then Merge in a copy where the forge refuses the follow-up issue; then Merge in a copy where the forge refuses the merge because the branch no longer merges cleanly;
  - Merge with a follow-up where the merge is refused for a missing approval, then send a plain-text `merge`;
  - send an answer with a follow-up after the pull request was merged outside the page.
- **Assertions:**
  - the page sends nothing for the no-work answers and shows the reason; it sends the answer with a note;
  - the server returns the `stale` output with the reason and records no answer, for the same answers; it accepts plain text and the resumed answer;
  - with finalize or the archive failed, both the page and the server let no-work feedback start a round;
  - the merge payload carries the follow-up and the factory choice, and the confirmation counts them separately;
  - after the merge, the fake forge received one follow-up issue and one factory issue; when the forge refuses the follow-up issue, the merge stands, the run's final status names the issue, and `review/unfiled-issues.md` keeps its title and body;
  - after the refused merge, the next round's `begin` files the follow-up once;
  - after the approval refusal, the plain-text `merge` files the follow-up once;
  - the merge made outside the page files the follow-up too.
- **Execution:** `tests/review-filing.test.ts` and `tests/review-page.test.ts`, or a new `tests/review-send.test.ts` when they have no room, CI archon job.

### INTEG-3: Every code review records the commits it read
- **Covers:**
  - change-review "A commit a code review read is not a late commit";
  - review-response "The late commit item lists the journeys its commits could affect", "Retest reruns the journeys a late commit could affect";
  - review-handoff "The testing evidence is gathered for the ranking" (Commits follow acceptance, Reviewed commits follow acceptance), "Scripts fill the facts they own" (Late commit without its size, Wrong size in the text).
- **Boundary:** `record-review.ts`, `end-review-round.ts`, `laterCommits` and `prepareRanking`, then `prepare-retest.ts`, against a real repository with recorded review results.
- **Setup:** a run with commits after acceptance that are read by: the finalize review, a feedback round's review and its re-review, a review with review turned off, and a review that ends without a result. One more commit no review read. A Late commit item whose prose states a wrong size and no `Tests:` line.
- **Action:** record each review as the workflow does, run `prepareRanking` and the check, then choose Retest on the Late commit item and run `prepare-retest`.
- **Assertions:**
  - only the commit no review read, the commits of the review with no result and those made while review was off are Late commits;
  - `review/review-round-commits.json` is not written;
  - the Late commit item passes the check without size or test text in its prose, and has `commits` filled from git with each commit's link and size;
  - Retest selects only the journeys the remaining Late commits could affect.
- **Execution:** `tests/review-fixes.test.ts`, CI archon job.

### INTEG-4: A requested fix is followed through the code review to the dispute log
- **Covers:**
  - change-review "A later cycle does not reopen recorded findings", "Findings that were not fixed go to the logs" (Requested low finding still open, Low finding);
  - review-response "The reviewer's choice on a spec change is carried out".
- **Boundary:** `requestedFixes` in `prepare-review.ts`, `reopenRequested` and `handoff` in `lib/review.ts`, the dispute log, and the next round's `prepareRanking`.
- **Setup:** recorded findings of `high` and `low` severity, some handed off to the logs by `saveHandoff`. Answers asking to fix:
  - the `low` finding, with the ranking's own work option;
  - a handed-off finding whose item shares one question with a decision, where the page sent the decision as the representative, and the response has no `requestedFindings`;
  - two more handed-off findings, one `declined` with a note in the response and one marked done.

  A spec-change dispute answered once with "spec edit" and once with "drop". A copy of the run with code review off.
- **Action:** run `prepareReview`, a review result that confirms one fix, rejects the `low` one and accepts the decline, `recordReview` and `endReviewRound`, then the next `prepareRanking`. In a second variant the review contests the decline and the fixer's fix is then confirmed. In the copy with review off, run the next `prepareRanking` straight after the response.
- **Assertions:**
  - every requested finding is reopened, the `low` one and the one behind the shared question included, and `saveHandoff` recorded each logged finding's code;
  - the declined one is set to `declined` with the implementor's note and `contested` reset, for the re-review to judge;
  - the confirmed fix and its old item stay closed in later cycles;
  - the accepted decline comes back as a new decision, and its old item does not show; in the second variant, neither shows;
  - the rejected `low` finding is written to the dispute log and shows on the next page as a dispute; a `low` finding nobody asked to fix stays in the review result only;
  - with review off, the done item closes and the declined one shows again;
  - the spec edit choice reaches the implementor's work list; the drop choice closes the dispute.
- **Execution:** `tests/review-fixes.test.ts`, CI archon job.

### INTEG-5: What the schemas let agents write is read as meant
- **Covers:** review-handoff "Every option has a kind", "The workflow writes the standard options", "No review round with code review off", "Scripts fill the facts they own" (Type left out), "Each item has a type", "A script checks the ranking", "The ranking asks a question on each item that needs one", "The check covers questions and key evidence" (Question that asks no work, Option the ranking agent names), "The fallback keeps the agent's valid questions and picks" (Spec edit written in bold), "The page review returns edits that a script applies" (Edit changes one field), "The script limits what an edit can do" (Correction without a type), "Concerns the page review adds have their own source".
- **Boundary:** the `rank-review` and `review-page` output schemas in `review-package/review-package.yaml`, `decodeRanking` and the edit decoder, `fillOwnedFacts`, `settleQuestions`, `checkRanking`, `placeRanking` and `applyPageReview`.
- **Setup:** outputs the parsed schemas allow, built in the test from the YAML:
  - options with unfamiliar ids of each kind, and standard ids carrying another kind or other wording;
  - a type array with one name and with several; an item whose sources need a type the agent left out;
  - page-review edits with every field null but one; a summary correction on a Late commit item with no type;
  - a spec-change dispute whose log entry writes `Spec edit:` in bold and as a list item;
  - each guardrail case: removing a failure, removing a decision without a reason, moving a ranked item into factory;
  - an edit that leaves an item invalid, such as a link to a run file that does not exist;
  - the ranking's own `keep` option on a decision, and a Late commit question with code review off.
- **Action:** decode, fill, check, place where the check fails, apply the edits and publish.
- **Assertions:**
  - each output is used with its stated meaning or rejected with a reason that names it; none is read as something else;
  - a standard id takes the table's kind and wording; a `follow-up` option takes the follow-up wording whatever its id;
  - types are joined, and the left-out type is added by the script;
  - null fields keep their values, and the Late commit correction with no type reaches the published page;
  - the bold and list-item spec edit words the option;
  - the guardrails still refuse their edits, and the invalid edit is skipped with the item kept; each is listed on the `factory:placed` card;
  - the ranking's own `keep` option keeps its label and kind; with code review off, a Late commit question left with only accept options is removed;
  - the parsed schemas require `kind` on every option, `type` as a non-empty array of the eight names, and list every edit field as nullable, with no `repeats` field.
- **Execution:** `tests/review-ranking.test.ts`, `tests/page-review.test.ts` and `tests/params.test.ts`, with a new file when one has no room, CI archon job.

### INTEG-6: Evidence outcomes and links are checked and rendered
- **Covers:**
  - acceptance-rounds "Each evidence entry states its outcome", "A bad outcome or link is dropped on its own", "The tester records command evidence";
  - review-page "Key evidence and screenshots" (Outcome leads the entry, Entry without an outcome), "Links go to GitHub" (Outcome link outside GitHub);
  - review-handoff "The ranking picks the key evidence".
- **Boundary:** `lib/review-media.ts` reading real round folders, `check-round-evidence`, `acceptanceRecaps`, `publishPackage` and `review-page.js` with the fake DOM.
- **Setup:** command and screenshot manifests with entries that have an outcome only, `shows` only, both, and neither; an empty outcome and one of 401 characters; links that are valid `https` and `http`, and links with `javascript:` and `file:` schemes, `localhost`, a `.localhost` host, `0.0.0.0`, `127.0.0.2`, `::1`, `::ffff:127.0.0.1` and an empty label. Key evidence picks a command entry with an outcome and a link.
- **Action:** read the round, run `check-round-evidence`, publish, and render the page.
- **Assertions:**
  - each bad field is dropped and its entry kept; one problem per drop reaches both `check-round-evidence` and the `factory:review-media` card; an entry written with neither `shows` nor `outcome` is dropped, and one whose only outcome was dropped stays and shows its title and command;
  - the page leads each entry with its outcome and falls back to `shows`;
  - the picked command entry's command and excerpt are in a closed `<details>`;
  - evidence links open in a new tab with their own href, not rewritten by `githubLink`, in key evidence, the round lists and the screenshot viewer; a non-`http` link placed in the page data by hand is not rendered as a link;
  - a link to the picked command entry opens its collapsed command and excerpt.
- **Execution:** `tests/command-evidence.test.ts`, `tests/evidence.test.ts` and `tests/review-page-sections.test.ts`, CI archon job.

### INTEG-7: The fixtures run with the new schemas
- **Covers:** review-handoff "Every option has a kind", "Each item has a type" (the stubs).
- **Boundary:** the blocks' YAML and the routing between nodes, through `bun run test:fixtures`.
- **Setup:** update every fixture that stubs `rank-review`, `repair-ranking` or `review-page` for options with `kind`, `type` as an array and no `repeats`. A dry run stubs `start-round` and reaches only a loop's first pass, so the refusal of no-work feedback and the Retest offer are left to INTEG-2 and INTEG-3.
- **Action:** run `bun run test:fixtures`.
- **Assertions:** `happy-path`, `ranking-repaired`, `ranking-placed`, `review-stale`, `feedback-retest` and `feedback-finalize-failed` pass as before.
- **Execution:** `implement-change/fixtures/` and `implement-maintenance/fixtures/`, CI archon job.

## End-to-End Tests

None automated. The real path needs live agents, GitHub, a browser and a running Archon. The acceptance pass covers it with the live trial in the envelope below.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - scratch repositories with bare remotes;
  - run folders written by the publisher from prepared data, viewed in headless Chrome at desktop and phone widths, one browser at a time;
  - the trial repository `pacaplan/archon-live-trial` through `bun run live-trial` in `factory-workflows/archon/`.
- **Credentials and secrets:** the `gh` login and the agents' provider logins on this machine. Run `gh` and pushes with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - local scratch repositories, Archon homes and run folders, removed when done;
  - **one live change trial with the review wait on**, answered from the page across three rounds, about 2 to 3 hours. It spends provider usage for every role in each round and opens a public draft pull request on the trial repository, which CodeRabbit reviews. Answer and resume with `--detach`.
    - Round 1's page: accept some items with standard options and some with the ranking's own options; choose a follow-up; ask for work on a decision and on a finding; try feedback that asks no work, and check that the page holds it back.
    - Between rounds the pass may edit an answered log entry on the trial branch, as an agent would, to see it stay closed.
    - Round 2's and round 3's pages: check what stayed closed, what came back, the Late commit list and the key evidence.
    - The follow-up files a public issue on the trial repository. The pass closes it with `gh issue close` when done.
    - When round 3's page is checked, the pass may cancel the waiting run, then runs `bun run live-trial cleanup <branch>`.
- **Off limits:**
  - pressing Merge on the trial's page, or merging its pull request any other way;
  - resetting or pushing the trial repository's `main`. If it moves, the pass reports it and does not reset it;
  - agent-workflows `main` and the fork's `dev`;
  - the shared `archon serve` and its runs, and runs, Chrome or servers another session started;
  - force pushes;
  - the `gh` login, its token scopes and any credential file;
  - `~/.archon/config.yaml` and its role bindings;
  - the agent-evals repository.
- **Permitted substitutes:** the fake forge and fake `gh` in bun tests for:
  - Merge and the issues filed after it, which the trial may not do;
  - a refused merge, a refused issue, and finalize or the archive failing, which can't be made to happen live without breaking the trial repository or a login.
- **Known risk areas:**
  - Prior defects clustered where one script read what another wrote: log prose, option ids, item types and commit facts. The pass should look hardest at round 2 and round 3 pages for items that came back or vanished.
  - An agent may edit an answered decision to say something materially new instead of logging a new entry. The page won't ask again. This is an accepted limit.
  - A commit a review read no longer gets a Retest offer. The reviewer can ask for one in a note. This is an accepted limit.
  - An option the page didn't offer counts as work, so a tampered answer can force a round. This is an accepted limit.
  - A partial page-review edit can leave details that contradict a corrected summary.
  - A checklist row the tester rewords counts as changed and comes back. This is the current behavior for failures, kept on purpose.
  - The real agents' outputs are seen only on the bindings the local config has today.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| review-response: Answered decisions and disputes stay closed | INTEG-1 | - | - |
| review-response: Asked-for work keeps an item open until it is done | INTEG-1, INTEG-4 | - | - |
| review-response: Work that needs a spec change becomes a dispute | INTEG-1 | - | - |
| review-response: An item its answer did not cover stays open | INTEG-1 | - | - |
| review-response: A failure answered with no work comes back when it changes | INTEG-1 | - | - |
| review-response: A log entry written for an answer closes with it | INTEG-1 | - | - |
| review-response: Feedback that asks for no work is refused | INTEG-2 | - | - |
| review-response: The run reads what each answer asks from its page | INTEG-1 | - | - |
| review-response: Follow-up issues are filed after a merge | INTEG-2 | - | - |
| review-response: Retest reruns the journeys a late commit could affect | INTEG-3 | - | - |
| review-response: Answered items stay off later pages | INTEG-1 | - | - |
| review-response: A factory item stays off later pages once shown | INTEG-1 | - | - |
| review-response: The late commit item lists the journeys its commits could affect | INTEG-3 | - | - |
| review-response: The reviewer's choice on a spec change is carried out | INTEG-4 | - | - |
| review-response: Merge | INTEG-2 | - | - |
| review-response: A follow-up answer files an issue | INTEG-2 | - | - |
| review-handoff: Every option has a kind | INTEG-5, INTEG-7 | - | - |
| review-handoff: The workflow writes the standard options | INTEG-5 | - | - |
| review-handoff: No review round with code review off | INTEG-5 | - | - |
| review-handoff: Scripts fill the facts they own | INTEG-3, INTEG-5 | - | - |
| review-handoff: A decision log records what the definition did not settle | INTEG-1 | - | - |
| review-handoff: The testing evidence is gathered for the ranking | INTEG-3 | - | - |
| review-handoff: Each item has a type | INTEG-5, INTEG-7 | - | - |
| review-handoff: A script checks the ranking | INTEG-1, INTEG-5 | - | - |
| review-handoff: The ranking asks a question on each item that needs one | INTEG-5 | - | - |
| review-handoff: The ranking picks the key evidence | INTEG-6 | - | - |
| review-handoff: The check covers questions and key evidence | INTEG-5 | - | - |
| review-handoff: The fallback keeps the agent's valid questions and picks | INTEG-5 | - | - |
| review-handoff: The page review returns edits that a script applies | INTEG-5 | - | - |
| review-handoff: The script limits what an edit can do | INTEG-5 | - | - |
| review-handoff: Concerns the page review adds have their own source | INTEG-5 | - | - |
| review-page: Feedback that asks for no work is held back | INTEG-2 | - | - |
| review-page: Key evidence and screenshots | INTEG-6 | - | - |
| review-page: Merge | INTEG-2 | - | - |
| review-page: Links go to GitHub | INTEG-6 | - | - |
| change-review: A commit a code review read is not a late commit | INTEG-3 | - | - |
| change-review: A later cycle does not reopen recorded findings | INTEG-4 | - | - |
| change-review: Findings that were not fixed go to the logs | INTEG-4 | - | - |
| acceptance-rounds: Each evidence entry states its outcome | INTEG-6 | - | - |
| acceptance-rounds: A bad outcome or link is dropped on its own | INTEG-6 | - | - |
| acceptance-rounds: The tester records command evidence | INTEG-6 | - | - |
