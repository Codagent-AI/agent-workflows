## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

This change touches the Archon pack in `factory-workflows/archon/` and the `implement-change` skill of the `codagent-archon` plugin in `human-workflows/archon/`. Pack paths below are relative to `factory-workflows/archon/.archon/workflows/codagent/`. Node and function names are the ones `design.md` gives.

The pack has two automated layers, both run in CI's archon job. New tests go in the existing files named below; no suite or CI job is added. When a file has no room under the lint's 500-line limit (`pull-request.test.ts` and `finalize.test.ts` are close), its new cases go in a new `tests/<name>.test.ts` file, which `bun test tests/` runs with the rest, as `factory-workflows/archon/AGENTS.md` allows.

- **bun tests** in `factory-workflows/archon/tests/*.test.ts`, run by `bun test tests/`. They build real temporary git repositories with `tests/helpers.ts`, with a fake `archon` that prints forge envelopes, and fake `gh` and `openspec` commands.
- **Archon dry-run fixtures** in `implement-change/fixtures/`, run by `bun run test:fixtures`. Agent nodes are stubbed, and a dry run reaches only a loop's first pass.

Each risk goes to the cheapest layer that catches it:

- The comment read, the forge check and the posting step are code that calls the forge. bun tests run them against real repositories, with the fake `archon`.
- When the new posting node runs is routing, so fixtures check it.
- These are covered by the acceptance pass, because no test suite can reach them:
  - real GitHub threads and replies through the real `archon forge`;
  - real Archon item behavior;
  - the skill's launch check and its review watch. The skill and `wait-run.sh` have no test suite, and the repository adds none.

