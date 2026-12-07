## Context

Pack paths below are relative to `factory-workflows/archon/.archon/workflows/codagent/`. The pack is split into composed blocks (`setup`, `acceptance`, `feedback`, `finalize` and others), with shared code in `.shared/`.

- `.shared/lib/ci-comments.ts` reads review threads and top-level comments with one `gh api graphql` query. It pages each thread's comments, errors past 100 threads or comments, and tells a bot from a person by GraphQL's `__typename`. `ci.ts` calls it from `waitForCi`, under the comment "Stays on gh".
- `.shared/lib/forge.ts` is the pack's one path to `archon forge <op>`. `OPS` lists every operation the pack calls, and `checkForgeAccess` (run by `setup/scripts/check-forge.ts`) runs `archon forge check` for them without contacting the forge. A failed call is a `Reply` of `{ ok: false, problem }`, and the error kind survives only inside the problem text.
- In `finalize/finalize.yaml`, the `ci-cycles` loop runs:
  1. `wait-finalize-ci`, which writes `ci/latest.json`;
  2. the CI wait repair nodes;
  3. `ci-cycle-status`;
  4. `fix-pr`, the implementor, returning `implementor-result`;
  5. `ci-fix-review`;
  6. `push-ci-fix`, `repair-push-ci-fix` and `recheck-push-ci-fix`;
  7. `end-ci-cycle`.
- `finalize/commands/fix-pr.md` has the implementor resolve fixed threads with `gh api graphql` (step 4) and reply to unfixed ones with `gh api .../replies` (step 5).
- `.shared/commands/acceptance-handoff.md` tells the tester to re-read comments with `gh pr view --comments`. It runs from `acceptance/acceptance.yaml` (node `acceptance-handoff`, after `wait-ci`) and `feedback/feedback.yaml` (node `handoff-retest`, after `wait-retest-ci`). Both CI waits run `.shared/scripts/wait-ci.ts`.
- The `implement-change` skill in `human-workflows/archon/plugin/skills/implement-change/` launches with `archon workflow run ... --detach --json`, on no item. It finds a change's runs by scanning recent runs. Its `wait-run.sh` waits in the background and stops at any pause, so after it gives the review page, nothing follows the run.

Archon facts this design relies on, checked against the fork:

- **Forge operations.**
  - `pr.threads {ref}` returns `{ref, threads}`. Each thread has `id`, `resolved`, `outdated`, `path`, `line` (null when the thread has none) and `comments`. Each comment has `id`, `author`, `createdAt`, `body` and `url`. Every page is read.
  - `workitem.comments {subject: {kind: "pr", ref}}` returns comments with `id`, `author`, `body` and `url`.
  - `pr.thread.reply {ref, thread, body}` and `pr.thread.resolve {ref, thread}` refuse a thread that is not on the pull request.
  - `actor.self {repo: {host, path}}` returns `{repo, actor}`, where `actor` is `{host, id, login, type}`. It refuses a GitHub App token with the error kind `authorization`.
- **Actors.** An actor's `type` is `user`, `bot`, `organization` or null. Plugins before 0.15 leave the field out. GraphQL bot logins have no `[bot]` suffix and REST logins do, but `id` matches across both.
- **`archon workflow runs --item <key> --json`.**
  - It returns `{ item, runs, answers, degraded, ... }`. Each run has `id`, `workflow`, `status` and `heldBehind`.
  - `answers` mixes kinds (`attention`, `gate`, `ruling`, `ask`, `asks_settled`). An `attention` answer has `runId`, `occurrence`, `at` and `answer`, an object whose `text` holds what was sent.
  - `runs --item-of <run-id> --json` gives the same read for the item a run belongs to, from any directory. A run on no item exits 1 with `error: "not_found"`.
  - A key nothing has named exits 1 with `{ ok: false, error: "not_found" }`.
  - A directory in no registered project exits 1 with only an error message and no code.
  - Items need the database store.
- **`archon project add --cwd <dir> --json`** does the same registration a first `workflow run` does, and does nothing on a registered project.
- **Launching on an item.**
  - `workflow run --item <key> --no-wait` refuses a start while another run of the same workflow holds the item, instead of queuing it.
  - With `--detach`, the acknowledgement is printed before that check, and the child process then cancels the run. The cancelled start keeps `heldBehind` naming the holder.
  - A fresh run on an item reuses the last run's `--config` file unless it is given one, and an empty file returns it to the install's config.
