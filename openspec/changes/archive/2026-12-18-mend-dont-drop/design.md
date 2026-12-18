# Design

## Context

See `proposal.md` for why. The change is for the Archon pack in `factory-workflows/archon/`, plus the test plan template of the define plugin in `human-workflows/openspec/plugin/steps/test-plan.md`. Paths below are from the repository root unless they start with `.shared/`, which means `factory-workflows/archon/.shared/`.

Current state that shapes the approach:

- **Acceptance tail.** `factory-workflows/archon/acceptance/acceptance.yaml` ends with `write-acceptance-status`, then `list-unverified` (op `list-unverified` in `.shared/lib/finish-run.ts`), `recheck-unverified` (an `@implementor` turn, command `acceptance/commands/recheck-unverified.md`), then `push-recheck`, `repair-push-recheck`, `recheck-push-recheck` and `done`. The push op pushes whatever the branch has that the remote lacks. Nearly every workflow fixture under `factory-workflows/archon/implement-change/fixtures/` and `implement-maintenance/fixtures/` stubs `acceptance__list-unverified` and `acceptance__push-recheck`.
- **Rounds.** `startRound` in `.shared/lib/acceptance.ts` clears the round status and handoff and keeps everything else, so the next tester overwrites `exploration-log.md`. `feedback/scripts/prepare-retest.ts` calls `startRound` again when a retest round is resumed. The gate (`convergenceReasons`) requires a non-empty `exploration-log.md`, which today an earlier round's log can satisfy.
- **Checks in fixes.** `review-cycle/commands/fix-review-findings.md` and `acceptance/commands/acceptance-fix.md` say to run only affected unit tests. `.shared/verify-behavior.md` already says that after any change, the check of every dependent row is rerun or the row is set to `not verified`. Prompts reach it as `$PACK_DIR/.shared/verify-behavior.md`; implement, continue, resolve-findings and complete-evidence point to it, and every fix step resumes the implementor's session.
- **Ranking.** `factory-workflows/archon/review-package/review-package.yaml` runs `rank-review`, then `check-ranking`, `repair-ranking` (a `@reviewer` turn) and `recheck-ranking` when the check fails, then `place-ranking` when the recheck fails. One function in `.shared/lib/finish-run.ts` serves the `check-ranking` and `place-ranking` ops. `placeRanking` in `.shared/lib/review-package.ts` already clears an unknown evidence ID, drops a retest option without journeys, drops a left-off entry that is not a decision and places required items. It drops a ranked item whose links do not resolve (`repairCandidate`). `fillItemFacts` in `.shared/lib/review-ranking-fixes.ts` already adds required type tags and late-commit links.
- **Page edits.** `.shared/lib/page-review.ts` applies the edits, then runs `fillOwnedFacts`, `checkRanking` and, when that fails, `placeRanking`. Before that, `.shared/lib/page-edit-actions.ts` runs `candidateProblem`, a `checkRanking` of each edited item on its own, and skips the whole edit when it fails. `add` requires a slug for every item; a `replace` on a `live-` ID goes to `editItem`, which knows only concerns and factory items.
- **Responses.** `sanitizeResponses` in `.shared/lib/review-work.ts` deletes entries with an unknown item or status, and keeps a copy of the file only when it is not a JSON array. `.shared/lib/review-closure.ts` trusts the entries left in the file.
- **Verdicts.** `reviewerState` in `.shared/lib/review.ts` allows `confirmed`/`rejected` on `fixed` and `accepted`/`contested` on `declined` and `replied`; `applyVerdicts` ignores anything else, and sets `accepted_decline` from the raw verdict.
- **Comments.** `classifyComments` in `.shared/lib/ci-comments.ts` sets `hasComments` from unresolved threads and non-bot top-level comments. `.shared/lib/finalize.ts` fails on `hasComments`.
- **CI credit.** `citesCiTest` in `.shared/lib/review-ci.ts` credits a row that cites any `### INTEG-n:` or `### E2E-n:` ID in the test plan, or a committed test file path, unless the row says the test is outside CI.

## Goals / Non-Goals

**Goals:**

- Remove the recheck and ranking repair nodes and add no node in their place.
- Keep one place that mends a ranking: the placement. Page edits reach it without a check of their own.
- Add no pack setting, no role and no new step. The only new run file is `live-runs.md`.
- Keep every file name an outside reader uses. `exploration-log.md` keeps its name and holds the current round.
- Keep the node IDs of the push after the rounds, so fixtures and outside step-keyed reports change as little as possible.

**Non-Goals:**

