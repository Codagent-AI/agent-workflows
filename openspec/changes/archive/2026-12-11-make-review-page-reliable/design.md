# Design

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are from the repository root. `lib/` means `factory-workflows/archon/.shared/lib/`.

## Context

See `proposal.md` for why. The specs in this change say what each capability must do. This section covers only the current code those specs touch.

- **Open or closed.** `inventory()` in `lib/review-inventory.ts` decides which items are still required. It does this on every call, and `lib/finish-run.ts` calls it three times per round: prepare, rank and publish. It reads:
  - the checklist and both logs, including a `Settled in review round` pattern in `logItems`;
  - `review/pages.json` and the saved answers, with `asksNoWork` deciding by option id;
  - `review/prints-round-N.json` fingerprints, through `answerStates`;
  - `review/factory-shown.json`;
  - the response statuses, through `dismissedSource` and `fixedFinding`;
  - `pendingReviewRound`, and the reviewed and retested commit lists.

  `sharedSources` in `lib/review-pages.ts` reads the published page's embedded page data to find which sources a shared question covered.
- **Options.** `Option` in `lib/review-questions.ts` is `{id, label, detail?}`. Meaning comes from ids in several places:
  - `noWork`, `restingOptions`, `validQuestion`, `recommendsWork` and `sharedQuestion` in `lib/review-questions.ts`;
  - `isRetestQuestion` in `lib/review-dispute-questions.ts`;
  - `feedbackOptions` and `factoryOptions` in `lib/review-filing.ts`;
  - `structuredAnswer` and `selectedJourneys` in `lib/review-round.ts`;
  - `requestedFixes` in `.shared/scripts/prepare-review.ts`;
  - `sentCommits` in `lib/review-revisions.ts`.

  The page's script and the run's server both include `lib/review-send.ts`. `factory-workflows/archon/.shared/lib/publish-review.ts` transpiles it into the page.
- **Owned facts.**
  - Item types are a comma-joined string, checked by `validItem` against the `TYPES` set in `lib/review-package.ts`.
  - `requiredItemProblems` rejects a Late commit item without two patterns in its prose: `N files changed` and `Tests:`. `lateCommit` writes both into the item's details.
  - Page-review `replace` in `lib/page-edit-actions.ts` overwrites every field. `candidateProblem` runs the strict check on each edit before `placeRanking` gets a chance to repair it.
- **Reviewed commits.**
  - `.shared/scripts/record-review.ts` and `factory-workflows/archon/review-cycle/scripts/end-review-round.ts` call `markReviewed` only when the place is `finalize`.
  - A feedback round records only `review/review-round-commits.json`, through `markReviewRoundDone`.
  - Reviews before the pull request and in acceptance rounds record nothing.
- **Requested fixes.**
  - `requestedFixes` collects items answered with option `fix`, their log sections and the response's `requestedFindings`.
  - `reopenRequested` in `lib/review.ts` reopens only findings marked `handed_off`.
  - `handoff` never marks a `low` finding, so a low finding can't be reopened.
- **Evidence.** `lib/review-media.ts` requires `shows` in both manifests. It drops a whole entry for a missing field and records a problem. Those problems reach the tester's handoff through `check-round-evidence` and the page's `factory:review-media` card.
- **Run pinning.** Archon freezes the pack for a run when it starts. A run never reads state written by an older pack, so no state needs converting.

## Goals / Non-Goals

**Goals:**
- **One function decides open or closed.** It reads the saved answers, the kinds on the published page and the response files. It never reads log prose.
- **Each fact has one writer:**
  - scripts write types, sources, commit facts and standard options;
  - agents write wording and judgment;
  - every code review records the commits it read the same way.
- **Script-owned ids only.** No code reads meaning from an option id the workflow didn't write.
- **Same rule on page and server.** The page and the server refuse no-work feedback with one shared function.
- **Real-script tests.** Composed tests drive the real scripts across three rounds.

**Non-Goals:**
- Changing the ranking flow's nodes or their order. Gather, rank, check, repair, place, page review, apply edits and publish stay as they are.
- Changing how prints are written. Prints are still written for every item, but only failures read them.
- Converting old runs' state. See Run pinning in Context.

