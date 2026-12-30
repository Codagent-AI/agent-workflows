# Codagent workflows for Archon

The `codagent` workflow pack for the Archon engine. The README is for people who use the pack; this file is for people who change it. It holds the layout, the forge operations, the files a run writes, and how to test. Paths below are relative to this folder.

## Design balance

Every part of a workflow weighs two goals:

- **The agents reach the right outcome.** Real defects get fixed. Wrong findings get declined, and the declines are accepted. Real disagreements and open questions reach the person with both sides. No agent gives in or holds out for the wrong reason. Give each agent the context, evidence and choices it needs to decide well.
- **The machinery stays small.** Each node, script, piece of state, loop, special case and failure path is more to test and another way for a run to go wrong.

Add machinery only where it clearly raises the chance of the right outcome. Prefer a bounded loop, a clear instruction, or a hand-off to the person over state that tracks every case. When a rare case would need new state or a new failure path, accept the limit and record it in the change's design. A run that leaves an open question for the person is better than one that fails or one that hides the question.

## Layout

Paths are relative to this folder, `factory-workflows/archon/`.

```
archon-plugin.json                  manifest at the Codagent plugin root
implement-change/                  codagent-implement-change: the workflow and its fixtures/
implement-maintenance/             codagent-implement-maintenance: maintenance entry and fixtures
setup-maintenance/                 codagent-setup-maintenance: target, forge and work item
triage/                            codagent-triage: verdict and maintenance definition
setup/                             codagent-setup: inputs, forge, and the definition checked and committed
check-definition/                  codagent-check-definition
commit-definition/                 codagent-commit-definition
checklist/                         codagent-checklist: the implementor's checklist
implementation/                    codagent-implementation: implementing until complete
audit/                             codagent-audit: the reviewer's audit and its repairs
review-cycle/                      codagent-review-cycle: one review with its fix rounds
draft-pr/                          codagent-draft-pr: the tail review and the draft pull request
acceptance/                        codagent-acceptance: the acceptance rounds
review-rounds/                     codagent-review-rounds: the review rounds, until the review ends
feedback/                          codagent-feedback: a review round's answer and retest
archive/                           codagent-archive: archiving the change
finalize/                          codagent-finalize: ready for review, and CI
review-package/                    codagent-review-package: ranking and the review reader
.pack/pack.yaml                    the pack settings and their defaults
.shared/commands/, scripts/, schemas/  commands, scripts and output schemas several blocks use
.shared/lib/                       TypeScript modules the scripts share
.shared/implement-change.md        how the implementor works and tests
.shared/verify-behavior.md         how the checklist is written and evidenced
.shared/agent-checks.md             how to check behavior by running an agent
.shared/factory-problems.md        which factory problems reach the review page
tests/                               bun tests for .shared/lib, run-fixtures.ts and live-trial.ts
tests/data/changes/                  sample change definitions the fixtures use
PROVENANCE.md                        where the workflows came from
package.json, biome.json, .jscpd.json, tsconfig.json  lint tools for development; the pack does not use them
```

Every check is a TypeScript script node run by bun. Agents read the four `.shared/*.md` documents through `$PACK_DIR`.

## Rules

- Keep the workflow folders, `.pack/` and `.shared/` beside `archon-plugin.json` at the plugin root. A workflow's or block's commands, scripts and fixtures sit in its own folder. Commands, scripts and output schemas several blocks use go in `.shared/commands/`, `.shared/scripts/` and `.shared/schemas/`. Modules several scripts import go in `.shared/lib/`, and documents several agent nodes read go in `.shared/`, read through `$PACK_DIR`.
- Write checks as TypeScript script nodes run by bun, importing from `.shared/lib/`. Shell scripts are allowed for helpers agents invoke themselves. Keep checks and helpers provider-neutral.
- Every agent node names a role alias with a tier fallback (`['@implementor', large]`), never a provider, model or effort, and sets `context` explicitly.
- A `context: fresh` node's command starts with the autonomy preamble ("You are running autonomously with no human in the loop...").
- Every step on the implementor's session returns the same output fields (`blocked`, `reason`, `actions`), the fields it does not use empty. A step with a different `output_format` than the step before it misses the provider's prompt cache, which a named resume would otherwise keep.
- Agents and scripts share the `$ARTIFACTS_DIR` files "What a run writes" below lists. Rename one only everywhere at once.
- With any change to a check, a repair, or a branch condition, add or change a fixture. With any change to `.shared/lib/`, add or change a bun test. Before committing, run both test layers and the lint as the Tests section below describes. None of them makes model calls. Keep the code within the lint limits by restructuring it; do not raise a limit or add a suppression comment.
- Add tests to the existing fixtures and `tests/*.test.ts`. Do not add a test suite or CI job.
- When a test file has no room for new cases under the lint's 500-line limit, add a new `tests/<name>.test.ts` file for them. `bun test tests/` runs it with the rest, so it is not a new suite. Never remove, shorten or leave out tests to fit a file under the limit. Remove a test only for a reason that applies anyway, such as testing static content.
- Test only what "What to test" below says to test.
- A live trial (Live trials, below) is available for testing a pack change with real agents. Start one only when the user allows it, in the change's test plan or in conversation, and clean it up when the run stops.
- Only `PROVENANCE.md` names the projects the pack was ported from.
- Commit messages: `type: lowercase description`, with type one of `fix`, `feat`, `chore`, `refactor`, `test`, or `docs`.