- Script enforcement of the live allowance or a count of live runs CI makes.
- Crediting a checklist row from acceptance evidence.
- Renaming the ranking item's `evidence` field.
- Changing how the tester or the page review judge what they see.

## Approach

### 1. Acceptance tail

```
today:    write-acceptance-status -> list-unverified -> recheck-unverified -> push-recheck -> repair -> recheck-push -> done
proposed: write-acceptance-status ------------------------------------> push-recheck -> repair -> recheck-push -> done
```

- In `acceptance/acceptance.yaml`, delete `list-unverified` and `recheck-unverified`. `push-recheck` depends on `write-acceptance-status`. Keep the IDs `push-recheck`, `repair-push-recheck` and `recheck-push-recheck` and the op name; update their comments and the repair's `pushed` text to "the branch after the acceptance rounds".
- In `.shared/lib/finish-run.ts`, delete the `list-unverified` op and any helper only it uses.
- Delete `acceptance/commands/recheck-unverified.md`.
- `stop_after: acceptance` still ends after the `done` join, so it now ends after the push.

### 2. Exploration logs per round

`startRound(evidenceDir, previousRound, rounds)` gains one step before it returns. It reads the round number its callers record in `acceptance-round-number.txt`, before they update it; a missing file counts as 0. When the new round is later than the recorded one and `exploration-log.md` exists, it renames the log to `exploration-log-round-<recorded>.md`, unless that file exists. When the new round equals the recorded one, the round is starting again after a resume, and nothing moves. This uses the marker both callers already keep, so it covers a resumed acceptance round, a retest round from `feedback/scripts/prepare-retest.ts`, a resumed retest, and a round whose predecessor wrote no log. Add the round file name to `.shared/lib/artifacts.ts`.

The gate needs no code change: it already reads `exploration-log.md`, which now only the current tester writes.

Prompts: `.shared/commands/acceptance-test.md` tells a later round's tester to read every `exploration-log-round-<n>.md` as history and write its own observations to `exploration-log.md`. `review-package/commands/rank-review.md` tells the ranker to read every round's log.

### 3. Fix steps rerun what they touch

`.shared/verify-behavior.md` becomes the single rule, and every fix prompt points to it with `$PACK_DIR/.shared/verify-behavior.md`:

- After any change to code or files, rerun the check of each row the change affects, one command per check, each under `timeout 600`. Update the row's status and evidence.
- Do the setup the check's test plan entry names, and undo it afterwards.
- A check a CI suite runs may instead be left to CI: mark the row `not verified` and say CI covers it. Do not run a whole suite to refresh evidence.
- A live test follows section 4.
- When a rerun check fails, fix the cause and rerun it, or mark the row `failed` and say what fails.

Prompt edits: remove the unit-only sentences from `review-cycle/commands/fix-review-findings.md` and `acceptance/commands/acceptance-fix.md`. Add the pointer to `finalize/commands/fix-pr.md` and `feedback/commands/address-feedback.md`. `audit/commands/resolve-findings.md` already points to it.

### 4. Live allowance

**Plan format.** The define plugin's test plan template gains optional lines on an `INTEG-n` or `E2E-n` entry, present only for a test that changes an outside system:

```
### E2E-2: Saves a record in the shared system
- Execution: ...
- Setup: install the stub plugins
- Live effects: creates one record per run, deleted in teardown
- Live runs: 2
- Live in CI: no
```

`Live runs` is the number of runs the automated steps may make. `Live in CI` defaults to `no`. The acceptance envelope gains `- Live runs: <n>` beside `Authorized effects`, one total for acceptance; with no such line, acceptance makes no live run unless its authorized effects allow outside changes, in which case it follows them as written. The test plan step shows the live tests, their effects and runs, and acceptance's runs in the summary the person approves. `triage/commands/triage.md` writes the same lines, with two automated runs per live test, and acceptance's total equal to the number of live tests, when the work item allows outside changes but gives no number.

**Record.** `live-runs.md` in the artifacts folder, one line per run, appended before the run starts:

```
- implement | E2E-2 | automated
- review-fix | E2E-2 | automated
- acceptance round 1 | E2E-2 | acceptance
- feedback round 2 | E2E-2 | requested by the person
```

An automated step counts the `automated` lines for its test before it adds one; the tester counts all `acceptance` lines. A retry adds a line. The file is never cleared, so it covers resumes and feedback rounds.