## Approach

### 1. Closure: `closedSources`

`inventory()` replaces `answerStates`, `restingSources`, `dismissedSource`, `fixedFinding` and the `dismissed` union with one function, `closedSources(dir, items)`, in `lib/review-closure.ts`. Every caller that used `restingSources` calls it instead, including `openFailures` in `lib/review-page-data.ts`.

For each source of each item it finds the latest page that asked about it. It reads that page's saved choices for the source, using `sourceChoices` with `sharedSources` as today, and resolves each choice's kind (section 2). It then applies these rules in order:

| Source | Closed when |
|---|---|
| A code named in a response entry's `logged` list | That entry's status is `fixed`, `settled`, `no-change` or `unchanged`. So the dispute a `spec-change` entry names stays open. |
| A commit sent to a review round | A review recorded it (`pendingReviewRound`, unchanged). |
| A commit selected for retest | It is in `review/retested-commits.json` (unchanged). |
| A failure source: a checklist row or `failure:*` | The latest answer asked no work, and its print is the same as on that page. |
| A source behind a review finding the reviewer asked to fix | The feedback round's review cycle recorded a result (section 6). |
| Any other source: decisions, disputes, findings, Late commits, human checks, page-review sources | The latest answer asked no work. Or it asked for work, and that round's response for the source has status `fixed`, `settled`, `no-change` or `unchanged`. Or the status is `spec-change` and the entry's `logged` names a dispute code. |
| A decision, dispute or `failure:acceptance` a factory card stood in for (`factory-shown.json`) | As if answered with no work on that page. A decision or dispute then stays closed; `failure:acceptance` follows the failure rule. |

- **What asks no work.** An answer asks no work when every choice's kind is `accept` or `follow-up`, and it has no note and no Other text. A blank `note` choice on an item without a question counts as `accept`.
- **What stays open.**
  - A work answer whose response is `declined` or missing leaves the source open.
  - A source the latest page showed, with no choice for it in that page's saved answer, stays open. That happens after a plain-text note or a refused merge, which saves only follow-up and factory choices.
  - The red checklist rows and failure sources in `kept` keep their current exception: a response alone never closes them.
- **Prints.** One function, `sourcePrint(dir, source)`, computes a failure source's print from its own record: the checklist row's cells, or the failed step's problems. Item text never enters it. The inventory writes the round's prints. The publisher writes the description failure's print with the same function, since that failure happens while publishing. `page-review.ts` stops writing prints; a finding's `basis` stays, since `linklessFinding` reads it.
- **Factory cards.** `visibleFactory` keeps its rule: a script's card shows again only when its problem list changes, and a ranker's card while a source it covers is open. "Open" comes from `inventory().required`, so `closedSources` still decides it.
- **What is removed.**
  - `logItems` drops the `Settled` pattern, and `logItem` drops `basis`.
  - `answeredItems`, `review/answered.json`, `Item.repeats` and `Item.answered` go.
  - So do `lib/review-repeats.ts` and its uses in `lib/settle-ranking.ts` and `lib/review-package.ts`.
  - `answeredLine` in `lib/review-send.ts` goes, along with the repeat line on the page and the `repeats` field in the ranking schema.
- **Logged entries.** The response entry gains an optional `logged: string[]`. `checkResponse` in `lib/review-work.ts` keeps an entry's `logged` codes only when each matches a decision or dispute code in the committed logs. It drops unknown codes the way it drops unknown items today, failing the check with the existing message. `address-feedback.md` tells the implementor to name each entry it writes while carrying out an answer, including the dispute it logs for a spec change, and drops the Settled instructions.

The `Spec edit:` and `spec-change` parsing in `logItem` stays, because it words an option and doesn't decide closure. It is made tolerant of list markers and bold: `^[-*\s]*\**(?:Spec edit|Edit):\**\s*(.+)$`. `spec-change` is matched only on the entry's status line.

### 2. Option kinds

