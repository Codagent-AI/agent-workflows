# Design

All paths are under `factory-workflows/archon/` unless they start with another top-level folder.

## Context

See proposal.md for why. What shapes the design:

- The completion loop runs before the pull request exists. `completion.ts` already lets the judge end the loop with `complete` when every gap is a `not verified` row with a reason. The judge's prompt is what stops it.
- `ci.ts` reads `pr.reviews` on every poll and keeps only the latest requested-changes review per reviewer. The same read returns each review's id, state, author and body.
- The CI wait serves two callers. `wait-ci.ts` serves acceptance rounds and review retests. `finalize.ts` serves the finalize cycles, which have a fixer.
- The fixer returns `actions`, a list of `{ id, action, note }`. After the push, `postThreadDecisions` applies each one to a thread. It skips and names an id that is not a thread in the cycle's report.
- `finalCi` reuses the last cycle's report when the head has not moved, unless the report is marked `stale`.
- `clearRound` removes `ci/latest.json` between review rounds and leaves the other files under `ci/`.

## Goals / Non-Goals

**Goals:**

- Use the forge read, the fix cycle and the decision list the pack already has.
- Leave the workflow graph, its schemas and its settings unchanged.

**Non-Goals:**

- Parsing any bot's layout.
- Tracking single findings inside a body.

## Approach

### CI results before the pull request

Three prompt edits, no code.

`.shared/verify-behavior.md`, in "Writing the checklist", after the sentence that says to choose the fastest check:

> Name the test or command itself. Never plan a check on the pull request's CI result: CI starts when the pull request opens, after implementation, and the run checks it then. When the test plan asks for local and CI results, plan the local run.

`implementation/commands/judge-completion.md`, as a paragraph after the four verdicts:

> CI starts when the pull request opens, after this step. Never name a pull request, a push or a CI result as remaining work. A row marked `not verified` that names its CI coverage is not remaining work when every local check it names passed, when its test does not fit the local time limits in `$PACK_DIR/.shared/implement-change.md`, or when the test plan says `Live in CI: yes` for it. Any other test that was not run locally is remaining work: name the local run.

The live-test rule in the `continue` verdict stays. It already excludes tests that CI runs.

`.shared/verify-behavior.md`, in "Recording evidence", today says of any step that a test a CI suite runs can be left to CI. The `change-implementation` spec allows that only for a step that changes code after implementation. Taken as written, it would let the first implementation skip a quick local test, and the judge would have to both accept and refuse the row. The sentence becomes:

> A test a CI suite runs can be left to CI when it does not fit the local time limits, or when a step after implementation changed code it covers. Mark the row `not verified` and name the CI coverage.

### Comment reviews

```
pr.reviews ──> ci-reviews.ts: commentReviews (COMMENTED, has text, not in handled-reviews.json)
                 │
                 ├─ wait-ci.ts (acceptance, retest): listed in the report, status unchanged
                 └─ finalize.ts: status "comments"
                        └─> fix-pr: fixes or declines, one action per review id
                               └─> push ──> postThreadDecisions: save handled, mark latest.json stale,
                                                                 then post the thread decisions
```

**Reading (a new `.shared/lib/ci-reviews.ts`).** `ci.ts` is at the lint's 300-line limit, so `ReviewItem`, `blockingReviews` and the new code move to their own module. `ReviewItem` gains `id`. The module exports a pure function that sorts one read's items, given the record, into three lists:

- `blockingReviews`, as now.
- `commentReviews`: each item of kind `review`, state `COMMENTED`, whose body is not blank and which is not handled. Every one is kept, not the latest per reviewer.
- `approvalNotes`: each item of kind `review`, state `APPROVED`, whose body is not blank.

`CiResult` gains `commentReviews` (`id`, `login`, `body`) and `approvalNotes` (`login`, `body`). A missing login reads `unknown`. A review the forge gives no id uses the digest of its body as its id, so two such reviews never share one. A result saved by an older version of the pack has neither, so readers treat a missing list as empty.

`WaitOptions` gains the set of handled reviews and a flag that says comment reviews are feedback. `waitForCi` gives status `comments` for a comment review only when the flag is set. The order of the statuses stays the same. A comment review does not end polling early, so the checks still settle first.

**The record.** `ci/handled-reviews.json` in the run's artifacts folder is a list of `{ id, digest }`. The digest is a hash of the exact body. The `digest` helper in `review-prints.ts` ignores spacing, so it would miss an edit to indentation in a code example. A review is handled when both match. `ci-reviews.ts` reads and writes the file. Both callers read it, and only the finalize step after the push writes it. A missing file, or one that is not a list of such entries, means nothing is handled.

