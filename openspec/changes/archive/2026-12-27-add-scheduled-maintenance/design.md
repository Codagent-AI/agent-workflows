# Design

## Context

See `proposal.md` for the motivation. This is internal tooling for the maintainer's Mac. It adds nothing to the shipped plugins or the Archon pack.

What exists today:

- The maintainer's Claude sessions run in tabs of herdr, a terminal manager. Its command line lists workspaces, tabs and agents as JSON, and `herdr agent prompt <pane> "<text>"` submits a prompt to a running session.
- herdr's Claude integration is installed. herdr knows each session's ID and runs `claude --resume <id>` for it when herdr restarts.
- `human-workflows/archon/plugin/skills/implement-on-archon/` launches factory runs and waits for them with `wait-run.sh`. `review-run/send-answer.sh`, next to it, validates and sends the answer to a review page. `serve` starts the Archon server.
- `.claude/skills/setup-trial/` runs the setup trials in Docker.
- The maintainer's `archon` command runs from the source checkout of the fork at `~/codagent/archon`, on `dev`. That checkout has two remotes: `origin` is the fork, `upstream` is upstream Archon.
- The `archon` job in `.github/workflows/ci.yml` tests the pack against the head of the fork's `dev`.

Checked on herdr 0.9.5 and Claude Code 2.1.358, in a separate herdr session:

- A launchd job with only launchd's default environment can submit a prompt with `herdr agent prompt --wait --until working`. The command returns once Claude is working.
- `osascript` run by launchd exits with 0 for a notification.
- After the herdr server restarts, Claude comes back with the same session ID and pane ID.
- herdr reports a session as `idle` while it waits for a background command.
- Text already typed but not sent in the tab is submitted together with the prompt.

## Goals / Non-Goals

**Goals:**

- One small script holds everything that has to be exact: dates, which session gets the prompt, and which cycle is open. The skill holds everything that needs judgment.
- A session that lost its place can continue a cycle from files on disk.

**Non-Goals:**

- A general scheduler. There is one job.
- Reading or editing Claude's session files.
- Automatic rollback of Archon on the Mac.

## Approach

### Files

In `.claude/skills/scheduled-maintenance/`:

- `SKILL.md`: how a session runs a cycle, the merge rules and what to ask the maintainer.
- `maintenance.mjs`: a Node script with no dependencies.

In `~/.codagent/scheduled-maintenance/`, created by the script:

- `open.json`: the open cycle. It exists only while a cycle is open.
- `cycles/<cycle ID>.json`: one file per ended cycle, which is the moved `open.json`.
- `cycles/<cycle ID>.md`: the cycle's log, written by the session. It holds run IDs, branches, finished steps, decisions, the old Archon commit, the backup's path and the final report.
- `declined.md`: the versions the maintainer declined, written by the session.
- `supervised.json`: which kinds of merge, `sync` and `update`, the maintainer has supervised.
- `check.log`: one line per morning check.

A cycle's ID is its start date, such as `2027-01-04`. When that ID already has files, the script adds `-2`, then `-3`. Dates in the ID are never used to decide whether a cycle is due. The stored start time is.

`open.json` holds the cycle ID, the start time, the state (`working` or `waiting`), the time the maintainer was last asked or reminded, what is waiting, and the owner's session ID, pane ID and tab name.

### The script

| Command | What it does |
|---|---|
| `check` | The morning check that launchd runs |
| `begin [--take-over]` | Opens a cycle, or returns the open one |
| `wait [--keep-working] "<what>"` | Notifies the maintainer that an answer is needed and marks the cycle as waiting. With `--keep-working` the cycle stays `working` |
| `continue` | Marks the cycle as being worked on again |
| `supervised <sync\|update>` | Records that the first merge of that kind was supervised |
| `end` | Closes the cycle and notifies the maintainer |
| `status` | Prints the open cycle, the last start and the next due date |
| `install`, `uninstall` | Adds or removes the launchd job |

`begin` creates `open.json` with an exclusive create, so two sessions cannot both open a cycle. It takes the session ID from `CLAUDE_CODE_SESSION_ID` and the pane from `HERDR_PANE_ID`. Its output gives the cycle ID, whether the cycle is new or continued, which kinds of merge still need supervision, and where the log is. When another session owns the open cycle and is still open in herdr, `begin` changes nothing and names that session's tab. `--take-over` makes the calling session the owner. When the owner is gone, `begin` does that without the flag.