- **`Option` gains `kind`.** `Option` becomes `{id, label, detail?, kind: 'accept' | 'follow-up' | 'work'}`. The shared `&questions` schema in `factory-workflows/archon/review-package/review-package.yaml` requires `kind`, so the ranking and the page review both supply it.
- **Standard options.** A table in `lib/review-questions.ts` lists each standard option by id, with its fixed kind, label and detail. Each standard id has one meaning everywhere, so the Late commit's and the retest's accept options get ids of their own. An id an agent writes that is not in the table, such as `keep` on a decision, carries its own kind.

  | Standard id | Kind | Label |
  |---|---|---|
  | `fix` | work | Fix it in the next round |
  | `leave` | accept | Leave it for me to handle |
  | `follow-up` | follow-up | File a follow-up issue |
  | `review-round` | work | Run a review round |
  | `skip-review` | accept | Keep it without a review |
  | `retest` | work | Retest |
  | `skip-retest` | accept | Continue without retesting |
  | `spec-edit` | work | the dispute's edit, in plain words |
  | `drop` | accept | Drop the request |

- **Options are normalized before the check.** `fillOwnedFacts` (section 5) normalizes each option, so a standard option with a wrong kind is never rejected. An option with a standard id takes the table's kind and label and keeps the agent's detail. `spec-edit` keeps the agent's label, since it describes the dispute's edit. An option of kind `follow-up` takes the follow-up label, whatever its id. `settleQuestions` still runs after the placing and after the page review, and applies the same normalization to the questions it writes.
- **Id checks become kind checks.**
  - `validQuestion`, `recommendsWork`, `sharedQuestion` and `asksNoWork` read kinds.
  - `isRetestQuestion` and `sentCommits` keep reading standard ids (`retest`, `skip-retest`, `review-round`, `skip-review`), which only scripts write.
  - Filing reads kind `follow-up`. `file-issue` stays the factory checkbox's id.
- **Reading a choice's kind.**
  - `PageItem` in `lib/review-pages.ts` gains its questions' options. A function `choiceKind(page, choice)` finds the page item that covers `choice.item`, then its question at `choice.question`, then the option with `choice.option`, and returns that option's kind.
  - Special choices:
    - `item: 'note'` (the summary comment) is work;
    - `option: 'note'` is accept when its note is blank, else work;
    - `other` with text is work;
    - `file-issue` is factory.
  - An option the page didn't offer counts as work. Its item then stays open and the feedback is never refused because of it.
  - `applyAnswer` saves each choice's `label` and `detail` from the page's option, so the implementor reads the wording the reviewer saw.

### 3. No-work feedback and Merge filing

- **One shared rule.** `asksForWork(choices, comments, kindOf)` lives in `lib/review-send.ts`, so the page and the server run the same code.
- **On the page.** `review-page.js` calls it with kinds from its own page data before sending feedback. If nothing asks for work and Merge is shown, it shows the message and sends nothing. When Merge is hidden because the archive or finalize failed, it sends.
- **On the server.** `applyAnswer` in `lib/review-round.ts` calls it after `parseAnswer` and before `recordAnswer`, with kinds from `choiceKind`. On refusal it returns the existing `stale` output with the reason, the same path `mergeAnswer` uses when finalize failed. The refusal is skipped when:
  - the step results show the archive or finalize failed;
  - the answer is being resumed (`resumePending`);
  - the answer is plain text, which is a note.
- **Merge sends follow-ups.**
  - The page's merge payload, built in `collectReview`, includes follow-up choices alongside `file-issue` choices.
  - `structuredAnswer` keeps choices of kind `follow-up` or id `file-issue`.
  - `fileAfterMerge` files both, through `filePageIssues` with the follow-up issue request.
  - `confirmMerge` counts follow-up and factory issues separately.
  - After a refused merge, the saved answer holds the follow-ups, so `begin` and `fileFollowUps` file them in the next round as they already do.
  - The other places that read only `file-issue` read follow-ups too: `parseAnswer` keeps saved follow-up choices on a plain-text `merge`, as it keeps `file-issue` ones; `finishExistingMerge` records them; `filePageIssues` and `followUpsLeft` resolve kinds through `choiceKind`; the page's merge status counts follow-ups as sent answers.

### 4. Reviewed commits