**Who reads it.** `.shared/verify-behavior.md` and `.shared/implement-change.md` hold the rules for the implementor's steps: write live tests so the ordinary test command, hooks and CI skip them unless `Live in CI: yes` (for example behind an opt-in variable or a separate command named in `Execution`), run them only by name, note each run first, and stop at the allowance with the row `not verified` and the reason. `.shared/commands/acceptance-test.md` holds the tester's rules for its share and its handoff note. `feedback/commands/address-feedback.md` notes a live run the person asked for as requested. `review-package/commands/rank-review.md` compares `live-runs.md` with the plan for the existing factory item about live tests rerun past the plan's limit.

**CI credit.** In `.shared/lib/review-ci.ts`, `testPlanIds` becomes a parser of each test plan entry's block that returns two sets: the CI tests, and the live tests CI does not run. An entry with a `Live effects` line that is not `none` is live; it is a CI test only when its `Live in CI` line says `yes`. The line match follows `review-inventory.ts`: an optional list marker and bold label, any case, and a value read by its first word, so `**Live in CI:** Yes, on each push` counts. `review-inventory.ts` passes both sets to `citesCiTest`, which returns false first when a row cites a live test CI does not run, before the outside-CI words, the CI test IDs and the test path fallback.

**Acceptance's share.** The envelope's `Live runs` is one total for acceptance across its rounds. The tester counts every `| acceptance` line in `live-runs.md`. In a line's middle column it names the test whose effect a run exercises, or the action in a few words when no test covers it, such as `- acceptance round 2 | opened an issue from the CLI | acceptance`.

### 5. Ranking: rank, then place

```
today:    rank-review -> check-ranking -> repair-ranking -> recheck-ranking -> place-ranking -> prepare-page-review
proposed: rank-review -> place-ranking -> prepare-page-review
```

- In `review-package/review-package.yaml`, delete `check-ranking`, `repair-ranking` and `recheck-ranking`. `place-ranking` depends on `rank-review`, always runs, and takes `$rank-review.output`. `prepare-page-review` depends on `place-ranking`. Delete `review-package/commands/repair-ranking.md`.
- In `.shared/lib/finish-run.ts`, the `place-ranking` op checks the ranking first. When it passes, it is saved unchanged. Otherwise it is placed with `placeRanking`, checked again, and saved; a placed ranking that still fails throws, as today. Delete the `check-ranking` op.
- In `.shared/lib/review-ranking-fixes.ts`, `fillItemFacts` also fills, when an item has none to it, the link of each required record the item covers. This is an owned fact, so a ranking whose only gap is such a link passes the check and is saved unchanged, with no placement.
- In `placeRanking`, `repairCandidate` replaces an item's broken links from the same records, before deciding to drop it. It drops an item only when no link can be built and the item is not a failure or a linkless finding.
- `repairedItem` drops a retest option, not the whole question, from an item with no journeys. A question left with fewer than two options, or with only options of kind accept, is dropped. An item then left with no valid question gets the standard question, as today.
- `placementChanges` and its comparison ignore facts a script owns: type tags added from required items and links filled from records. The placement records a reason for each field it clears or drops and each item it drops, as it goes: evidence that names no recorded command evidence, a retest option on an item with no journeys, a left-off entry that is not an agent decision, a broken link, an item with nothing to link to. The `factory:placed` item names each one with its reason, in place of today's generic "Changed ... to satisfy the ranking check" and "Dropped ... after the ranking check".
- Fix the instructions at the source. In `review-package/review-package.yaml`, give the ranking schema's item `evidence`, `links` and `leftOff` fields descriptions: an item's `evidence` is one command evidence file ID from `review/evidence.json`, or empty. In `review-package/commands/rank-review.md`, offer retest only on items that list journeys and a work option otherwise, say `leftOff` takes only agent decisions, and say every item other than a failed step or factory item needs a link.

### 6. Page edits

- In `.shared/lib/page-edit-actions.ts`, replace `candidateProblem` with a smaller check that asks only whether the placement could keep the edited item. It reuses the placement's own tests: `validItem`, the factory rules in `factoryProblems`, and whether `repairCandidate` keeps the item once its links are filled. It also keeps the rule that a new finding the page review adds or promotes links to a committed file. An edit that fails it is skipped, and the item stays as it was. The guardrails stay: an unknown ID, a script-written factory item, a removal of a failure or open dispute, a decision removed without a reason, and a move into factory. Every other edit is applied, and `page-review.ts` runs the fill, check and placement that follow, unchanged. The ranking check no longer runs per edit, so a broken question, a missing type tag or an evidence field never stops an edit.
- `add` of a factory item with an empty or invalid slug makes one from its title: its lowercase ASCII letters and digits, with each other run of characters made one hyphen, cut at a hyphen to at most 60 characters, or `item` when nothing is left, with `-2`, `-3` and so on when the code is taken.
- `applyEdit` sends a `replace` whose ID starts with `live-` to `editLive`. It takes the line's feature and tests from the edit's `feature` and `tests`, or else from `item.title` and `item.summary`, and keeps the line's current value for any part the edit leaves out. `editLive` checks the result with `validLiveLine` for a replacement as it does for `live`, and skips an invalid one.
- `review-package/commands/review-page.md` says the `live` action with a line's ID changes that line and that factory items need no slug.