## What to test

The pack is code and static content. Test the code. Never test the static content: people review it.

**Static content, never tested:**

- every command file under `<workflow>/commands/`;
- the documents agents read from `.shared/`, such as `implement-change.md` and `verify-behavior.md`;
- any other markdown in the pack, and the wording of a required passage such as the autonomy preamble.

No test or fixture may read these files, quote them, or check that a node's resolved prompt contains text from them.

**Code, tested:**

- `.shared/lib/` modules and the workflows' `scripts/`, with bun tests in `tests/*.test.ts`. That includes the text a script builds or chooses by branch, such as `problems`, reasons, CI reports, handoffs, PR bodies and the review package.
- The workflow YAML's graph, with dry-run fixtures: which nodes a path reaches, branch conditions, repairs and the outcome.
- The YAML's wiring, with bun tests: bindings, settings passed to blocks, timeouts, loop limits, roles, `context`, and output schemas.
- That one node's output reaches the next node's prompt, with a fixture's `resolved-text-contains`. It may name only text that a stub or the test's inputs supply.

## Finish path

- Only OpenSpec changes under the target repository's `openspec/changes/<name>` are supported. Do not restore change-kind settings or provider-specific code.
- The inspection audit runs on `@reviewer` with a large fallback; code review and ranking use reviewer/medium and completion judgment uses tester/medium.
- Keep completion verdict limits and progress checks independent of the judge. Preserve report-mode continuation from the end of acceptance through archive and finalize to the package; earlier checks keep their fatal defaults.
- Commit the decision and dispute logs before archive; later agent entries belong to the committed current change folder. Preserve unrelated index and worktree changes during archive commits.
- Scripts own PR state and description mutations through the forge. The finalize fixer records decisions for threads and review bodies. The post-push script applies thread decisions and saves handled review bodies. Each reply ends with `<!-- codagent-reply -->`. Merge only on the reviewer’s current-page merge answer and only at the reviewed head when archive and finalize passed.
- Ranking requirements are inventoried independently of the ranking agent. Preserve external PR text and verify the published generated body by reading it back.

## The forge

Scripts reach the pull request through `archon forge <op> --data-file <file>` using the argv in `ARCHON_CLI_COMMAND`. An `ok: false` envelope, a refused or unverified mutation, or an unpersisted audit (exit 2) fails the check. Put authored content such as titles, bodies and replies in the data file.

The operations are `resolve`, `actor.self`, `pr.view`, `pr.create`, `pr.draft`, `pr.ready`, `pr.edit-body`, `checks.state`, `checks.logs`, `pr.reviews`, `pr.merge-state`, `pr.threads`, `workitem.comments`, `pr.thread.reply` and `pr.thread.resolve`. When the run publishes a review page, the pack also uses `pr.merge` and `workitem.create`.

The first node after `validate-inputs` runs `archon forge check` for the remote host and the required operations. It then resolves the repository and reads `actor.self` to check that the plugin reports the actor's type. An authorization refusal from `actor.self` is allowed for credentials such as GitHub App tokens. The [Setup page](../../docs/setup.md) covers plugin installation.

Maintenance also checks the issue host for `workitem.view`, `workitem.comments` and, for URLs, `resolve:subject`. Plain text uses only the delivery forge.

CI reads all review threads and conversation comments through the forge. Only actors with `type: bot` are bots. Unresolved review threads and requested-changes reviews count as feedback. Finalize also acts on submitted comment reviews with text until their body is handled. Acceptance and review retests list unhandled bodies for the tester to judge while keeping the CI status. Top-level conversation comments and approval notes are informational. The pack defers threads answered by a marked run reply. The tester can use the read-only command supplied by the CI wait to refresh conversation comments. Agents still push with `git`. The pack uses Archon's forge for all pull request operations.

## What a run writes

Before each acceptance or retest gate, the workflow checks the handoff files and resumes the same tester once if the handoff is unfinished.

The checklist is `<change_dir>/checklist.md`, committed with the change. Agents and scripts share these files under the run's `$ARTIFACTS_DIR`:

| File | Written by | Purpose |
| --- | --- | --- |
| `work-item.md`, `work-item-url.txt` | maintenance setup | Saved work item and, for an issue, the URL used by PR publishers. Triage alone reads the work item. |
| `triage.json` | triage check | Verdict and reason consumed by finish. |
| `implementation-blocked.md` | any implementor step | The question only a human can answer. Its existence fails the next check. |
| `decision-log.md`, `dispute-log.md` | agents and handoff scripts | Consequential decisions and unfixed disagreements. Numbered and committed in the change folder after acceptance; later entries go to those committed copies. Empty logs are valid. |
| `implementation-complete.md` | implementor | Completed work and the location of its verification evidence. |
| `completion-problems.txt`, `completion-check.json`, `completion-verdict.json`, `completion-loop.jsonl`, `completion-state.json` | completion scripts | Independent completion checks, retained judgments and bounded-loop counters. |
| `continue-snapshot.json`, `implementation-remaining.md`, `implementor-response.md` | completion scripts | Progress comparison and judge/implementor handoff. |
| `archive/state.json`, `archive/before.json`, `archive/specs-before.json`, `archive/local-specs.json` | archive scripts | Owned archive paths and preexisting changes used to verify the isolated commit. |
| `ci/handled-reviews.json` | Finalize posting script | IDs and exact body digests of reviews handled across cycles and rounds. |
| `ci/finalize-<n>.md`, `ci/final.md`, accompanying JSON and `ci/latest.json` | finalize scripts | Per-cycle CI reports and final-head reuse state. |
| `step-results.json`, `finalize-results.json`, `acceptance-stop.txt` | finish scripts | Outcomes, blockers and work remaining. |
| `acceptance-commands/round-<n>/manifest.json` | tester | Per-round command evidence entries. The handoff corrects entries that fail validation. |
| `acceptance-commands/round-<n>/<name>.txt` and `<name>.record` | command recorder | Full output and its command, exit status, revision and checksum. The review page shows validated excerpts of up to 20 lines. |
| `review/evidence.json`, `review/media-problems.json` | package scripts | Accepted screenshots and commands available to the ranker, and any manifest errors. |
| `review/required.json`, `review/log-state.json`, `review/prints-round-<n>.json` | package scripts | Independently inventoried minimum tiers, counts of run-log entries copied to the committed logs, and each round’s failure fingerprints from source records. |
| `review-attention.json`, `review-package.md` | package scripts | Checked red, orange and yellow ranking with labeled links and generated PR description block. |
| `review/human-checks.json` | ranking preparation | Human-only test IDs and titles extracted from the test plan. |
| `review-page-round-<n>.html`, `review-page.html` | publisher | Each numbered review page and the latest page. |
| `review-page-round-<n>.json` | publisher | Final round data, answer codes, left-off decisions, and steps blocking Merge. |
| `review/pages.json`, `review/outcome.json` | review scripts | Page index and terminal merge or close outcome. |
| `review-answers-round-<n>.json`, `review-response-round-<n>.json` | review scripts and implementor | Reviewer's saved answer, with the link of each follow-up issue filed for it, and the implementor's response. |
| `acceptance-screenshots/round-<k>/`, `acceptance-journeys/round-<k>.json` | tester | Manifest-listed screenshots and the journeys exercised each acceptance round. |
| `review/accepted-head.txt`, `review/retested-commits.json`, `review/round-<n>/` | review scripts | Accepted revision, retested commits and prior round results. |
| `evidence/` | implementor, tester | Saved checklist output and records of checks that run an agent. |
| `planned-checklist.md`, `evidence-problems.txt` | scripts | The planned checklist, and the evidence check's problem list. |
| `nodes/audit.md` | Archon | The reviewer's inspection audit findings. |
| `session-report.md` | implementor | The implementor's session report, which the acceptance tester reads. |
| `exploration-log.md`, `exploration-log-round-<n>.md`, `acceptance-findings.md`, `acceptance-tested-revision.txt` | tester, round reset | Current and retained exploration logs, and the findings and tested revision. |
| `live-runs.md` | implementor, tester | The step, test or action, and allowance share for each recorded live run, including retries. Lines ending in `no outside effect` record attempts that use no allowance. |
| `acceptance-round-status.txt`, `acceptance-handoff.md` | tester | The round's verdict, and the handoff for the human reviewer, written in full every round. |
| `acceptance-preparation-status.txt`, `acceptance-handoff-tester.md` | write-acceptance-status script | The final status. When acceptance did not converge, the script writes a short `acceptance-handoff.md` and keeps the tester's as `acceptance-handoff-tester.md`. |
| `acceptance-retest-reason.txt` | implementor | Retests that add to the next ordinary acceptance round's scope. Retests that need another live run or the person’s decision go to the decision log. |
| `pr-title.txt` | open-draft-pr | The pull request title, used only when the pull request does not exist yet. |
| `pr-body.md` | open-draft-pr | The pull request description, without markers. The publish-draft-pr script adds the markers and puts it in the body. |
| `pull-request.json` | check-draft-pr script | The branch's open pull request as last checked: url, number, base, draft state and head revision. The tester compares its head with local HEAD. |
| `review/before-pr.md`, `review/acceptance.md`, `review/feedback.md` | review scripts | Latest results for before the draft (including tail) and the latest reviewed acceptance round: ranges, unresolved findings and accepted declines. |
| `review/state.json`, `review/reviewed-commits.json` | review scripts | All cycles, unique finding IDs, action history, handoffs, last reviewed revision and reviewed commits. |
| `ci/round-<n>.md` | wait-ci script | Each round's CI result, failed-check logs and pull request comments. |