- **Every review records its range.** `record-review.ts` calls `markReviewed(start, end)` for every place when the review ran, which is when `INPUTS_NEEDED` is not `false`. `end-review-round.ts` does the same after a re-review, unless the fixer was blocked and the re-review did not run.
- **Removed.** `markReviewRoundDone`, `review/review-round-commits.json` and the file write in `reviewRoundStart` go. `reviewRoundStart` keeps computing the review's start revision.
- **No other change needed.** `laterCommits` already skips reviewed commits, and `pendingReviewRound` already reads `reviewedCommits`, so neither changes.

A review that ends without a result records nothing, so its commits stay Late commits.

### 5. Script-owned facts

- **Types as an array at the boundary.**
  - Both schemas declare `type` as an array of the eight type names, with `minItems: 1`.
  - `decodeRanking` and the edit decoder join the array into the internal comma-joined string, so the rest of the code is unchanged.
  - `typeAliases` and the alias path in `normalizeTypes` go.
- **`fillOwnedFacts(ranking, inventory)`** in `lib/review-package.ts` replaces `fillTypes` and the conditional half of `addRequiredFacts`. On each item it:
  - adds the type of each required record among the item's sources;
  - adds a `commit:<sha>` link for each late commit source;
  - sets `commits: [{sha, size}]` from git for those sources;
  - normalizes each option (section 2).

  It runs after the ranking is decoded and `stripCommitSources` has run, before the check, and again in `applyPageReview` after `applyEdits`. The page renders `commits` as one line per commit, with its link and size, under the summary. `buildPageData` resolves each commit's link with the item's other links. The agent's details stay prose only.
- **Checks on agent prose go.**
  - `lateCommit` stops writing `Tests: none named.` and the size into details.
  - `requiredItemProblems` keeps only its type check. Once the facts are filled there is nothing else for it to check.
- **Partial page-review edits.**
  - Every action that carries an `item` (replace, move, a promotion and restoring a decision) takes fields that are each nullable, and merges the non-null ones onto the current item, or onto the default item when restoring a decision. A null field keeps the current value. Every field stays listed in the schema, since some structured-output providers require every property.
  - The edit's `sources` field leaves the schema. `locate`, `restoreDecision` and `editLive` find the item by `id` alone.
  - `candidateProblem` runs `fillOwnedFacts` on the merged item, then the per-item check as today, so an edit no longer fails for a fact a script fills. An edit that still leaves the item invalid is skipped and the item kept, and goes to the `factory:placed` card as today. The full check and the placing still follow.

### 6. Requested fixes

The review state in `review/state.json` owns which finding the reviewer asked to fix and whether it is done.

- **Recording the log code.** When `saveHandoff` numbers a handed-off finding's log entry, it records the code in the finding's `logged_as`.
- **Collecting the request.** `requestedFixes` takes every choice of kind `work` except the standard `review-round` and `retest`, and expands shared questions through `sharedSources`. It maps each chosen source to its findings through `logged_as`. The response's `requestedFindings` adds findings the answer names only in free text, such as a note, or that no log holds, such as a `low` one. It passes `reopenRequested` one entry per finding, with whether that round's response declined it and the implementor's note. It no longer reads log sections.
- **`reopenRequested`** no longer requires `handed_off`. It reopens any requested finding that is not closed with a confirmed fix, and resets `contested`:
  - When the response declined it, it sets the finding to `declined` with the note. The re-review then judges the decline.
  - Otherwise it sets the finding to `fixed`, as today.
- **Closure.** The source behind a requested finding closes once the round's review cycle records a result. A finding the cycle leaves open, or whose decline it accepted, goes back to a log as a new entry through `handoff`, so the next page shows it under a new code. With code review off, or when the review records no result, the response decides, as for other work.
- **`handoff`** includes a `low` finding when it was reopened. So a requested finding that is still not closed when the cycle ends goes to the dispute log, which puts it on the next page as a new dispute. This is the spec change made with this design, in `specs/change-review/spec.md`.
- **Prompt.** `review-change.md` asks for a verdict on each requested finding, judging a declined one as a decline.

### 7. Key evidence