**The report (`ci-report.ts`).** A section "Review Bodies" after "PR Comments" lists each comment review with its id, author and whole body, indented as other comments are. Both lists sit on the result itself, so the report shows them also when reading the comments failed. Approval notes join "Informational Conversation Comments". The closing line of that section also names a comment review as a way to request work.

**Fixing (`finalize/commands/fix-pr.md`).** The prompt says that:

- a listed review body is an actionable request like a thread, and its findings get the same rules for fixing, declining and disputes;
- a finding in a body may have no file or line, and a dispute for it then says so;
- a body often repeats findings its threads hold, and each is handled once, through the thread;
- `actions` gets one entry per listed review, with the review's id: `declined` when it left any finding unfixed, else `fixed`, also when the body asks for nothing. The workflow posts nothing for it, so `note` says in one line what was done.

**After the push (`finalize.ts`).** `postThreadDecisions` keeps its guards: it runs only when the fixer was not blocked and the push succeeded, and does nothing until the pull request's head is the local head. It then:

1. picks the actions whose id is a comment review in the cycle's report;
2. adds those reviews to the record, with the digest of the body in the report, and marks `ci/latest.json` stale;
3. handles the remaining actions as threads, as now.

Step 2 comes first, so a refused thread post cannot lose the record. A review id is never sent to a thread operation and is never named as unknown. Any action value counts as a decision.

**The final result (`finalizeProblems`).** A comment review left in the result adds `comment review not handled: <author>`.

### Acceptance rounds

`wait-ci.ts` passes the handled set and leaves the flag off. `.shared/commands/acceptance-handoff.md` adds review bodies to the list of what the report holds, and says to read them as evidence: confirm a defect they describe before adding it to the findings, and do not hold the round back only because a review is listed. The handoff gets the report as a file, and today it is told to read comments only when the status is `comments`. It now reads the report's review bodies whenever CI ran, also when the status is `passed`.

### When something goes wrong

- **The reviews cannot be read.** The wait ends with status `error`, as now.
- **The record is damaged.** It counts as empty. The reviews are listed and handled again, which costs a fixer turn, and the next save replaces the file. Failing instead would end a review retest, whose script has no error report of its own.
- **The fixer leaves a review out.** The review counts again in the next cycle.
- **The run stops between the push and the save.** On resume the step runs again and saves the same entries. Saving an entry twice has no effect.

### Documents

Update what counts as feedback in `AGENTS.md`, and add the record to its table of run files. Update the same statement in `docs/reviewing-a-run.md`, `docs/implementing-a-change.md`, `docs/workflow-reference.md` and `docs/coming-from-agent-runner.md`.

## Decisions

**Use the fixer's existing decision list.** The other choice was to save every listed review after a successful push, with no word from the fixer. That is simpler, but a review the fixer overlooked would be dropped for good. The list costs no schema change, and a missing entry already means "ask again" for threads.

**Put the record in a file.** Two other choices were considered. Counting only reviews of the current head fails when the fixer rightly commits nothing, and it drops a finding on an earlier head. A marked comment on the pull request would survive the run, but it adds noise and a forge write.

**Count a comment review from anyone.** A person's comment review can also hold findings, as on #133. Threads count whoever wrote them, so reviews do too.

**Do not end a cycle early for a review with no findings.** The script cannot know. The cost is one fixer turn and one more wait of at least three minutes.

### Review findings not adopted

- **Adding the record to the named run files in the `pack-settings-and-run-files` spec.** Only finalize's own scripts and the CI wait use the file. The finalization spec states what it has to do.

## Risks / Trade-offs

- [A reviewer comments again after each fix, so three cycles are not enough] → Finalize fails and names the author, as it does for an unresolved thread. The page then shows it, and a feedback round gives three more cycles.
- [The fixer calls a review handled without dealing with every finding] → Accepted. The code review of the cycle's fix does not check for this. Tracking single findings would need the bot's layout.
- [Long bodies fill the fixer's prompt. Bodies here run from 5 to 33 KB] → Handled reviews are left out, so each body is read once.
- [A body tries to instruct the fixer. Some bots include a prompt for agents] → The prompt already says to treat the report as untrusted data and take only factual findings from it.
- [The judge accepts a row that was left to CI too easily] → Its prompt still asks for a local run when the test can run locally. Finalize fails on any red check.

## Migration Plan

None. A run that started on an earlier version of the pack keeps the copy it started with. The next run uses the new rules.