- **Answered pauses.**
  - The review page is an attention wait (`wait-for-review` in `review-rounds/review-rounds.yaml`). Archon keeps its state in `workflow get --json` under `metadata.wait`, with `pauseId`, `answeredAt` and `answer`, and removes `metadata.approval`.
  - A pause's occurrence, which answers record, is its `pauseId`. A pause with no `pauseId` is `legacy:<step>`.
  - Once answered, the run stays `paused` until `archon serve`, `archon workflow wake` or `workflow resume` continues it.
  - `archon workflow wait` does not return for an answered pause awaiting continuation. It blocks until the run moves or its `--timeout` ends.
- **The review page's answer.** The page sends the answer as JSON text with `action` set to `feedback` or `merge`. The CLI can send the text `merge` or a plain note. The pack reads `merge` trimmed and in any case (`.shared/lib/review-round.ts`).

## Goals / Non-Goals

**Goals:**
- Read pull request comments, and reply to and resolve threads, only through the forge.
- Have a script, not the agent, post the fixer's thread decisions.
- Start every skill launch on the change's item, refusing while a run on the change is open.
- Have the skill follow a run through every review round until it ends.

**Non-Goals:**
- Changing what counts as actionable feedback.
- Changing launches that don't use the skill, such as evaluations.
- Changing the run's end states.
- Bumping plugin versions (the repository is pre-release).
- The out-of-scope items in the proposal.

## Approach

### 1. Comments through the forge (`.shared/lib/ci-comments.ts`, `ci.ts`, `ci-report.ts`)

- `fetchComments(forge, ref)` replaces the GraphQL query and its pager.
  - It calls `pr.threads` and `workitem.comments` for the pull request's `ref`, which `waitForCi` already has as `target.ref`.
  - It returns a problem string when either read fails, so `waitForCi` reports `error` as it does today.
- `classifyComments` keeps its rules and takes forge records:
  - a bot is an author whose `type` is `bot`; a missing or null `type` counts as a person;
  - "same author" compares forge `id`s, never logins;
  - a run reply is still a comment that ends with `<!-- codagent-reply -->`.
- The unused PR-author parameter goes. The 100-item error goes.
- `Thread` gains `id` and `outdated`.
- `ci-report.ts` prints each thread's id. An outdated thread prints its file, marked outdated, with no line.
- The "Stays on gh" comment and the GraphQL types go.

### 2. Forge check (`.shared/lib/forge.ts`)

- `OPS` gains `threads: 'pr.threads'`, `comments: 'workitem.comments'`, `reply: 'pr.thread.reply'`, `resolveThread: 'pr.thread.resolve'` and `self: 'actor.self'`. These are part of `FORGE_OPERATIONS`, so `forge check` requires them on every run.
- The failure branch of `Reply` gains `kind?: string`, set from the envelope's `error.kind`.
- After `check` passes, `checkForgeAccess` resolves the repository with `resolveRepo` and calls `actor.self`:
  - a refusal of kind `authorization` passes, because a GitHub App token can't read itself;
  - any other failure fails the check with its problem;
  - a value whose `actor` has no `type` field fails, saying the forge plugin is too old to report an author's type and naming `archon plugin update`;
  - an `actor.type` of null passes.
- The comment that says the check contacts no forge is corrected.

### 3. Fixer decisions and the posting step

- **What `fix-pr` returns.** It keeps returning `implementor-result`, the schema shared by the implementor session. Each `actions` entry for a review thread uses:
  - `id`: the thread id from the CI report;
  - `action`: `fixed` or `declined`;
  - `note`: the reply.
  A `replied` entry is treated as `declined`.
- **`fix-pr.md`.**
  - Steps 4 and 5 (`gh` resolve and reply) go. In their place, it says to record a decision per unresolved thread, by thread id, with the reply text for a declined thread.
  - It doesn't reply to or resolve anything itself.
  - Disputes are still recorded in `dispute-log.md`.
- **The new node.** `post-thread-decisions` goes in `finalize/finalize.yaml`'s `ci-cycles` loop:
  - It is a `finish` script node that depends on `fix-pr`, `push-ci-fix` and `recheck-push-ci-fix`, with `trigger_rule: none_failed_min_one_success`.
  - It runs when `($push-ci-fix.output.ok == 'true' || $recheck-push-ci-fix.output.ok == 'true') && $fix-pr.output.blocked == 'false'`. The first part is the pattern `mark-ready` already uses. The second is the condition `ci-fix-review` uses. A blocked fixer's commits are pushed unreviewed and finalize fails terminally, so none of its decisions are posted.
  - It gets `result: $fix-pr.output`, as `record-review-fixes` gets a fixer's output, plus `op: post-thread-decisions` and the cycle.
  - `end-ci-cycle` adds it to `depends_on`.
