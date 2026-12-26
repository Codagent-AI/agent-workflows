---
title: Setup
group: Getting Started
order: 3
description: What each part needs, how to install Archon and its fork, and how Archon reads the workflow pack.
---

# Setup

## Install the plugins

Install Codagent from the agent-workflows marketplace, then run setup from any directory. Claude Code and Codex fetch the plugins with `git`, so install it first if it's missing. Setup installs the rest.

### Claude Code

The one-command install requires Claude Code 2.1.275 or later. In your Claude Code session, install Codagent and run setup:

```text
/plugin install codagent --marketplace Codagent-AI/agent-workflows
/codagent:setup
```

### Codex

In your terminal:

```bash
codex plugin marketplace add Codagent-AI/agent-workflows
codex plugin add codagent@agent-workflows
```

Open a new Codex session and run `$codagent:setup`. After setup installs the companion plugins, restart Codex to load them.

### Other agents

Use your agent's installer to install the plugins from these three folders, then run the `setup` skill:

- `human-workflows/codagent/plugin`
- `human-workflows/openspec/plugin`
- `human-workflows/archon/plugin`

Codagent is tested on Claude Code and Codex.

Setup checks your machine, then shows what it will install. After you approve that part, it shows the proposed crosscheck reviewers and role bindings. Setup makes changes after you approve both parts, or after one approval if only one part has work. Run any provider sign-ins, GitHub credential setup, or privileged install commands listed in the report, then rerun setup to check what remains. If you run it inside a git repository, it also checks push access to `origin`.

## Sign in to Claude Code with a token

Run `claude setup-token` and merge these entries into `~/.claude/settings.json`. If `CLAUDE_CONFIG_DIR` is set, use `$CLAUDE_CONFIG_DIR/settings.json`.

```json
{
  "env": {
    "CLAUDE_CODE_OAUTH_TOKEN": "<your Claude Code token>",
    "ACPX_CLAUDE_INCLUDE_USER_SETTINGS": "1"
  }
}
```

Keep the other settings, set the file's mode to `600`, and start a new session before rerunning setup. Keep only one copy of the token, exclude the file from dotfile sync, and avoid pasting it into support requests.

Claude Code withholds an exported token from child processes, and the crosscheck's Codex MCP registration does not forward it. The settings entry lets each Claude process sign in. The acpx opt-in lets the crosscheck's Claude reviewer load your Claude settings, including plugins and hooks that acpx normally leaves out. On Codex, export `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex if your crosscheck has a Claude reviewer. Codex does not read Claude's settings.

To return to `claude auth login`, remove the two entries and clear any exports you set for them before starting a new session.

## Requirements

| Part | Needs |
|---|---|
| Define (`define-openspec-change`) | macOS or Linux. Node.js 22 or later. The `openspec` CLI on `PATH`: OpenSpec 1.17 or later (tested with 1.17.0 and 2.2.0). `git`, and a git repository with an `openspec/` folder. Claude Code or Codex, signed in. |
| Crosschecks | `acpx` 0.23 or later on `PATH`. At least one reviewer's CLI installed and signed in: `claude`, `codex`, `agy`, or another agent acpx can start. |
| Finishing a define on a branch | `git` with push access to the remote. A signed-in `gh` is optional and opens the pull request after the push. Without it, open the pull request yourself. |
| The `codagent-archon` plugin | Archon, set up as below, with the default database store and the `archon-cli` skill. The Codagent pack from an Archon install or a checkout of this repository. `git`. `jq` on `PATH`: the plugin's wait script needs it, and so does the answer command the review page offers to copy when it can't send. |
| The pack (the run itself) | Archon from the fork, version `0.20.2+codagent.1` or later. Release binaries include Bun for the pack’s script steps. The providers your role bindings name, signed in. `git` with push access to the target repository. The Archon forge plugin for your git host. The `openspec` CLI. |
| Size count on the review page (optional) | `cloc` on the host that runs the workflow. Without it the page says the count is unavailable. |

You don't need both Claude Code and Codex. The crosscheck runs every configured reviewer that is not on your session's CLI, so a second signed-in CLI gives you a review from another vendor.

## Install Archon

The pack needs the [Codagent-AI fork of Archon](https://github.com/Codagent-AI/Archon). On macOS and Linux (x64 and arm64), `codagent:setup` installs its release binary or upgrades an outdated one. Setup leaves an upstream Archon or source checkout in place and reports it. See [The Archon fork](archon-fork.md) for the features the pack uses.

### Run the fork from source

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

Update the fork by pulling `dev`. Setup accepts a source checkout at or above the minimum numeric version and reports an older one for you to update. For a review page, build the web UI with `bun run build:web` in the Archon checkout.

## Set up Archon

For a release binary, setup adds the Claude and Codex providers when their CLIs are on PATH. It adds the GitHub forge and installs the pack at the tag matching the plugin version. If you want to use Pi and its provider is missing, run `archon provider add pi` before binding a role to it. A source checkout supplies its providers from source.

Setup installs and refreshes Archon's user-scope `archon-cli` skill with `archon skill add "$HOME"`. After updating Archon outside setup, including pulling a source checkout, run the same command to refresh the skill. Setup binds the pack’s unbound roles and keeps any bindings you already have. See [Roles and settings](roles-and-settings.md#roles) for the recommendations and the command to change them.

Review pages need `curl` on PATH. If it is missing, setup reports incomplete and gives you the command to install it yourself. The implementation skill starts or reuses `archon serve` when a run will wait at a review page. To manage the server, use the `serve` skill in `codagent-archon`.

## The forge plugin

The pack uses GitHub forge 0.15 or later for pull requests, review threads, and follow-up issues. Setup installs the fork's forge at the running Archon release tag. A fork source checkout supplies the forge from source.

Use `GH_TOKEN`, `GITHUB_TOKEN`, or an authenticated `gh` to give the forge a GitHub credential. Export a token in the shell that starts your coding CLI or configure it in Archon's user environment. The Git credential used to push to `origin` is checked separately.

## How the pack is read

You can [install the pack at a release tag](https://github.com/Codagent-AI/agent-workflows/tree/main/factory-workflows/archon#codagent-workflows-for-archon). To run from a checkout instead, start the run with `workflow try` and pass its pack folder with `--source`. `--project` takes the id or name that `project add` prints:

```bash
archon project add --path /path/to/target
archon workflow try --workflow codagent-implement-change \
  --project <project> --cwd /path/to/target \
  --source /path/to/agent-workflows/factory-workflows/archon \
  --input change_name=<name>
```

The folder is read as it is on disk, edits included, and Archon freezes it when the run starts. A resume refuses a pack that changed since. The `codagent-archon` plugin can also launch from a checkout you name.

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
