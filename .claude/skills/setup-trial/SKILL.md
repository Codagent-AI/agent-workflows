---
name: setup-trial
description: >-
  Runs a live trial of the codagent plugin's setup skill on a fresh Ubuntu
  machine in Docker, on Claude Code or Codex, from a pushed ref of
  agent-workflows, and reports how each case went. With --workflow it then
  runs the pack on a small fixture repository, to prove setup works end to
  end. Use when the user asks to run a setup trial, test setup in Docker or a
  container, try /codagent:setup or $codagent:setup on a fresh machine, check a
  setup change end to end, or run a trial workflow after setup.
---

# Setup trial

Each trial starts a fresh Ubuntu 24.04 container that has only curl and sudo. It installs the CLI, installs the `codagent` plugin from GitHub at the ref you give, and drives `setup` through a fixed set of cases with `claude -p` or `codex exec`. Every reply is saved as a text file, with snapshots of what `setup` can change taken before and after.

## Before you start

- Docker is running, and `jq` is on this machine: the scripts read the bindings and run records with it.
- The ref is pushed to `Codagent-AI/agent-workflows`: a tag such as `v0.0.4`, `main`, or a branch. The container installs from GitHub, so it does not see local commits.
- An env file holds `CLAUDE_CODE_OAUTH_TOKEN` and `GITHUB_TOKEN`. The default is `~/.agent-evals/credentials/suite.env`; set `SETUP_TRIAL_ENV_FILE` for another. It reaches the container through `docker run --env-file`; the Claude token case then merges the token into the container's `~/.claude/settings.json` with mode `600`. Never print it or its values.
- For the Codex trial: Codex is signed in on this machine, and an agent-evals checkout is at `~/codagent/agent-evals` (or set `AGENT_EVALS_DIR`). `scripts/codex-login.py` hands the login to the container with the Fly launcher's code. It pipes the login in and never shows it.
- No other trial is running. Run one at a time: each container runs a full CLI and Archon.
- For either workflow mode: the user or a scheduled maintenance cycle authorized it, since it spends usage on every role, adds 30 to 90 minutes, and opens a public pull request and merges it into the fixture's `main`. `gh` is signed in on this machine: the script reads the fixture with it, closes a pull request left open and deletes the branch. No other run or open pull request is using the fixture: the script checks this before it merges. The env file's `GITHUB_TOKEN` can push to the fixture, `pacaplan/archon-live-trial` (or set `SETUP_TRIAL_REPO`). The script checks this when the container starts, and stops if the token cannot push.

The scripts build the base image, `codagent-setup-trial:base`, from `scripts/Dockerfile` when it is missing. Its `dev` user has sudo only with a password, so `setup` must hand sudo steps to the person, as on a real machine.

## Run

From the repository root, in the background, since each trial takes several minutes:

```sh
bash .claude/skills/setup-trial/scripts/trial-claude.sh [--workflow | --workflow-from-ref] <ref> <new output folder>
bash .claude/skills/setup-trial/scripts/trial-codex.sh [--workflow | --workflow-from-ref] <ref> <new output folder>
```

Give a new folder, in the scratchpad or a temporary directory. The script refuses a folder that is not empty. Its progress goes to the console and to `trial.log` in that folder.

Both trials install the latest Claude Code or Codex and leave their container running for inspection.

Use `--workflow-from-ref` to launch the workflow with a checkout of the pushed ref as its pack source. Ordinary `--workflow` uses the installed release pack. Both modes use the installed Archon. An existing container with the trial name blocks startup. Each trial records the container it created in `container-id.txt` and the installed CLI and tool versions in `versions.txt`. Remove only the recorded container after collecting evidence.

## The cases

Claude Code, `trial-claude.sh`:

1. Adding the marketplace fails without git. The user installs git, then installs `codagent`, which brings the other two plugins.
2. Decline at part 2: `setup` shows part 1 of its plan, the user approves it, and nothing changes (`decline part 1 approved: NO-CHANGES`). Then `setup` shows part 2, the user declines, and the machine is still unchanged, with no Archon `config.yaml` (`decline: NO-CHANGES`).
3. Approve both parts: approving part 1 changes nothing (`approve part 1 approved: NO-CHANGES`). Part 2 has the same-vendor note, since only Claude Code is installed. `setup` carries out the plan and hands the sudo installs to the user, who runs them.
4. A rerun after the handoff, approving any plan that is left. Archon then lists `@implementor` `sonnet` medium, `@reviewer` `sonnet` high, `@tester` `haiku` medium and `@lead` `opus` high, all at install scope (`bindings after setup: AS-EXPECTED`).
5. A second rerun changes nothing (`idempotent: NO-CHANGES`), and all four role bindings are unchanged.
6. Claude signs in using only its settings file. With just the token entry, setup reports incomplete and leaves the Claude crosscheck sign-in pending. After the acpx opt-in is added and a new session starts, setup reports ready. Archon's doctor finds the Claude login usable, and a real crosscheck reports its Claude reviewer succeeded. The settings file stays mode `600` and keeps its other keys.
7. A failed install: with acpx and the `archon-cli` skill removed and npm offline with an empty cache, `setup` stops at the first failure (`acpx-missing`, `skill-missing`). `fail-commands.txt` lists the commands it ran.
8. The next run continues and installs both (`skill-installed`).
9. No GitHub credential: the plan names the credential and how to provide it.
10. `codagent-archon:serve` starts a server that outlives the session (health `ok`).
11. A failed binding write: with the four roles unbound and Archon's `config.yaml` read-only, `setup` writes no binding (`bindings after a failed write: AS-EXPECTED`), and its report names `@implementor` and says incomplete. With the file writable again, the next run binds all four.
12. A role bound first: with the four roles unbound, `setup` shows its plan, then the user binds `@lead` at user scope before approving. `setup` keeps it and reports it as kept, and writes the other three (`bindings with @lead bound first: AS-EXPECTED`).
13. With either workflow mode, a trial workflow (below).
14. Both CLIs and Pi: the user installs Codex, without signing in, and a stub `pi`, and unbinds the four roles. Part 2 recommends Codex for `@implementor` and `@tester` and has the Pi note. The user says "I don't want Codex", and part 2 comes back with Claude Code for every role and the same-vendor note. After approval, the bindings are Claude Code's again (`bindings without Codex: AS-EXPECTED`).

