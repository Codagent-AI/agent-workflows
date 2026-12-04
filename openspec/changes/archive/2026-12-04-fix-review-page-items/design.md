# Design

This change is for the Archon pack in `factory-workflows/archon/`. Paths are from the repository root. `<pack>` stands for `factory-workflows/archon/.archon/workflows/codagent`.

## Context

See proposal.md, Why, for the motivation.

The review package today:
- runs inside `<pack>/review-rounds/review-rounds.yaml`, once per review round, after archive and finalize;
- is the `codagent-review-package` block in `<pack>/review-package/review-package.yaml`, with these nodes: `prepare-ranking`, `rank-review` (`@reviewer`, medium, fresh), `check-ranking`, `repair-ranking` (resumes `rank-review`), `recheck-ranking` and `place-ranking`. All the script nodes dispatch through `<pack>/.shared/lib/finish-run.ts`;
- saves its result in `review-attention.json` from `rankingNode` in `finish-run.ts`, when the check passes or when the placing runs.

`publish-review-package` in `review-rounds.yaml` then calls `publishPackage` in `<pack>/.shared/lib/publish-review.ts`.
- `publicationRanking` adds the script's factory items and the failed steps the ranking lacks.
- `renderPage` builds the page data in memory and embeds it in the HTML that `<pack>/.shared/lib/review-page.js` renders.
- `matchedHead` requires the pull request's head on GitHub to match the local head before anything is written.

Archon fails a run when any node fails. It has no setting that lets a failed node pass, so an agent node that fails ends the run, and a resume reruns it. Script nodes avoid this by returning a report instead of exiting with an error. `finishRun` already does that for most operations. It exits with an error only for the steps the run cannot go on without, such as `prepare-ranking`, `publish-review-package` and the pushes.

## Goals / Non-Goals

**Goals:**
- The page review reads the same content the page will show. Both come from one builder.
- Script failures in the new steps fall back to the page as placed, and never end the run.
- Every push goes through one helper with one set of rules.

**Non-Goals:**
- **No change outside this repository.** The implementation edits only files in this repository. It does not edit the agent-evals repository, its harness or launcher, the local Archon config, or the role bindings in `~/.archon/config.yaml`. The agent-evals fix for `@lead` attribution, described under Migration Plan, is made separately by a person, in its own pull request in that repository.
- No second page review after the edits.
- No retest of command evidence from the page.
- No new test suites or CI jobs. Tests go in the existing suites.

## Approach

### Review package flow

```
prepare-ranking → rank-review (@reviewer) → check-ranking
   └─ fails → repair-ranking → recheck-ranking
                 └─ fails → place-ranking
→ prepare-page-review → review-page (@lead) → apply-page-edits
→ publish-review-package → wait-for-review
```

Three nodes are added at the end of `review-package.yaml`:

1. `prepare-page-review`, a script, `op: prepare-page-review`.
   - It depends on `check-ranking`, `recheck-ranking` and `place-ranking`, with `trigger_rule: none_failed_min_one_success`.
   - It builds the page data from `review-attention.json` and writes it to `review-page-data.json`.
   - It returns `{ ok, problems }`.
2. `review-page`, an agent node.
   - `model: ['@lead', large]`, `context: fresh`, `mutates_checkout: false`, `command: review-page`.
   - `when: "$prepare-page-review.output.ok == 'true'"`.
   - `retry: { max_attempts: 1, on_error: schema_unmet }`. This retries transient errors and output that doesn't fit the schema.
   - Its output is the edits, described below.
3. `apply-page-edits`, a script, `op: apply-page-edits`.
   - It runs when `prepare-page-review` passed, with `result: $review-page.output`.
   - It returns `{ ok, problems }`.

Neither new script operation is in `finishRun`'s list of operations that exit with an error. Each catches its own errors and returns them.

### Page data builder

A new module, `<pack>/.shared/lib/review-page-data.ts`, exports the builder. It is moved out of `renderPage`. It takes the ranking, the artifacts folder, the change folder and a link context, and returns the page content:
- the summary and recap;
- the screenshots and commands;
- the key evidence;
- the acceptance recaps;
- the red, orange, yellow and factory items;
- the "Not tried live" lines.

`publicationRanking` runs inside the builder, so the review sees the failed steps and the script's factory items, as the page will.