**Who the owner is.** An agent in `herdr agent list` is the owner only when it is Claude and its session ID equals the stored one. A different session in the same pane, for example after `/clear`, is not the owner, and the old owner counts as gone. The pane ID is used only when herdr reports no session ID for that pane or none was stored. Outside herdr, `begin` works and stores no pane, and the notification then names no tab.

**Settings for tests.** `MAINTENANCE_DIR` replaces the records folder, `MAINTENANCE_NOW` the current time, and `MAINTENANCE_HERDR_SESSION` adds `--session <name>` to every herdr call. They let a test keep the real home folder, which herdr needs, and stay away from the real records and sessions.

### The morning check

1. No cycle is open. If none was ever started, or 14 calendar days have passed since the last start date, send the start prompt. Otherwise stop.
2. A cycle is open and `waiting`. If 7 calendar days have passed since the maintainer was last asked or reminded, show a notification with what is waiting and the tab, and store today's date. Otherwise stop.
3. A cycle is open and `working`. Find the owner in `herdr agent list`.
   - The owner is `working`: stop.
   - The owner is free: send the continue prompt to it.
   - The owner is `blocked` or `unknown`: count the prompt as not delivered.
   - The owner is gone: choose a session as for a new cycle.

Days are compared as local calendar dates. Comparing exact times would make a cycle that started at 9:01 miss the 9:00 check 14 days later.

**Choosing a session for a new cycle.** Find the workspace with the label `agent-workflows`. Take the tab with the label `scheduled-maintenance`. If a Claude agent runs in it, use that one when it is free, and otherwise count the prompt as not delivered. If the tab is missing or has no Claude, go through the workspace's tabs in number order and take the first free Claude agent. Free means `idle` or `done`. `unknown` is not free. Tabs are matched by label, because the terminal title changes.

**Sending.** Run `herdr agent prompt <pane> "<text>" --wait --until working --timeout 30000`. Any failure counts as not delivered. The script shows a notification with the reason and exits. The next morning's check applies the same rules again, so no retry state is stored.

**The prompt.** Plain text, not a slash command, so it works however the session was started. It says to run the `scheduled-maintenance` skill and gives the path of its `SKILL.md`. It says that any text before it was the maintainer's unsent draft: do not act on it, and repeat it back to them.

**A session that only looks idle.** While a session waits for a factory run, herdr shows it as idle, so the continue prompt can reach it. The skill tells the session to check that its wait is still running, restart it if not, and carry on.

### The launchd job

`install` writes `~/Library/LaunchAgents/dev.codagent.scheduled-maintenance.plist` and loads it. The script builds the file with absolute paths, so no user path is committed. The job runs `check` at 9:00 with `StartCalendarInterval`, from the main checkout. It sets `PATH` to include `~/.local/bin` and Homebrew, and does not run at load. launchd runs a check missed during sleep when the Mac wakes. `install` refuses to run from a linked worktree, because the job must not depend on one.

### Running a cycle

The session keeps the log up to date after each step. To continue a cycle, it reads the log, checks the recorded runs with `archon workflow get`, and goes on from the first unfinished step. Branch names come from the cycle ID. A session that stopped between launching a run and recording it finds that run by its branch.

1. **Survey.** Compare what is installed or locked with what is available:
   - `git log origin/dev..upstream/dev` in `~/codagent/archon` after a fetch;
   - `npm outdated`, `npm audit`, `bun outdated` and `bun audit`;
   - the repository's Dependabot alerts;
   - the newest OpenSpec and acpx.

   Apply the 7-day rule from publish dates. Set aside what needs the maintainer, except versions in `declined.md`. Then update Codex on the Mac with the tool that installed it, if no run is active. Claude Code updates itself. Factory runs use the Claude Code and Codex installed on the Mac, so everyday runs already cover new versions.
2. **Fork sync.** Skip it when upstream has nothing new.
   - Fetch both remotes in `~/codagent/archon`. Do not switch its branch or edit its files.
   - Pin the upstream commit. Create the branch `merge/upstream-dev-<cycle ID>` from `origin/dev` in a temporary worktree. Commit a change `merge-upstream-dev-<cycle ID>` to it: `.openspec.yaml` with `schema: spec-driven` and `skip_specs: true`, and `proposal.md`, `design.md` and `test-plan.md`. Check it with `openspec validate`, then remove the worktree, because Archon refuses a branch that another checkout holds.
   - Launch `codagent-implement-change` on that branch with `--base dev`, `--input review_strategy=none`, and this checkout as the source of the pack.