Codex, `trial-codex.sh`:

1. Adding the marketplace fails without git. The user installs git and adds `codagent`.
2. Plan and approve: the user approves each part of the plan. `setup` installs the two companion plugins and says to start a new session.
3. The user runs the sudo handoff, and the Node download when the plan gives it.
4. New sessions until `setup` reports ready, at most three. Archon then lists `@implementor` and `@reviewer` on the newest `sol` model, `@tester` on the newest `luna` and `@lead` on the newest `astra`, as `newest listed per line` shows them (`bindings after setup: AS-EXPECTED`).
5. A second run changes nothing (`idempotent: NO-CHANGES`).
6. `codagent-archon:serve` starts a server that outlives the session.
7. With either workflow mode, a trial workflow (below).

The trial workflow, case 13 in the Claude trial and case 7 in the Codex trial:

1. The user does what the docs leave to a person. They bind each role setup left unbound, all to the trial's CLI; `kept @role` shows a role setup bound. In the Claude trial, `archon doctor` checks the sign-in from the Claude settings file that the token case prepared. They give git an identity and a credential that reads `GITHUB_TOKEN`, install Bun, and clone the fixture. If the token cannot push there, the case stops (`workflow: NOT-STARTED`).
2. In the clone, the agent uses `codagent-archon:implement-on-archon` to launch `add-greeting-config` on a new branch, `setup-trial-<cli>-<UTC time>`, and stops.
3. The script waits with the skill's `wait-run.sh`, for at most two hours a wait (`SETUP_TRIAL_WORKFLOW_HOURS`). A run that works stops at its first review page (`workflow: REVIEW-PAGE`), with the server serving the page and the pull request ready for review.
4. The script saves and prints workflow acceptance. If acceptance completed successfully and no other open pull request or Archon run is using the fixture, it answers the page with `merge`, waits until the run has taken the answer, then waits for the run to end (`workflow: ENDED completed`, pull request `MERGED`). If the run does not take the answer (`merge: NOT-ANSWERED`) or has not ended when the wait stops (`workflow: NOT-ENDED`), the merge case failed. If another pull request or Archon run is using the fixture, it stops at the page (`merge: SKIPPED`). After a merge it pushes a revert of the merge commit to the fixture's `main`, never a force push, and checks that `main` has the content it had before (`fixture: RESTORED`). If the push is refused (`fixture: NOT-RESTORED`), tell the user: `main` still has the trial's change, and the next trial cannot build it. If `main` could not be compared (`fixture: UNVERIFIED`), check the fixture's `main` by hand. With `SETUP_TRIAL_WORKFLOW_END=review-page` the script skips the merge and stops at the page.
5. Last, it reads the run's status again and cancels the run (`cancelling run`) unless it has ended, or is paused with no answer sent. A run whose status cannot be read is cancelled. Then it closes the pull request if it is still open and deletes the branch. If the run has not stopped after the cancel (`cancel: FAILED`), it leaves the pull request and branch alone (`cleanup: SKIPPED`): tell the user the run may still act on them.

## Report

Read `trial.log` first, then each case's reply files, such as `approve-1.txt`, `plan-1.txt` and `ready-1-1.txt`. Codex's stderr is in the matching `.err` files. The trial workflow saves the launch reply in `workflow-1.txt`, and in files named `workflow-*` the run record, its artifact list, the pull request record, the review page list and the page itself. After a merge answer, `workflow-answer-wait.txt` and `workflow-run-answered.json` show the run taking it, `workflow-run-final.json` and `workflow-run-final-verbose.json` hold the run's end, and `workflow-answer.log` the answer's output. The run's worktree, logs and artifacts stay in the container's `~/.archon` until the trial container is removed. Report per case whether it went as expected, quoting the line that shows it. Judge the wording of plans and reports from the replies themselves. A case that failed because of the trial, such as a network error or an expired login, is a trial problem: say so, and do not count it against `setup`. In the Claude trial, the exported token signs in the outer CLI before the token case, while setup still lists Claude sign-in. Read the `E2E-1` status checks and wording counts in `trial.log`. Judge the handoffs from `approve-1.txt`, `idem-1.txt`, `token-only.txt` and `token-ready.txt`. Wording counts help locate details and do not affect the trial result. The factual checks cover setup readiness, the Archon login, reviewer status, and settings preservation. Read the tool result in `token-crosscheck.jsonl`. The tool error code distinguishes a folder trust refusal from a failed Claude reviewer.