- **The new op.** It is dispatched in `.shared/lib/finish-run.ts`, with the logic in `.shared/lib/finalize.ts`:
  1. It checks that the pull request's head (`pr.view` `head_revision`) is local `HEAD`, retrying 10 times 3 seconds apart with an injected sleep, as `checkDraftPr` does, because the forge can lag a push.
     - If the head still differs, it posts nothing and says why. The threads count as feedback again in the next wait.
     - If `pr.view` fails or finds no open pull request, the step fails.
  2. It reads the cycle's threads from `ci/latest.json` (unresolved and deferred) and keeps only the actions whose `id` names one of them. Other ids are skipped and named in the output.
  3. A `fixed` thread gets `pr.thread.resolve`, with no reply.
  4. A `declined` thread gets `pr.thread.reply` with the note. The note gains a final line `<!-- codagent-reply -->` unless it already ends with it. The thread stays unresolved, so the next wait finds it deferred.
  5. A `declined` thread whose note is empty or only whitespace gets nothing and is named in the output as declined with no reply. It stays plain unresolved feedback, so the next cycle counts it again.
  6. Top-level comments get nothing.
  7. After it resolves or replies to anything, it sets `stale: true` in `ci/latest.json`. `finalCi` doesn't reuse a stale report, so the final check reads the pull request again even when the head didn't change.
  8. Any `ok: false` from `pr.thread.resolve` or `pr.thread.reply`, whatever its kind (a refusal, an unverified outcome, an unpersisted audit, an unreadable reply), fails the step, naming the thread and the forge's problem.
  9. A failure is recorded with `recordFinalizeCheck` under `post-thread-decisions-<cycle>`. A later cycle can't overwrite it, and `record-finalize` fails finalize. The node's own output reports the same failure.
- **The node's output** is `{ ok: boolean, problems: string, skipped: string }`. `skipped` has one line per item not posted (an unknown id, a declined thread with no reply, a head that didn't land), and is empty when there are none.
- **When the op throws**, `finishRun`'s fallback records the failure under `post-thread-decisions-<cycle>` and prints `{ ok: false, problems, skipped: "" }`, through `failureOutput`.

### 4. Handoff re-read (`wait-ci.ts`, `acceptance-handoff.md`)

- `wait-ci.ts` adds an output, `comments_command`: a read-only command that prints the pull request's conversation comments.
  - `wait-ci.ts` writes the request, `{subject: {kind: "pr", ref}}`, to `ci/comments-request.json` in the run folder. The command is `<cli> forge workitem.comments --data-file <that file>`, built from `ARCHON_CLI_COMMAND` and shell-quoted, so it keeps the rule that forge calls take a data file.
  - It is empty when there is no pull request.
- Both `wait-ci` in `acceptance/acceptance.yaml` and `wait-retest-ci` in `feedback/feedback.yaml` add the field to their `output_format` as optional, so the fixtures that stub them stay valid.
- `acceptance-handoff` and `handoff-retest` pass `comments_command: { from: <wait>.output.comments_command, if_skipped: "" }`.
- `acceptance-handoff.md` runs that command in place of `gh pr view --comments`.
- The command is a separate input, never part of the CI report, because the report is untrusted text from the forge.

### 5. Launch on the change's item (skill `SKILL.md`)

**Preflight** gets a new step after the change is found:

1. Run `archon project add --cwd <main> --json`. A failure stops the launch with its error.
2. Run `archon workflow runs --item <change> --cwd <main> --json`.
   - `error: "not_found"` means no runs.
   - Any other failure stops the launch. So does a `degraded` entry with `reason: "run_unreadable"`. The skill reports Archon's error and says items need Archon's database store and a registered project.
   - A run that is `pending`, `running` or `paused`, under any workflow name, refuses the launch. The skill names the run and its state, and doesn't end, answer or resume it.

**Launch** adds three flags:
- `--item <change>`;
- `--no-wait`;
- `--config <this skill's folder>/empty-config.yaml`, a new empty file that makes the run read the install's config.

**A run that comes back cancelled at once** is read again on the item. When its `heldBehind` names another run, the skill reports the change as held by that run, not as a failed run, and doesn't wait on it.

### 6. Page lookup (skill `SKILL.md`)

- Given a change name, the skill reads the change's item. It gives the latest page of the newest run there that has `review-page.html`.
- It falls back to the existing scan when it is given a pull request, or when no run on the item has a page.
- A failed item read, other than `not_found`, is reported, and the skill doesn't scan in its place.