3. **Test the pack on the synced version.** In a clean temporary checkout of this repository's `main`, run `bun run test:fixtures` in `factory-workflows/archon` with `ARCHON` set to the CLI in the sync run's worktree. The runner already uses a throwaway Archon home. On failure, the sync does not merge.
4. **Judge and merge the sync**, as described below. The pack merges with a merge commit, which the fork needs.
5. **Update Archon on the Mac.**
   - Check that `archon workflow status --all` shows no active or paused run and that the upstream upgrade notes list no manual steps.
   - Check that `~/codagent/archon` is clean, on `dev`, and can fast-forward.
   - Record the current commit. Stop the server with `serve.sh stop`. It only sends a signal, so wait until the process has exited. If it does not exit, ask the maintainer.
   - Back up `~/.archon` without `workspaces`, and check that the copied database opens.
   - Run `git pull --ff-only`, `bun install` and `bun run build:web`, refresh the `archon-cli` skill with `archon skill add "$HOME"`, and start the server.
   - Check the version, the web UI and that the pack's workflows load. After the first sync, run `supervised sync`.
   - If any step fails after the server stopped, leave things as they are, start no further runs, and ask the maintainer.
6. **Update this repository.** Launch `codagent-implement-maintenance` with a text request on the branch `maintenance-<cycle ID>`. Skip it when nothing here needs a change. The request lists the exact versions to take, the work in the proposal, and `docs/archon-fork.md` when the sync changed what the fork carries. It leaves out everything set aside.
   - It says to install with the package managers' own age limit: `npm install --min-release-age=7` and `bun install --minimum-release-age=604800`. Packages with a security fix go in their exclude options. This covers indirect packages.
   - It says to test the plugin against the newest allowed OpenSpec from a temporary install folder, not the Mac's global one. acpx is covered by the setup trials.
   - A fix that the new Archon needs here and that is not simple gets its own run, so that triage cannot stop the routine updates because of it.
7. **Setup trials.** When the run reaches its review page, run `trial-claude.sh --workflow` and then `trial-codex.sh --workflow` on the pushed branch, one after the other. Remove each container afterwards.
   - The scripts can exit with 0 when a case failed. Judge each case from `trial.log` and the reply files, as `setup-trial` describes. The workflow part passes only with `workflow: REVIEW-PAGE`, `workflow: ENDED completed`, a merged pull request and `fixture: RESTORED`.
   - On `fixture: NOT-RESTORED`, `fixture: UNVERIFIED`, `cancel: FAILED` or `merge: SKIPPED`, do not start the second trial. Ask the maintainer.
   - A failure caused by the branch goes back as feedback and uses one of the two rounds. A failure caused by a new outside release goes to the maintainer. A failure of the trial itself, such as a network error, gets one more try.
   - After any feedback round that changes the branch, run the trials again before merging.
8. **Judge and merge the update.** After the first one, run `supervised update`.
9. **Updates the maintainer approved.** Launch a separate run for each on the branch `maintenance-<cycle ID>-<name>`.
10. **Report** in the session and in the log, then run `end`.

If the sync fails or waits on the maintainer, steps 6 to 9 go ahead. The session comes back to the sync after them. It runs `wait` only when nothing else is left to do. For a question asked earlier in the cycle, it uses `wait --keep-working`.

### What the sync's change definition says

The definition gives the pinned commit and these rules, taken from how earlier syncs were done:

- Merge with `git merge`, never rebase or squash.
- When upstream now covers a fork change, take upstream's version and remove the leftovers. Otherwise keep the fork's change on top. The kept changes are listed in `docs/archon-fork.md` in this repository.
- Regenerate generated files with their scripts.
- Do not simplify or restyle upstream's code.
- Show that `git diff <pinned commit> HEAD` holds only the fork's own changes and the change's documents.
- Run the fork's own checks with `bun run check:changed`, as its `AGENTS.md` says. Never run `bun test` from the root, and never point tests at `~/.archon`. Run the formatter on staged files before each commit.
- Name upstream pull requests in plain words. Do not write their number with `#` or their URL, because GitHub would link back from the upstream project. Post nothing there. Add no AI attribution to commits or the pull request.

### Judging a result