- **Ids.** Each item gets an `id` of its tier and position, such as `red-2`, `factory-1` or `live-3`, and keeps its `source` list. Each `leftOff` entry gets one too, such as `left-1`. The ids hold only within one data file. They identify items for edits, and nothing else uses them.
- **For the review.** `prepare-page-review` calls the builder with a local link context and makes no GitHub call. Each link is given as its target (`path#L12`, `commit:<sha>` or `log:D-1`) with a flag saying whether git resolves it at the head. The data also has:
  - the `leftOff` list;
  - the list of files the pull request changes against the base branch;
  - the paths of the run's records: the artifacts folder and Archon's run log, `$LOG_DIR/$WORKFLOW_ID.jsonl`. The run log records each agent's messages and tool calls, so the review needs no provider's session files.
- **For publish.** `renderPage` calls the same builder, with the GitHub link context `matchedHead` gives. It adds the header fields: title, repository, pull request number and URL, size, merge state and the wait flag.

### The page review node

The new command is `<pack>/review-package/commands/review-page.md`. Its brief is a question, as the proposal says, not a list of rules.
- It points the agent to `review-page-data.json` and the records listed in it.
- It says plainly that this is not a code review. The agent reads a changed file's diff only when an item points to that file. A defect it notices anyway becomes a New finding concern.
- It says what to trace for factory items and unexplained run behavior.
- It repeats that a factory item must not include private details of the run's repository, because its issue is public.

The node's `output_format` is `{ edits: [...] }`. Each edit has every field, with the fields its action doesn't use left empty:
- `action`: one of `remove`, `move`, `replace`, `add`, `pick-evidence` or `live`.
- `id` and `sources`: the item it changes. Both are empty for `add` and `pick-evidence`.
- `tier`: the target tier, for `move` and `add`. `factory` is allowed for `add` only.
- `reason`: why. It is required for `remove`, and it becomes the left-off reason for a decision.
- `item`: the item's `type`, `title`, `summary`, `details`, `questions`, `links` and `evidence`, for `replace`, `add` and `move`. When given, it replaces all of these fields, so a field left empty is cleared. For a `move`, an `item` with an empty title leaves the text as it was.
- `slug`: for `add`, and for `move` of a factory item into a tier. It becomes the `finding:<slug>` source, or the `factory:<slug>` source for an added factory item.
- `files`: the key evidence picks, for `pick-evidence`, at most five.
- `feature` and `tests`: for `live`.

### Applying the edits

`apply-page-edits` reads `review-attention.json` and `review-page-data.json` and applies the edits in order:

- An edit names an item by `id` and `sources`. It is skipped when the id is unknown or the sources don't match the item at that id.
- `remove` is refused for an item with a `failure:` source or an open dispute. Removing a decision adds `{ source, reason }` to `leftOff`. `remove` on a `live-` id removes that "Not tried live" line.
- `move` to a tier:
  - A factory item moved into a tier must give an `item`. Its `factory:` source is replaced by `finding:<slug>`, and its type is the one the `item` gives, without `Factory`.
  - A `left-` id puts that decision's required item back at the tier, with the edit's `item` when one is given, and removes its `leftOff` entry.
  - Nothing moves a ranked item into factory. Such an edit is skipped.
- `replace` swaps in the given `item`. The sources and journeys stay.
- `add` in a tier creates an item with the source `finding:<slug>`, which must link at least one file. `add` in factory creates an item with the source `factory:<slug>`, type `Factory` and no questions.
- `pick-evidence` replaces `keyEvidence` with the given file ids, keeping only those the media list has.
- `live` replaces a "Not tried live" line by id, or adds one when the id is empty.
- An edit to an item that publish added, such as a failed step missing from the ranking, first copies that item into the ranking at its tier.
- Script-made factory items (`factory:review-media`, `factory:placed`, `factory:page-review`, `factory:archive-links`) cannot be edited.

Then the script:
1. strips commit sources that aren't late commits;
2. takes out the `factory:placed` card an earlier placing wrote, keeping its list of changes;
3. runs `checkRanking`, which here accepts empty key evidence when a `pick-evidence` edit emptied it;
4. runs `placeRanking` when the check fails;
5. binds the dispute questions and settles repeats and questions, as `rankingNode` does, by the same function;
6. writes one `factory:placed` card with the earlier placing's changes, this placing's changes and the skipped edits, when that list is not empty;
7. saves `review-attention.json`;
8. records each concern the review added or promoted in `review/findings.json`, and adds its print to the round's prints file. `prepareRanking` saved that file before the page review ran.

It writes nothing until all of these succeed. On any error it leaves `review-attention.json` as it was and writes the problem to `review/page-review-problems.json`.

### Ranking changes