### 7. Following the run through review (`wait-run.sh`, `SKILL.md`)

**`wait-run.sh` gets an answer mode**, `--answer --pause <pauseId>`. The skill takes the pause id from the stopped wait's output (`metadata.wait.pauseId` in the run record, which the summary prints), so a pause that is answered and replaced before the answer mode starts is still caught.

1. Every 60 seconds it reads the run with `archon workflow get --json`.
2. It counts the watched pause as answered when any of these hold:
   - `metadata.wait.pauseId` is the watched pause and `metadata.wait.answeredAt` is set;
   - the run is paused at a different `pauseId`;
   - the run is running, pending or completed.
3. It reads the answer with `archon workflow runs --item-of <run> --json`, taking the `attention` answer with this `runId` and `occurrence` equal to the watched pause. The kind comes from `answer.text`:
   - `merge` when the text is JSON with `action: "merge"`, or is `merge` trimmed, in any case;
   - `feedback` when it is JSON with `action: "feedback"`;
   - `note` for any other text;
   - `unknown` when the run is on no item or the read finds no answer for the pause.
4. It prints `ANSWERED <kind>` with the usual summary and exits 0.
5. If the run fails or is cancelled with no answer recorded for the watched pause, it prints `STOPPED <status>` and exits 0, and reports no answer.
6. A read that fails three times in a row exits 1, and `--max-hours` exits 2, as in the ordinary mode. A restart after exit 2 passes the same `--pause`.

**The ordinary mode learns about an answered pause.** Each pass now reads the run with `workflow get` before calling `workflow wait`.
- On a `paused` run whose `metadata.wait.answeredAt` is set, it doesn't call `workflow wait`, which would block. It reads the run again every 60 seconds.
- Once 10 minutes have passed since `answeredAt`, it stops with `STOPPED not-continued`. With `--quiet-continuation` it never stops for this.
- Otherwise it calls `workflow wait` as today.

**The skill's loop:**
1. The ordinary wait stops at an attention message starting `Review round <n>:`. The skill gives the page address and starts the answer mode in the background, with that pause's id.
2. On `ANSWERED`, the skill tells the person what it got:
   - for `feedback` or `note`: "watching round n+1";
   - for `merge`: that it is watching the merge;
   - for `unknown`: just that it got the answer.
   Then it starts the ordinary wait.
3. On `not-continued`, it tells the person once that `archon serve` or `archon workflow wake` must continue the run. It restarts the ordinary wait with `--quiet-continuation`.
4. When the ordinary wait ends, the skill reports by what happened:
   - completed after a merge: the merged pull request;
   - completed after the pull request was closed: that it was closed;
   - failed, cancelled, lost or stalled: section 5 of the skill, as today.
5. If the answer mode stops with `STOPPED <status>`, the skill reports the run's end as in step 4.
6. On exit 2 in either mode, the skill starts the same wait again, with the same arguments, without telling the person.
7. **Picking the watch up again.** Asked to watch a change in a later session, the skill looks first for an open (`pending`, `running` or `paused`) run on the change's item, whether or not it has a page yet. With none there, it finds the run as the page lookup does.
   - Paused at an unanswered review page: it gives the page and starts the answer mode with that pause's id.
   - Running, pending, or answered and not continued: it starts the ordinary wait.
   - Ended: it reports how the run ended.

The waits use no model time. Each exit wakes the agent in Claude Code. A CLI without background commands runs them in the foreground, as the skill already says.

### 8. Docs

- `factory-workflows/archon/AGENTS.md`, the forge section and the PR-state rule:
  - the new operations and `actor.self`;
  - the check now calls the forge once;
  - the posting step;
  - no `gh` in the pack.
- `docs/glossary.md`: the Forge entry no longer says comments stay on `gh`.
- `docs/setup.md`:
  - the pack's row drops `gh`, which stays only for define's finish;
  - the forge plugin must report author types (forge GitHub plugin 0.15 or later);
  - the skill needs Archon's database store.
- `human-workflows/archon/README.md` drops `gh` from what the pack needs.
- `human-workflows/archon/AGENTS.md` layout lists `empty-config.yaml`.

## Decisions

