---
title: Setup
group: Getting Started
order: 3
description: What each part needs, how to install Archon and its fork, and how Archon reads the workflow pack.
---

# Setup

Each part has its own requirements. You need the first three rows to define a change. You need all of them to implement one.

## Requirements

| Part | Needs |
|---|---|
| Define (`define-openspec-change`) | macOS or Linux. Node.js 22 or later. The `openspec` CLI on `PATH`: OpenSpec 1.17 or later (tested with 1.17.0 and 2.2.0). `git`, and a git repository with an `openspec/` folder. Claude Code or Codex, signed in. |
| Crosschecks | `acpx` 0.23 or later on `PATH`. At least one reviewer's CLI installed and signed in: `claude`, `codex`, `agy`, or another agent acpx can start. |
| Finishing a define on a branch | `git` with push access to the remote, and `gh`, signed in. Define pushes the branch, then opens the pull request with `gh`. |
| The `codagent-archon` plugin | Archon, set up as below, with the default database store and the `archon-cli` skill. The Codagent pack from an Archon install or a checkout of this repository. `git`. `jq` on `PATH`: the plugin's wait script needs it, and so does the answer command the review page offers to copy when it can't send. |
| The pack (the run itself) | Archon from the fork. `bun`. The providers your role bindings name, signed in. `git` with push access to the target repository. The Archon forge plugin for your git host. The `openspec` CLI. |
| Size count on the review page (optional) | `cloc` on the host that runs the workflow. Without it the page says the count is unavailable. |

You don't need both Claude Code and Codex. The crosscheck runs every configured reviewer that is not on your session's CLI, so a second signed-in CLI gives you a review from another vendor.

## Install Archon

The pack needs [Archon](https://github.com/coleam00/Archon), and features that upstream Archon does not have yet. They are in the Codagent-AI fork, on its `dev` branch. [The Archon fork](archon-fork.md) lists them.

Run the fork from source with bun. Clone it, switch to `dev`, install, and put a small wrapper on your `PATH`:

```bash
git clone https://github.com/Codagent-AI/Archon.git
git -C Archon switch dev
bun install --cwd Archon
```

The wrapper is a script named `archon`, in a folder on your `PATH`, made executable:

```bash
#!/bin/sh
exec bun /path/to/Archon/packages/cli/src/cli.ts "$@"
```

Everything in these docs that says `archon` means this command. A source checkout runs the providers and the GitHub forge plugin from source, so you install nothing more for them.

Update the fork by pulling `dev`. Pin the commit you run if you need runs to be repeatable.

## Set up Archon

1. Run `archon setup`. It sets up the providers your role bindings name, with their logins, and offers to install Archon's skill in a project.
2. Install Archon's `archon-cli` skill in each repository you run the pack against. The pack's workflows don't use it, but it lets your coding agent launch, watch, answer and resume their runs, and the `codagent-archon` plugin relies on it for general Archon use. `archon skill add /path/to/target` installs it for Claude Code (`.claude/skills/`) and Codex (`.agents/skills/`). `archon setup` does the same for the one project you name. The skill is a copy of the one your Archon ships, so run `archon skill add` again after you update Archon.
3. Bind the role aliases the pack uses. See [Roles and settings](roles-and-settings.md#roles).

## The forge plugin

The pack reads and writes pull requests through Archon's forge plugin for your git host, run as `archon forge`. Before any agent spends, the run checks the plugin's operations and credential. The plugin needs to read comments and review threads, reply to and resolve threads, and report author types. Use GitHub forge plugin 0.15 or later. Update an installed plugin with `archon plugin update`.

- From a source checkout of Archon, and in Docker, the GitHub forge plugin runs from source with your `gh` login. Nothing to install.
- With a release binary, install it once:

```bash
archon plugin add coleam00/Archon/plugins/forge-github
```

The credential is the first of `GH_TOKEN`, `GITHUB_TOKEN` and the `gh` login that is set. The run also files follow-up issues through the plugin, so it needs one that can create issues. Archon's GitHub plugin can.

## How the pack is read

You can [install the pack at a release tag](https://github.com/Codagent-AI/agent-workflows/tree/main/factory-workflows/archon#codagent-workflows-for-archon). To run from a checkout instead, pass its pack folder with `--workflow-source`:

```bash
archon workflow run codagent-implement-change \
  --cwd /path/to/target \
  --workflow-source /path/to/agent-workflows/factory-workflows/archon \
  --input change_name=<name>
```

The folder is read as it is on disk, edits included, and Archon freezes it when the run starts. A resume refuses a pack that changed since. The `codagent-archon` plugin can also launch from a checkout you name.

## Install the plugins

[Quickstart](quickstart.md#1-clone-the-repository-and-install-the-plugins) has the commands for Claude Code and Codex. Both plugins come from this repository's marketplace.

## What the agents can do

Pack agents run on your machine, in a git worktree of your repository, with no sandbox. A worktree separates files, not commands: they run with your network and environment. Archon runs Claude with permission prompts off (`bypassPermissions`). For Codex it sets the sandbox to `danger-full-access` and the approval policy to `never`. Run the pack only on repositories whose contents you trust the agents with.

## Permission prompts

Claude Code asks before each call to the define plugin's tools. [Troubleshooting](troubleshooting.md#claude-code-asks-before-every-tool-call) shows how to stop the prompts.

### Maintenance issues

Issue-backed maintenance requires a forge plugin for the issue host with issue and comment reads.
An issue URL also requires web resolution (`resolve:subject`). Use the Codagent fork for web
resolution support unavailable in Archon 0.14.0 and earlier. The workflow checks these capabilities
before starting an agent. Both issue and text runs require the delivery forge for the checkout.

Inspect public issues and their comments before you launch. Triage reads text written by issue
authors and commenters, and the agents run on your machine without a sandbox. Maintenance can
start in a repository without OpenSpec setup. Install the `openspec` CLI for validation and archive.