- **Schema.** In `review-package.yaml`, `keyEvidence` items become `{ file }` only. A new required `leftOff` array of `{ source, reason }` is added. `repair-ranking` shares the schema through its anchor. `Ranking` in `review-inventory.ts` gains `leftOff`.
- **Check.** `checkRanking` counts an open decision as covered when `leftOff` names it with a non-empty reason. A `leftOff` entry for anything other than a decision is a problem.
- **Late commits.** A new function in `review-package.ts` removes every commit-shaped source that isn't in the context's `commits`, and drops an item left with no source. `rankingNode` runs it before the check and before the placing. `apply-page-edits` runs it after the edits.
- **Fix card.** `placeRanking` records each change it makes as it makes it:
  - each item placed in a tier;
  - each item moved, and from where;
  - each item dropped, with the reason;
  - each item that had questions, links or journeys stripped.

  Adding a type tag is not recorded. The `factory:placed` card lists the changes, plus the edits `apply-page-edits` skipped. It is written only when that list is not empty.
- **Left off.** `placeRanking` keeps each `leftOff` entry the check accepts and drops the others, recording each drop.
- **Script-owned factory items.** `factoryProblems` refuses `factory:page-review` and `factory:archive-links` in a ranking, as it refuses `factory:review-media`. `visibleFactory` shows them again in a later round when their details changed, as it does for `factory:review-media`. `publicationRanking` adds them from `review/page-review-problems.json` and from the archive's `link_problem`. `prepare-page-review` clears the problems file when it starts.
- **Prompt.** `rank-review.md` changes as the specs say:
  - judge impact against the base branch;
  - no follow-up issue option for testing that wasn't done;
  - key evidence by file id only;
  - `leftOff` for decisions the definition already settled.

### Findings across rounds

`review/findings.json` holds one row per `finding:` source: the round, the tier and the item. Each round, `inventory` computes the row's `basis` as a digest of the content of the files and line ranges it links to at the current head, so a change to those lines shows as a change. A link to a file or range that no longer exists counts as a change.
- `inventory` in `review-inventory.ts` adds each row as a required item at its tier, so the existing answer, change and dismissal logic applies.
- `dismissedSource` treats `fixed` on a `finding:` source as it does for log entries.
- The file is read with an empty default.

### Page rendering

In `review-page-data.ts`, a key evidence entry is the tester's own entry, looked up by its file. The pick adds nothing to it. Each command gets an `output` href: `urlPath(command.file)`, relative to the page. That resolves both under Archon's `/api/artifacts/<run>/` and in a copied artifacts folder.

In `review-page.js`:
- `link()` adds `target="_blank"` and `rel="noopener"` to every href that doesn't start with `#`.
- The round gallery shows a picked entry as a one-line link to its key evidence card. Each entry gets a stable element id from its file.
- A concern's "More" shows a link to its entry instead of the entry itself. A click handler scrolls to the entry and opens its `<details>`.
- The viewer keeps stepping through `data.screenshots`, which already holds every screenshot.
- The three places that add 1 to an acceptance round show the stored number instead.

### The `review_page` setting

- `<pack>/.pack/pack.yaml` declares `review_page` with the default `"true"`.
- `packInputProblems` in `<pack>/.shared/lib/params.ts` requires `true` or `false`.
- `implement-change.yaml` and `implement-maintenance.yaml` pass `$INPUTS.review_page` to `codagent-setup`, whose `validate-inputs` checks it, and to `codagent-review-rounds`, as they pass `review_wait`. The maintenance setup forwards it the same way.
- In `review-rounds.yaml`:
  - `review-package` adds `$INPUTS.review_page == 'true'` to its `when`;
  - `publish-review-package` receives `review_page`;
  - `wait-for-review` adds `$INPUTS.review_page == 'true'`.
- With the page off, the publish operation:
  - checks the head as today;
  - writes the description with `description()` and no page entries. `description()` takes the state line as an argument, since today it drops the state line when there are no pages;
  - uses a state line that names each failed step from `step-results.json`, with no red count;
  - returns `{ succeeded, page: '', message }`.
- `end-run` needs no change. With no `review/outcome.json`, it already succeeds only when no step failed.
- `check-forge.ts` is unchanged. With the wait on, it still asks for the merge and issue operations.

### Pushes