## Tests

Run these from this folder after `bun install`. None of them makes model calls or contacts a forge.

```sh
bun run test:fixtures   # the workflows' dry-run fixtures
bun test tests/         # the script tests
bun run lint            # Biome, jscpd and tsc
```

**Dry-run fixtures** are the workflow tests. Each workflow's `fixtures/*.stubs.yaml` is one case for `archon workflow test`: it stubs the agent nodes and the scripts that push or call the forge, states the outcome and the nodes the run must reach, and for a workflow that declares a verdict, the authored outcome (`fixture.authored`). A fixture with `exec-code: true` also runs the scripts it does not stub for real, in a scratch checkout; the others stub every script they reach. Archon looks for them in a `fixtures/` folder next to the workflow. Archon finds `.archon/` only at a git repository's root, so `tests/run-fixtures.ts` stages this pack under `.archon/workflows/codagent/` in a temporary Git repository. It commits the staged pack with `tests/data/` and runs the fixtures with a throwaway Archon home. It also validates the packaged layout and project settings paths from a separate temporary repository. Set `ARCHON` to use an Archon other than the one on PATH, such as `bun <archon checkout>/packages/cli/src/cli.ts`.

Archon's dry run does not evaluate a loop's `until_bash`, so fixtures cannot reach a loop's exit, a second or third repair, the exhaustion of a repair loop, or acceptance round 2 and later. A loop's single simulated iteration is the one a fixture covers. The script tests cover the scripts' side of those paths.

**Script tests** run the `.shared/lib` modules against temporary git repositories (git 2.38 or later), with fake `archon`, `gh` and `openspec` commands (the fake `archon` prints forge envelopes; `openspec` output matches OpenSpec 1.17.0); a test that calls the real ones fails.

**Lint.** Biome fails on cognitive complexity over 10, functions over 50 lines, files over 300 lines (500 for tests), more than 4 parameters, and shadowed names, along with its recommended rules. jscpd fails on any repeated block of 50 tokens or more in the TypeScript or workflow YAML; fixtures are exempt. `tsc --noEmit` type-checks the scripts, `.shared/lib` and the tests against `tsconfig.json`. Fix the code rather than raising a limit or adding an ignore comment.

## Live trials

The tests above stub every agent. A live trial runs either entry workflow with real agents on [pacaplan/archon-live-trial](https://github.com/pacaplan/archon-live-trial), a public repository kept for this. It holds a tiny bun CLI and one OpenSpec change, `add-greeting-config`, which its `main` never implements. A trial is available for testing a pack change with real agents when that is worth its cost: it spends usage on every role's provider, takes 15 to 30 minutes, and opens a public draft pull request. Start one only when the user allows it.

```sh
bun run live-trial                               # start a trial of this checkout's pack
bun run live-trial --input acceptance_rounds=1   # with a workflow input
bun run live-trial --target "Upgrade Vite to 7"  # start a maintenance trial
bun run live-trial cleanup <branch>              # close the trial's pull request and delete its branch
```

The script runs the pack as it is on disk in this checkout, edits included. It clones the repository to `~/.agent-workflows/live-trial/archon-live-trial` the first time and brings its `main` up to date, then starts the run detached on a new branch, `trial-<UTC time>`. It prints the run id and the commands to wait and to clean up. `--change`, `--branch` and `--from` pick another change, branch or start branch. To try a path the stock change does not reach, commit another change folder on a local branch of the clone and pass `--change <name> --from <that branch>`.

Before a trial, bind every role alias the pack uses in the Archon config, including any the change adds: an unbound alias falls back to its tier's default model without a warning. When the run stops, read `archon workflow get <run-id> --cwd <clone> --json --verbose` and the files the run wrote (see [What a run writes](#what-a-run-writes)), then clean up. To remove the trial's local worktree and branch, run `archon isolation complete --branch <branch>` in the clone. If it refuses, add `--force` only after checking that nothing on the branch is still needed.