The prompt changes (`fix-pr.md`, `acceptance-handoff.md`, `repair-ci-wait.md`, the skill's `SKILL.md`) are static content and get no tests.

## Integration Tests

### INTEG-1: The CI wait reads comments through the forge and reports them
- **Covers:** draft-pull-request:
  - "Comments are read through the forge";
  - "Unresolved threads and human comments are actionable feedback";
  - "The CI report gives the tester evidence to judge";
  - "Forge calls go through the Archon forge CLI".
- **Boundary:** `waitForCi` in `.shared/lib/ci.ts` with `fetchComments` and `classifyComments` from `.shared/lib/ci-comments.ts`, `renderReport` from `ci-report.ts`, and the forge through `createForge` and the fake `archon`. Also the `comments_command` that `.shared/scripts/wait-ci.ts` builds.
- **Setup:** a temporary repository on a branch with an open pull request in the fake forge, with settled checks. The fake forge answers `pr.threads` and `workitem.comments` with:
  - an unresolved thread from a `user`;
  - an unresolved thread from a `bot`;
  - a thread whose author has `type: null`;
  - a thread whose author has no `type` field;
  - an outdated thread with `line: null`;
  - a resolved thread;
  - a thread whose last comment ends with `<!-- codagent-reply -->`;
  - a thread where the finding bot's trailing ack has a different login from its first comment but the same `id`;
  - top-level comments from a `user` and a `bot`.

  Separate cases have each read fail.
- **Action:** call `waitForCi` and render its report. Run `wait-ci.ts`'s command builder, then run the built `comments_command` through a shell against the fake `archon`.
- **Assertions:**
  - Feedback:
    - The user thread and the threads whose author has a null or missing type are unresolved, actionable feedback.
    - The bot thread is unresolved unless its rules defer it. The marked thread is deferred. The resolved thread is absent.
    - The bot's trailing ack is dropped by `id`, whatever its login.
    - The user's top-level comment is actionable and the bot's is informational.
  - The report:
    - gives each thread's id;
    - shows the outdated thread with its file, marked outdated, with no line.
  - A failed read gives status `error`, with the forge's problem.
  - The command:
    - calls `forge workitem.comments --data-file` with a request file in the run folder that names the pull request's ref, and prints the comments;
    - is empty when there is no pull request.
  - No `gh` command runs.
- **Execution:** `factory-workflows/archon/tests/ci.test.ts` and `ci-comments.test.ts`, CI archon job.

### INTEG-2: The forge check covers the new operations and the actor's type
- **Covers:** draft-pull-request "Forge access is checked before any agent spends".
- **Boundary:** `checkForgeAccess` in `.shared/lib/forge.ts` with `remoteOf`, `resolveRepo` and the fake `archon`'s `check`, `resolve` and `actor.self`.
- **Setup:** a temporary repository with a GitHub remote. The fake `archon` answers `check`, then `actor.self` with the real value shape, `{repo, actor}`, where `actor` has each of:
  - `type: "user"`;
  - `type: null`;
  - no `type` field;
  - a refusal of kind `authorization`;
  - a refusal of another kind.

  A separate case has `check` report a missing thread operation.
- **Action:** call `checkForgeAccess`.
- **Assertions:**
  - `check` is asked for `pr.threads`, `workitem.comments`, `pr.thread.reply`, `pr.thread.resolve` and `actor.self`, with or without the review wait.
  - These pass: a user, a null type, and the `authorization` refusal.
  - These fail with the forge's problem: a missing operation and another refusal.
  - No `type` field fails with a message naming `archon plugin update`.
- **Execution:** `factory-workflows/archon/tests/pull-request.test.ts`, CI archon job.

### INTEG-3: The posting step answers only the cycle's threads, after the push
- **Covers:** pull-request-finalization:
  - "A script posts the decisions after the push";
  - "Only the cycle's threads are answered";
  - "A failed post fails the step".
  Also draft-pull-request "Forge calls go through the Archon forge CLI".
- **Boundary:** the `post-thread-decisions` op through the `finish` dispatch in `.shared/lib/finish-run.ts`, with `finalize.ts`, `recordFinalize`, real git and the fake forge's `pr.view`, `pr.thread.reply` and `pr.thread.resolve`.
- **Setup:** a run folder with `ci/latest.json` holding two unresolved threads and one deferred thread. The fixer output has:
  - `fixed` for one unresolved thread;
  - `declined` with a note for the other;
  - `replied` with a note that already ends with the marker, for the deferred thread;
  - an id that is in no thread.

  A separate case declines a thread with an empty note. Cases for the forge, with a recording sleep in place of waiting:
  - the head equals local `HEAD`;
  - the head lags, then equals local `HEAD`;
  - the head never equals local `HEAD`;
  - `pr.view` fails;
  - `pr.thread.resolve` is refused;
  - `pr.thread.reply` returns an unverified outcome.
- **Action:** run the op, then `final-ci` with the head unchanged, then `record-finalize`.
- **Assertions:**
  - With the head landed:
    - the fixed thread gets one `pr.thread.resolve` and no reply;
    - the declined thread gets one `pr.thread.reply` whose body ends with exactly one `<!-- codagent-reply -->`, and no resolve;
    - the replied thread's body keeps a single marker;
    - the unknown id gets no call and is named in `skipped`;
    - nothing is posted to a top-level comment.
  - The declined thread with an empty note gets no call and is named in `skipped`.
  - A lagging head is retried with sleeps and then posts. A head that never lands posts nothing, and `skipped` says why.
  - A failed `pr.view` gives `ok: false`.
  - After a post, `ci/latest.json` is marked stale, and `final-ci` waits for CI again instead of reusing it.
  - A refusal or unverified outcome:
    - gives `ok: false` naming the thread and the outcome;
    - is written to `finalize-results.json` under `post-thread-decisions-<cycle>`;
    - makes `record-finalize` fail;
    - survives a later cycle's successful post.
- **Execution:** `factory-workflows/archon/tests/finalize.test.ts`, CI archon job.

### INTEG-4: The posting node runs only after a push that landed
- **Covers:** pull-request-finalization "A script posts the decisions after the push" (Push fails, Fixer blocked).
- **Boundary:** the `ci-cycles` loop in `finalize/finalize.yaml`: `post-thread-decisions` with its `depends_on`, `trigger_rule` and `when:`, and `end-ci-cycle` waiting on it.
- **Setup:** add a `post-thread-decisions` stub to `ci-fix` in `implement-change/fixtures/`. `ci-fixer-blocked` (the fixer blocked, the push succeeding) and `ci-push-repair-blocked` (the push failing, its repair blocked) get none.
- **Action:** `archon workflow test` through `bun run test:fixtures`.
- **Assertions:**
  - `ci-fix` reaches `post-thread-decisions` and then `end-ci-cycle`, and completes.
  - `ci-fixer-blocked` and `ci-push-repair-blocked` don't reach `post-thread-decisions`, and keep their expected outcome and failing node.
  - Every other fixture keeps its outcome.
- **Execution:** `implement-change/fixtures/`, CI archon job.

## End-to-End Tests

None. The full journey needs real agents, a real CI failure or review thread during finalize, and GitHub. The acceptance pass covers each boundary of it directly, more cheaply than a live trial.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - **A scratch Archon home**, started and stopped by the pass. It uses the fork's `archon` and a scratch git repository with a bare remote, and costs nothing.
    - It runs a script-only workflow with one attention wait that takes the review page's answer forms.
    - The pass runs the skill's own launch and watch commands against it:
      - `project add` in an unregistered repository;
      - `runs --item` on an unnamed change (`not_found`);
      - a launch refused while a run on the change is open;
      - a `--no-wait` launch cancelled at once, with `heldBehind` naming the holder;
      - the empty `--config`;
      - `wait-run.sh --answer --pause <id>` reporting a feedback, a note and a merge answered with `workflow answer --json`, read from `metadata.wait` and the item's `answer.text`;
      - an answer followed by a fast re-pause, which the answer mode still reports;
      - a paused run cancelled with no answer, which the answer mode reports as cancelled, not answered;
      - the ordinary wait waiting through an answered pause and stopping with `not-continued` after 10 minutes;
      - `workflow wake` continuing the run, and the wait ending when the run completes;
      - picking the watch up again for a run that has no page yet, with an older run on the item that has one.
  - **The trial repository `pacaplan/archon-live-trial`**, for the real forge.
- **Credentials and secrets:** the `gh` login and provider logins on this machine. Run with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - local scratch repositories, Archon homes and run folders, removed when done;
  - **one throwaway branch and draft pull request on the trial repository**, `align-check-<stamp>`:
    - the pass adds two review threads and a top-level comment with the `gh` login;
    - it runs the real comment read, the forge check and the posting op against it through the real `archon forge`, with no agents;
    - cleanup closes the pull request and deletes the branch.
- **Not authorized:** a live trial with agents (`bun run live-trial`).
- **Off limits:**
  - the shared `archon serve` and its runs;
  - Chrome or servers another session started;
  - main in agent-workflows and in the trial repository, and the fork's `dev`;
  - force pushes;
  - the `gh` login, its token scopes and any credential file.
- **Permitted substitutes:** a stand-in `archon` command on `PATH` for item reads the scratch home can't produce, such as a run on no item or a `degraded` entry with `run_unreadable`.
- **Known risk areas:**
  - Real bot comments can't be made on demand. The bot type is covered by INTEG-1 and the forge's own tests.
  - Logins differ between GraphQL and REST for bots, which is why authors are compared by `id`.
  - A detached launch is acknowledged before Archon's item check, so the skill must read a cancelled-at-start run as held.
  - `--no-wait` also refuses while the install hold is set.
  - Accepted limitations:
    - resuming a half-finished post can reply twice;
    - runs on no item are found only by the scan, and their answer's kind reads as unknown;
    - the watch lasts only while the session is open.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| draft-pull-request: Comments are read through the forge | INTEG-1 | — | — |
| draft-pull-request: Unresolved threads and human comments are actionable feedback | INTEG-1 | — | — |
| draft-pull-request: The CI report gives the tester evidence to judge | INTEG-1 | — | — |
| draft-pull-request: Forge calls go through the Archon forge CLI | INTEG-1, INTEG-3 | — | — |
| draft-pull-request: Forge access is checked before any agent spends | INTEG-2 | — | — |
| pull-request-finalization: A script posts the decisions after the push | INTEG-3, INTEG-4 | — | — |
| pull-request-finalization: Only the cycle's threads are answered | INTEG-3 | — | — |
| pull-request-finalization: A failed post fails the step | INTEG-3 | — | — |