In `<pack>/.shared/lib/pull-request.ts`:
- **Target.** `branchTarget` always pushes `HEAD:refs/heads/<branch>` with `--set-upstream`, to the branch's configured remote or `origin`. `fetchAndMerge` fetches that same branch. A missing remote branch is accepted, since a first push has none.
- **Base guard.** A new guard runs before the fetch. The base is the `base` in `pull-request.json` when that file exists. Otherwise it is the remote's default branch, from the existing `defaultBranch`, run through `gitNetwork` for the retries. When the current branch is the base, or the base cannot be found after the retries, the push is refused without pushing, as a failure that needs a person, so no agent tries to fix it.
- **Draft pull request.** `draft-pr.yaml` gets three nodes between `open-draft-pr` and `publish-draft-pr`:
  - `push-draft-branch`, a script that calls the push helper through `checkPush`. It runs only when `$open-draft-pr.output.blocked == 'false'`. A failure that needs a person exits with the log-in-again message, and no agent runs;
  - `repair-draft-push`, which resumes `open-draft-pr` with `repair-push` and `output_format: repair`, to match the session it resumes. It runs only when `$push-draft-branch.output.ok == 'false'`;
  - `recheck-draft-push`, a strict check.

  `publish-draft-pr` depends on `open-draft-pr` and the push nodes, with `trigger_rule: none_failed_min_one_success`, so a blocked `open-draft-pr` still fails there with its reason. `open-draft-pr.md` drops its push instructions. Its `blocked` report stays for decisions only a person can make.

### Acceptance rounds from 1

- `startRound` in `<pack>/.shared/lib/acceptance.ts` starts at 1. A round is last when its number is at least `acceptance_rounds`.
- `prepare-retest.ts` continues from the stored number, or starts at 1 when there is none.
- `recordAcceptanceFailure` stops adding 1.
- `acceptanceChanges` in `<pack>/.shared/lib/review-revisions.ts` treats round 1 or less as the first round, which explores the whole change.
- `acceptance-test.md` and `acceptance-fix.md` say the rounds are numbered from 1.
- The folder names, journey files and `ci/round-<n>.md` follow the number.

### Archive link rewrite

`archiveChange` in `<pack>/.shared/lib/archive.ts` calls a new `rewriteLinks` after `transition` and before it writes `archive/state.json`, only in the attempt whose `transition` moved the folder. `transition` returns whether it moved it. A resume, or a feedback round that retries a failed archive, finds the folder already moved and does not rewrite again. For each `.md` file under the archive folder:
- It skips fenced code blocks and inline code spans.
- It handles inline links and reference definitions whose target has no scheme and doesn't start with `/` or `#`.
- It resolves the target from the file's old location under `openspec/changes/<name>/`. If the result is outside that folder, it rewrites the link relative to the new location and keeps the anchor.

The changed files are already among the archive's own paths, so `commitArchive` and `verifyArchive` need no change. When rewriting fails, `rewriteLinks` restores any file it changed and records `link_problem` in `state.json`. `readAttempt` carries `link_problem` forward when a feedback round retries the archive. The review package turns it into the `factory:archive-links` item.

### Failure behavior

| Step | Fails how | Result |
| --- | --- | --- |
| `prepare-page-review` | An error in the review's own work, such as listing the changed files | No page review. The page is published as placed, with `factory:page-review` saying it was not reviewed. |
| The page data builder | Any error | Publish fails, as a publish error does today, since publish runs the same builder. |
| `review-page` | Transient error, or output that doesn't fit its schema | One more attempt. Then the run fails, naming the page review, and a resume reruns it. |
| `apply-page-edits` | Any error | `review-attention.json` stays as placed, with `factory:page-review` saying the edits were not applied. |
| An edit | Unknown id, sources don't match, refused action | Skipped and listed on the fix card. |
| `rewriteLinks` | Any error | Links are left as they were, the archive goes on, and `factory:archive-links` is shown. |
| Base guard | Current branch is the base, or the base cannot be found after retries | The push is refused without pushing, as a failure that needs a person: the run fails, and the person fixes it and resumes. |
| `push-draft-branch` | Credentials or network | The run fails with the log-in-again message, and no agent runs. |
| `push-draft-branch` | Hook or other failure | One repair in the `open-draft-pr` session, then a strict recheck. |
| Publish with the page off | Description update fails | As today: round 1 fails the run. |

### Verification