- **Manifest fields.** Both manifests accept optional `outcome` (string) and `links` (array of `{label, href}`). An entry needs `shows` or `outcome`. That check runs on the entry as written, before any field is dropped, so an entry whose only outcome is dropped stays.
- **Validation in `review-media.ts`.**
  - An outcome is dropped when it is empty or over 400 characters.
  - A link is dropped when its label is empty, its scheme isn't `http` or `https`, or its host is `localhost`, ends in `.localhost`, is `0.0.0.0`, or is a loopback address (127.0.0.0/8, `::1` or `::ffff:127.*`).
  - Each drop is added to that round's problems, so `check-round-evidence` and the `factory:review-media` card both see it.
- **Rendering.**
  - `acceptanceRecaps` and the page use the outcome, else `shows`, and leave the text out when neither is left.
  - `review-page.js` renders evidence links as external links in a new tab, re-checking the scheme, wherever the entry renders, the screenshot viewer included. They don't go through `githubLink`.
  - A key-evidence command entry puts its command and excerpt in a closed `<details>`. A link to the entry opens that `<details>` as well.
- **Prompts.** `acceptance-test.md` asks for `outcome` and `links` and stops asking for `shows`. `rank-review.md` asks the ranker to prefer, among equally relevant entries, ones with an outcome and a link.

### Data flow after the change

```
answers (saved) ──┐
published page ───┼─> choiceKind ─> closedSources ─> inventory().required
responses ────────┘                       ^   ^
prints (failures only, sourcePrint) ──────┘   |
review/state.json (requested findings) ───────┘

ranking ─> decode (types[] -> string) ─> stripCommitSources ─> fillOwnedFacts (facts, options) ─> check ─> repair ─> place ─> settleQuestions
page review edits ─> applyEdits (partial, by id; each edited item filled, then checked) ─> fillOwnedFacts ─> check ─> place if needed ─> settleQuestions
```

## Decisions

1. **Answers close items; prints only bring back failures.**
   - Considered: keep prints for every item and leave out the Settled mark from them. That fixes one formatting case and leaves every other edit able to reopen an item. A second record would still disagree with the answers.
   - Chosen: a failure source keeps its print, because a changed row or problem list is a new failure the run produced, not an agent's rewording.
2. **Kinds live on options; scripts own standard ids.**
   - Considered: infer kinds from ids with a larger alias list. That is the current failure mode with more entries.
   - Considered: let the submitted answer carry the kind. The page could then claim a kind the page never offered.
   - Chosen: the server reads kinds from the published page, the same source `sharedSources` already trusts.
3. **One shared `asksForWork`.** The page and the server have to agree, and `review-send.ts` is already compiled into both. A second copy would drift.
4. **Types are an array only at the schema boundary.** Converting the internal `type` string to an array would touch about fifteen functions and many tests for no behavior gain. The schema enum is what stops agents inventing types.
5. **Commit facts are a structured field, not prose.** Writing a size line into `details` and then detecting it again is the prose parsing this change removes.
6. **Nullable, not optional, edit fields.** Some structured-output providers need every property listed as required. Null for "keep" works with them all.
7. **Unresolved requested findings go to the dispute log.** This reuses the existing path to the page and adds no new item kind or state file.
8. **Logged entries are named in the response.**
   - Considered: telling agents not to log the reviewer's own choices. That is a fuzzy prompt line with no check.
   - Chosen: an optional field the response check validates against the logs. It closes an entry only with an answer whose work is done, so a spec-change dispute logged for an answer stays open for the reviewer.
9. **The review decides requested findings.**
   - Considered: closing the item from the implementor's response, as for other work. The response and the review would then be two writers, and they disagree when the review overturns a decline.
   - Chosen: the review state owns the finding, and handoff brings back what the review left open as a new entry. The response decides only when no review ran.
10. **Each standard id has one meaning.** Two options that shared `keep` or `leave` with different wording made normalizing by id overwrite an agent's own option. Separate ids for the Late commit's and the retest's accept options remove the clash.

## Testing

All tests go in the existing suites under `factory-workflows/archon/tests/`, test code only, and assert no prompt text.