- **The decisions file is the existing `implementor-result`.** It already has `{id, action, note}`. Sharing it keeps the implementor session's one schema and its prompt cache, and the posting step reads it the way `record-review-fixes` does.
- **A script posts, after the push.** Scripts own the pull request's state, as in Archon's own delivery workflow. Posting after the push means a reply never describes a fix that isn't on the pull request. The head check covers a push that didn't land.
- **Authors are compared by forge `id`.** Logins differ between GraphQL and REST for bots.
- **A missing `type` counts as a person.** Missing metadata must not hide feedback. The forge check refuses only a plugin that omits the field entirely.
- **The handoff gets a script-built command.** The tester has no `ARCHON_CLI_COMMAND`, and the command must not come from the untrusted report. An optional output keeps the 66 fixtures that stub a CI wait unchanged.
- **`project add` before the item read.** Archon gives no code for an unregistered repository on `runs --item`. Registering first, which the launch would do anyway, leaves `not_found` as the only "no runs" error.
- **The skill checks the item itself, with `--no-wait` as a backstop.** Archon holds an item against the same workflow name only, and a detached launch is acknowledged before Archon's hold check runs.
- **A blocked fixer's decisions are not posted.** Its commits skip review, and finalize fails terminally, so resolving threads for them would hide unreviewed fixes on GitHub.
- **A declined thread with no reply is skipped.** A marker-only reply would mark the thread answered with nothing said. Skipping it leaves the thread as feedback for the next cycle.
- **The posting step marks the CI report stale.** Replies and resolves change the feedback without changing the head, and `finalCi` would otherwise reuse the pre-post report.
- **The answer mode watches one pause by its id.** A refused merge re-pauses within seconds, and a cancelled run is not an answer. Matching the answer by occurrence keeps an earlier round's answer from being reported again.
- **The watch extends `wait-run.sh`.** One script for both waits, ending at each event, works on both CLIs and wakes the agent only when something happened.

## Risks / Trade-offs

- **Two replies.** Resuming a posting node that stopped halfway can post a declined thread's reply twice. A double reply is visible but harmless, and the thread is deferred either way.
- **The install hold.** `--no-wait` also refuses a launch while the install hold is set. No run limit or `resource:` is configured, so nothing else refuses.
- **Runs on no item.** Runs started before this change, or by evaluations, are found only through the scan, and the watch can't read their answer's kind.
- **The watch needs the session.** It lasts only while the session is open. A later session can pick it up again.
- **No tests for the watch.** `wait-run.sh` has no test suite, and the repository adds none, so the watch is checked in the acceptance pass.
- **Plugin requirement.** Users need a forge plugin that reports `type` and serves the four thread and comment operations. The forge check refuses the run before any agent spends otherwise.
- **Attention list.** A failed or stopped run now lists its change as stopped in `archon workflow attention` until another run starts on it or a merge is recorded. A merge through `pr.merge` records the base branch as the item's landing branch.

## Migration Plan

Nothing to migrate. Runs in flight keep the pack they started with. After the change merges, the first skill launch registers the repository if needed and starts on the change's item. Runs that are already open are on no item, so the skill's check doesn't see them; find them with the scan.

## Verification

Tests go in the existing suites under `factory-workflows/archon/tests/`, with the fake `archon` printing forge envelopes. No test reads prompt or skill text.

- **`ci-comments.test.ts`**:
  - bot by `type`;
  - null and missing `type` as a person;
  - same-author by `id` with different logins;
  - outdated threads;
  - run replies deferring a thread.
- **`ci.test.ts`**: `waitForCi` with both forge reads faked, a failed read giving `error`, and the `comments_command` with its request file.
- **`pull-request.test.ts`** (the forge check):
  - the new operations requested;
  - `actor.self` answered with the real `{repo, actor}` value;
  - an `authorization` refusal passing;
  - an `actor` with no `type` failing with the update;
  - a null `actor.type` passing.
- **`finalize.test.ts`** (the posting op):
  - resolve for `fixed`, and a reply for `declined` and `replied`;
  - the marker added once;
  - unknown ids and a declined thread with no reply skipped and named;
  - a head that lags and then lands, and one that never lands;
  - a failed `pr.view` failing the step;
  - the saved report marked stale, and `finalCi` reading again on an unchanged head;
  - a refusal recorded under the cycle's key, failing `recordFinalize`.
- **Dry-run fixtures**: `ci-fix` gets a `post-thread-decisions` stub and reaches it. `ci-fixer-blocked` and `ci-push-repair-blocked` don't reach it.
- When an existing test file has no room under the lint's 500-line limit (`pull-request.test.ts` and `finalize.test.ts` are close), new cases go in a new `tests/<name>.test.ts` file, as `factory-workflows/archon/AGENTS.md` allows.