Bun tests go in `factory-workflows/archon/tests/*.test.ts`, run by `bun test tests/`. When a file has no room under the lint's 500-line limit, the new cases go in a new `tests/<name>.test.ts`, as `factory-workflows/archon/AGENTS.md` says. They cover:
- each edit action, each refusal, skipped edits, and an edit to a failed step that publish added;
- an added factory item, a factory item moved into a tier, a left-off decision put back, and a `replace` that clears a field;
- the late-commit strip, `leftOff` in the check and the placing, and the fix card, including the case where only a tag was added and the case where an earlier placing wrote one;
- findings carried into the next round's required items, settled by an answer through a real publish, required again when their lines change, and dismissed when fixed;
- the script-owned factory codes refused in a ranking and shown again when their details change;
- the push target, the base guard with and without `pull-request.json`, and a refused push;
- round numbering, the last round, the retest's next round, and round 1's scope in `acceptanceChanges`;
- `rewriteLinks`: outside links at the new depth, links left alone, code blocks, nested spec folders, anchors, a second run, a feedback round retrying the archive, and a failure restoring files;
- the description and state line with the page off;
- the builder's ids, and that the data for the review and for the page come from the same builder.

Page behavior goes in the existing page tests: new tabs, `#` links staying in the same tab, each entry shown once, a link opening a collapsed entry, and the Full output href.

Archon fixtures (`*.stubs.yaml`) cover the page-off path, a failed `prepare-page-review`, a failing page review, a blocked `open-draft-pr`, and the draft push repair. No test checks the text of a prompt or a command file.

## Decisions

- **The page review returns edits as its node output, and a script applies them.** The alternative was to hand findings back to the ranker's session, as an earlier fresh-reader check did. That made pages worse, and it was removed. With edits, the fix comes from the model that found the problem, and the script limits what an edit can do.
- **One builder for the review and for publish.** The alternative was to review the ranker's raw output. Several problems appear only after the scripts combine the ranking with evidence files and failed steps.
- **Ids are positions in the data file, checked against sources.** Positions are short and easy for an agent to copy. The sources check catches an edit aimed at the wrong item. Sorted sources alone, as the existing item identity, would be long and error-prone to copy.
- **An agent crash fails the run; a script failure falls back.** Archon cannot let a failed node pass without failing the run, even after a merge. Every other agent in a review round already fails the run this way. Scripts can report instead of crash, so their failures fall back to the placed page.
- **No agent repair for script bugs.** A repair agent can fix what an agent did, such as a hook failure, a commit or a delta. It cannot fix the pack's own code.
- **Findings are carried in a run file.** The alternative was to write them into the dispute log. That log is committed and the page review must not edit the checkout.
- **The draft push is a script node before publish.** The alternative was to push inside `publish-draft-pr`. That node is strict, so it could not give the one repair.
- **The base guard refuses when the base is unknown.** Pushing without knowing the base is how the trial branch reached `main`.
- **A ranked item cannot be moved into factory.** The page review adds a factory item instead. Moving one would have to meet the factory check's rules on which sources a factory item may carry, which is the riskiest edit for the least gain.
- **The page review reads Archon's run log, not the providers' session files.** The run log already records each agent's messages and tool calls. Finding session files would need paths specific to each provider, which the pack does not use.

## Risks / Trade-offs

- [The page review's edits make a page worse] → The script refuses removing failures and disputes, the check and placing run after it, and the fix card lists what was skipped.
- [The review copies run log content into a factory item, which can become a public issue] → The brief repeats the rule against private details, as the ranking prompt does.
- [A strong-model session on every page adds about 5 to 8 minutes and its cost] → It runs once per page, never on evals that stop after acceptance, and not at all when `review_page` is off.
- [`rewriteLinks` misreads unusual Markdown] → It changes only relative links that leave the folder, skips code, and restores the files if it fails.
- [A run resumed during acceptance, across the upgrade, mixes round-0 and round-1 files] → The page shows each round as stored, and nothing reads the numbers as a sequence.
- [The base guard adds a network call when `pull-request.json` doesn't exist yet] → That is only the first push. It uses the same retries as the push itself.

## Migration Plan

- Runs started before this change keep their round-0 files. Their pages show "Round 0".
- The local Archon config needs `@lead` bound to the strongest model. Until then the page review falls back to the large tier. `implement-on-archon` checks the binding, as it does for the other roles.
- Agent Evals: the harness credits each attempt to a role by its binding, among the aliases the pack names. Once `@lead` is named and bound like `@reviewer`, reviewer attempts become unattributed. The fix is made separately in the agent-evals repository: when two aliases share a binding, credit the attempt to the alias its node names. It is not part of this change's implementation. Evals stop after acceptance, so the page review never runs there. The harness's evidence scan already accepts runs whose first round is 1.
- Rollback: revert the pull request. Pages already written stay as they are.

## Open Questions

None.