- **Three-round composed cases.** Add these to `review-factory.test.ts`, and to a new `tests/review-closure.test.ts` because `review-package.test.ts` has no room under the lint's 500-line limit. They run the real entry points in order: `prepareRanking`, check and place, `applyPageReview`, publish, `startRound`, `checkResponse`, `prepareReview`, `recordReview`, `endReviewRound`, and the next round's `prepareRanking`. The fixtures are realistic agent outputs. The cases:
  - an accepted decision whose log entry gains a bold line stays off pages 2 and 3;
  - a new decision logged after an accepted one shows;
  - a feedback round's review commits are not Late commits, and finalize's re-review fixes aren't either;
  - a requested `low` finding whose fix the review rejects shows on the next page as a dispute;
  - a page-review summary correction on a Late commit item, with no type, reaches the published page;
  - feedback with only accepts and a follow-up is refused, and Merge then files the follow-up;
  - a failed finalize still lets no-work feedback start a round;
  - a work answer with a declined or missing response shows again;
  - a work answer the implementor declines as a spec change, naming the dispute it logged: the dispute shows and the original item does not;
  - a page answered with a plain-text note leaves every item it showed open;
  - a requested finding behind a shared question, with no `requestedFindings`, is reopened and checked;
  - a declined requested finding whose decline the review accepts comes back as a decision, and its old item does not;
  - a factory card turned into a concern that keeps `failure:acceptance`, accepted with no work, stays off the next page while the acceptance problems are unchanged;
  - a merge refused for a missing approval, then a plain-text `merge`, files the follow-up once.
- **Schema contract cases.** Build ranking and edit outputs that the YAML schemas allow, read from `factory-workflows/archon/review-package/review-package.yaml`, including:
  - unfamiliar option ids with each kind;
  - null edit fields;
  - single and multiple types;
  - log entries with bold and list markers;
  - an agent's own `keep` option on a decision, which keeps its label;
  - page-review edits that leave an item invalid, which are skipped with the item kept.

  Assert that each one is either used with its stated meaning or rejected with a reason. None may be silently misread.
- **Evidence cases** in `command-evidence.test.ts` and `evidence.test.ts`: outcome and link validation, dropping one field while keeping the entry, an entry whose only outcome is dropped, and an entry with only `shows`.
- **Removals.** Remove or rewrite the tests that pin removed behavior:
  - renamed disputes reappearing, repeats and `settleRepeats`: `review-package.test.ts` around 195;
  - decisions reopening on a changed log: `review-factory.test.ts` around 75 and 97;
  - the shortstat and `Tests:` rule: `review-package.test.ts` 57 to 70, and `review-fixes.test.ts` 34;
  - `markReviewRoundDone`: `review.test.ts` 414.

## Risks / Trade-offs

- **[An agent edits an answered decision to say something materially new, instead of logging a new entry]** The page won't ask again. → The implementor's and fixers' prompts say to log a new entry for a new problem. The page review can still raise a concern about it. This trade-off was accepted in the proposal.
- **[Reviewed commits lose the Retest offer]** A feedback fix that changes a tested journey isn't offered a retest. → The reviewer can ask for one in a note. This was accepted in the proposal.
- **[An option that isn't on the page counts as work]** A tampered answer could force a round. → This is a safe default: it never closes an item wrongly or skips work.
- **[A partial edit leaves stale text]** The agent may change the summary and leave details that contradict it. → The page review is told to name every field it corrects. The full check still runs.
- **[The prints model is still used for failures]** A checklist row reworded by the tester counts as changed. Some failed steps' problems hold an agent's reason, so a new reason counts as a change. → This is the current behavior for failures, and it errs toward showing.
- **[A ranker's factory card is matched by its slug]** If the ranker names the same problem with a new `factory:` slug in a later round, the card shows again. → This is the current behavior, and it errs toward showing.

## Migration Plan

- **No conversion.** Runs started before the change keep their pinned pack. Logs that already hold Settled lines are ignored.
- **Docs.** `factory-workflows/archon/AGENTS.md` loses `review/answered.json` and `review/review-round-commits.json` from its artifact table. `docs/reviewing-a-run.md` is updated for answering, Merge, Late commits and Key evidence.
- **No harness change.** agent-evals doesn't read any artifact this change removes.
- **Rollback.** Revert the commit. There is no data to restore.