### 7. Feedback responses

In `.shared/lib/review-work.ts`, `sanitizeResponses` changes:

- An entry with an unknown item becomes `item: "note"` only when its item, trimmed, is the note's text or the start of it, its status is valid, and no other entry already uses `note`. The note is `saved.note` for a plain-text answer, or the `note` of the answer entry whose item is `note` when the page sent it.
- When any entry was mended, the file is rewritten with the mended entries, so closure, the recap and the page read `note`. A mend alone passes the check and writes no `.rejected` copy.
- Any other entry with an unknown item or status is set aside. The file the scripts read keeps only valid entries, so closure and the recap stay safe.
- A log code that no log has is dropped from its entry, as today.
- Whenever an entry is set aside or a code dropped, the original file is copied to `review-response-round-<n>.json.rejected`, and the check's problems name each entry by its position, item and status, and each dropped code, with the reason.

`feedback/commands/address-feedback.md` says the item for a plain-text note is the literal string `note`.

### 8. Verdicts

In `.shared/lib/review.ts`, `applyVerdicts` maps the verdict by the finding's state before anything else: on `fixed`, `accepted` becomes `confirmed` and `contested` becomes `rejected`; on `declined` or `replied`, `confirmed` becomes `accepted` and `rejected` becomes `contested`. `accepted_decline`, `contested`, the state and the history entry all use the mapped verdict. The history note keeps the reviewer's reason and says which verdict was returned when it was mapped. Anything still invalid is ignored, as today.

`.shared/commands/review-change.md` and `review-cycle/commands/re-review.md` name the two verdicts that fit each finding state.

### 9. Top-level comments

In `.shared/lib/ci-comments.ts`, `hasComments` counts unresolved threads only. Person comments stay in `issueComments`, and the CI report in `.shared/lib/ci-report.ts` lists them, with bot comments, under an informational heading. `finalize.ts` needs no change. `finalize/commands/fix-pr.md` stops asking for work on top-level comments. `factory-workflows/archon/AGENTS.md` and the docs say that requests on the forge belong in review threads or a requested-changes review.

### 10. Docs

Update `docs/implementing-a-change.md`, `docs/workflow-reference.md`, `docs/roles-and-settings.md` and `docs/coming-from-agent-runner.md` for the removed recheck and ranking repair, `docs/reviewing-a-run.md` for the red items a row not verified gets, and `docs/glossary.md` for the live allowance. Keep the glossary entry a definition only.

## Decisions

- **Remove the recheck instead of moving it.** An earlier draft ran the recheck before the pull request and after each acceptance fix. That kept a step whose job a fix step can do while its context and setup are fresh. Removing it leaves one rule, in `verify-behavior.md`.
- **Fix steps may leave CI-run checks to CI.** CI runs after every acceptance fix and at finalize, and the review package already credits CI-run tests. Rerunning them locally would only slow each fix.
- **Count live runs, not changes: per test for the automated steps, one total for acceptance.** One total in changes needs every agent to add up different kinds of effects. The automated steps run tests by name, so they count per test. The tester exercises the product and may make a live change no test covers, so it counts all its runs against one total. Both are counted by reading one file. The person still sees what each run changes.
- **Live tests are opt-in.** Counting runs that the ordinary suite, hooks or CI make would need a controller. Keeping live tests out of those paths unless the plan approves CI is a rule the implementor follows while writing the test.
- **A live row with no runs left is red.** Crediting acceptance's evidence would need a link between journeys and checklist rows. The red item gives its reason, and the ranker can say what acceptance saw.
- **One mending place.** The placement already holds every ranking rule and runs after the page edits. A second, field-by-field checker in the edit script would repeat the rules and drift from them.
- **Fix the prompts that contradict the check.** Mending alone would leave the ranker making the same mistakes on every page, each one noted. Fixing the prompt and schema makes most mends rare.
- **Map verdicts both ways.** The prompt fix makes the wrong pair rare. Mapping keeps a negative verdict from being lost when it still happens, and mapping first keeps a confirmed fix from being recorded as an accepted decline.
- **Set bad responses aside instead of keeping them in the file.** Keeping them would make every reader of the file revalidate them. A copy keeps the work for diagnosis.
- **Top-level comments are informational.** No forge operation can mark one answered, so counting them makes a blocker no step can clear. Filtering only bot mentions would leave every other person comment able to block.
- **Keep the push node IDs.** Renaming them would touch every fixture and any outside report keyed by step name, for a clearer name only.