The session reads the run's `review-page-round-<n>.json`, acceptance result, logs and the pull request's CI and conflict state, as `review-run` describes. It also reads the actual diff. For a repository update, it checks the publish dates of versions that are new in the lockfiles.

For a sync, it looks at two things:

- the diff against the pinned upstream commit, which shows what the fork still changes;
- what came in from upstream, `git log` and `git diff` from the old `origin/dev` to the pinned commit, only for database and migration files, upgrade notes and breaking changes. A change taken unchanged from upstream does not show in the first diff. For each breaking change, it searches the other Codagent repositories next to this one for uses of what changed.

It applies the rules in `specs/scheduled-maintenance/spec.md`.

It writes the choices file and runs `send-answer.sh` with `--check` before sending, because the preview lists any public issue the answer would file. It then follows the run again. After a merge answer, it checks that the pull request really merged.

Before the first merge of each kind, the session shows its verdict and waits for approval.

**CI that takes longer than the pack waits.** The pack waits 15 minutes for CI before it publishes the page. The fork's CI took 22 and 58 minutes for the last two syncs. A page published before CI ends does not allow a merge. The session waits until CI ends, then sends feedback with no requests. The pack accepts that when the last step failed, and checks CI again. This does not count as a feedback round.

**Failing CI that the maintainer accepts.** The page never allows a merge while CI fails. When the maintainer approves merging a sync anyway, the session merges with `gh pr merge --merge --match-head-commit <sha>` and then ends the waiting run with `archon workflow abandon`. The pack archives the change before it publishes the page, so nothing is lost. The session first checks that the archive step passed.

### Failures

- The session, its wait or the Mac stops: the next morning's check sends the continue prompt.
- A factory run was interrupted: the session resumes it with `archon workflow resume`.
- A run fails: the session reports it with `wait` and goes on with the steps that do not depend on it.
- Archon does not work after the update: the session stops before step 6 and asks the maintainer. The log gives the old commit and the backup's path.
- `open.json` cannot be read: `check` shows a notification and changes nothing.

## Decisions

- **launchd wakes a session, instead of doing the work or starting a new one.** The maintainer has to see the work and its result in a session they have open. Claude's own scheduled prompts expire after 30 days and do not catch up on missed times.
- **The script decides only when and where. The skill decides everything else.** Dates and delivery can be tested as code. Judging a pull request cannot. The script needs Node 22 or later, which the CI runner already has.
- **State is two kinds of files.** The script owns the JSON files. The session writes the log as plain text, because what matters differs from cycle to cycle.
- **The weekly reminder is a notification, not a prompt.** A session that is waiting on a question cannot take a prompt.
- **The sync uses `codagent-implement-change`.** The maintenance workflow's triage stops on what upstream merges contain. A dedicated workflow is more work than one sync in two weeks justifies now.
- **The script is tested in the pack's test suite.** `factory-workflows/archon/tests/` already tests `send-answer.sh` from `human-workflows/archon/`. The `archon` job's path filter in `ci.yml` gains `.claude/skills/scheduled-maintenance/**`. No new suite or CI job is added.

## Risks / Trade-offs

- [The fork's CI has a failing test that comes from upstream] → A sync with failing CI is not routine, so the session asks the maintainer until upstream fixes it, and merges outside the review page if they approve.
- [The fixture tests run no real agents, and the setup trials install the fork's release and the pack's last release, not the fork's `dev` or the pack on the branch] → The first real use of a synced Archon is this repository's update run. The log has what is needed to go back.
- [A permission prompt stops the session in the middle of a cycle] → The next morning's check reports it as not delivered and names the tab.
- [A half-typed message is submitted with the prompt] → The prompt tells Claude to leave it alone and repeat it back.
- [The pack may try to fix upstream's own failures or restyle its code] → The definition forbids it, and the session reads the diff against the pinned commit.
- [The workflow trials add 30 to 90 minutes each and use every role] → They run one at a time. Each opens and merges a pull request in the public fixture repository and then reverts it, as `setup-trial` already does.
- [herdr changes its JSON] → The check fails with a notification that gives the reason.

## Migration Plan

1. Merge the change. Nothing runs yet.
2. In the main checkout, run `maintenance.mjs install`. The first cycle is due the next morning.
3. Resume or compact each Claude session that was opened before herdr's integration was installed. Until then herdr cannot bring it back after a restart.

To remove it, run `maintenance.mjs uninstall`. The files in `~/.codagent/scheduled-maintenance/` can stay.
