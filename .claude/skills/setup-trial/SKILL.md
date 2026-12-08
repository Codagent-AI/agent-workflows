---
name: setup-trial
description: >-
  Runs a live trial of the codagent plugin's setup skill on a fresh Ubuntu
  machine in Docker, on Claude Code or Codex, from a pushed ref of
  agent-workflows, and reports how each case went. Use when the user asks to
  run a setup trial, test setup in Docker or a container, try /codagent:setup
  or $codagent:setup on a fresh machine, or check a setup change end to end.
---

# Setup trial

Each trial starts a fresh Ubuntu 24.04 container that has only curl and sudo. It installs the CLI, installs the `codagent` plugin from GitHub at the ref you give, and drives `setup` through a fixed set of cases with `claude -p` or `codex exec`. Every reply is saved as a text file, with snapshots of what `setup` can change taken before and after.

## Before you start

- Docker is running.
- The ref is pushed to `Codagent-AI/agent-workflows`: a tag such as `v0.0.4`, `main`, or a branch. The container installs from GitHub, so it does not see local commits.
- An env file holds `CLAUDE_CODE_OAUTH_TOKEN` and `GITHUB_TOKEN`. The default is `~/.agent-evals/credentials/suite.env`; set `SETUP_TRIAL_ENV_FILE` for another. It reaches the container only through `docker run --env-file`. Never print it or its values.
- For the Codex trial: Codex is signed in on this machine, and an agent-evals checkout is at `~/codagent/agent-evals` (or set `AGENT_EVALS_DIR`). `scripts/codex-login.py` hands the login to the container with the Fly launcher's code. It pipes the login in and never shows it.
- No other trial is running. Run one at a time: each container runs a full CLI and Archon.

The scripts build the base image, `codagent-setup-trial:base`, from `scripts/Dockerfile` when it is missing. Its `dev` user has sudo only with a password, so `setup` must hand sudo steps to the person, as on a real machine.

## Run

From the repository root, in the background, since each trial takes several minutes:

```sh
bash .claude/skills/setup-trial/scripts/trial-claude.sh <ref> <new output folder>
bash .claude/skills/setup-trial/scripts/trial-codex.sh <ref> <new output folder>
```

Give a new folder, in the scratchpad or a temporary directory. The script refuses a folder that is not empty. Its progress goes to the console and to `trial.log` in that folder.

Both trials install the latest Claude Code or Codex. The container is left running for inspection, as `setup-trial-claude` or `setup-trial-codex`. Remove it with `docker rm -f <name>` when you are done. The next trial replaces it.

## The cases

Claude Code, `trial-claude.sh`:

1. Adding the marketplace fails without git. The user installs git, then installs `codagent`, which brings the other two plugins.
2. Decline: `setup` shows the plan, the user declines, and the machine is unchanged (`decline: NO-CHANGES`).
3. Approve: `setup` carries out the plan and hands the sudo installs to the user, who runs them.
4. A rerun after the handoff, approving any plan that is left.
5. A second rerun changes nothing (`idempotent: NO-CHANGES`).
6. A failed install: with acpx and the `archon-cli` skill removed and npm pointed at a dead registry, `setup` stops at the first failure (`acpx-missing`, `skill-missing`). `fail-commands.txt` lists the commands it ran.
7. The next run continues and installs both (`skill-installed`).
8. No GitHub credential: the plan names the credential and how to provide it.
9. `codagent-archon:serve` starts a server that outlives the session (health `ok`).

Codex, `trial-codex.sh`:

1. Adding the marketplace fails without git. The user installs git and adds `codagent`.
2. Plan and approve: `setup` installs the two companion plugins and says to start a new session.
3. The user runs the sudo handoff, and the Node download when the plan gives it.
4. New sessions until `setup` reports ready, at most three.
5. A second run changes nothing (`idempotent: NO-CHANGES`).
6. `codagent-archon:serve` starts a server that outlives the session.

## Report

Read `trial.log` first, then each case's reply files, such as `approve-1.txt`, `plan-1.txt` and `ready-1-check.txt`. Codex's stderr is in the matching `.err` files. Report per case whether it went as expected, quoting the line that shows it. Judge the wording of plans and reports from the replies themselves. A case that failed because of the trial, such as a network error or an expired login, is a trial problem: say so, and do not count it against `setup`.