## Risks / Trade-offs

- [Fix turns take longer when a fix touches code under a slow check] → One command per check, 10 minutes each, and CI-run checks may be left to CI.
- [The allowance is an instruction an agent can ignore] → Each run is noted first, and the ranker compares the record with the plan, so an overrun reaches the page as a factory item.
- [A live test the implementor forgets to make opt-in still runs with the ordinary suite] → The test plan names it live, the rule is in the implementor's instructions, and the record shows runs only for steps that noted them. This stays an instruction, as the proposal chose.
- [Plans written before this change have no live lines] → Their tests count as local, as today. Acceptance follows its authorized effects as written.
- [A mended item reads worse than a repaired one] → The page review reads every page and can rewrite it, and each mend is named on the factory item.
- [The placement drops fewer items, so a weak item may reach the page] → The page review can remove it with a reason.
- [Wide fixture churn] → Mechanical: drop the `acceptance__list-unverified` stubs and the three ranking stubs; rename the fixtures that test the repair path to test placement.
- [With the review page off, a person's top-level comment on the forge is not acted on] → The docs and the CI report say to use a review thread or a requested-changes review.

## Migration Plan

- Ship as one pull request. Runs already started keep the pack they started with, since Archon freezes it.
- No setting, role or input changes. Resuming a run started on the old pack is refused by Archon as today, so no run mixes the two.
- Anything outside the repository that keys on the step names `list-unverified`, `recheck-unverified`, `check-ranking`, `repair-ranking` or `recheck-ranking` needs an update; `push-recheck` and `place-ranking` keep their names.
- Rollback is a revert. The new run files and lines are ignored by the old pack.

## Verification

Add tests to the existing suites in `factory-workflows/archon/tests/`. Do not test prompt or template text.

- `acceptance.test.ts`: `startRound` moves the log to the recorded round's name; moves nothing when the round starts again, also when the earlier round wrote no log; the gate fails when only an earlier round's log exists.
- `review-package.test.ts` and `review-ranking.test.ts`: the `place-ranking` op saves a passing ranking unchanged; it clears a sentence in `evidence`, drops a retest option without journeys, drops a left-off review finding and places the finding, and fills links for an item with none; a retest option is dropped while the question's other options stay; the placement item names those mends with their reasons and not added type tags or filled links; a ranking whose only gap is a required record's link is saved unchanged; a failed row left out is placed in red.
- `page-review.test.ts`: an edit whose dispute questions break the rule still applies its text, and the placement restores one question per dispute; a `replace` that drops a required type is applied with the type added; a `replace` on a `live-` ID changes the line; a factory `add` with no slug is placed with a slug from its title; a `replace` that empties a summary, or gives a factory item a question, is skipped and the item stays; a `live-` replacement that gives only the feature keeps the line's tests.
- `review-response-unit.test.ts`: a note's text as the item becomes `note` and the file is rewritten, for a plain-text note and a page note; a page item ID is set aside even while the note is unanswered; page item IDs are set aside, copied to the rejected file and named; valid entries alongside them count; a missing log code is dropped and named.
- `review.test.ts`: on a fixed finding, `accepted` closes it with `accepted_decline` false and `contested` reopens it with the reason; on a decline, `rejected` contests it.
- `ci-comments.test.ts` and `finalize.test.ts`: a person's top-level comment leaves `hasComments` false and finalize passes; an unresolved thread still fails it.
- `review-ci.test.ts`: a row citing a live test without `Live in CI: yes` gets no credit, also when it cites the test's file; or when it also cites a CI test; with `Live in CI: yes` it does, bold labels and any case included; a plan with no live lines behaves as today.
- `params.test.ts`: update the wiring checks for the removed nodes, such as the implementor session's node count, the ranking schema compared with the repair's, and `prepare-page-review`'s dependencies.
- Workflow fixtures under `implement-change/fixtures/` and `implement-maintenance/fixtures/`: update the stubs for the removed nodes, and keep one fixture each for a ranking placed with no repair and for the push after the rounds failing and being repaired.
