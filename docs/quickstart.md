---
title: Quickstart
group: Getting Started
order: 2
description: Set up Codagent, define a small change, implement it with Archon, and review the result.
---

# Quickstart

This page takes a small change from idea to merged pull request. Start with a git repository with an `openspec/` folder, a GitHub remote you can push to, and a signed-in coding CLI.

## 1. Install and run setup

Claude Code and Codex fetch the plugins with `git`, so install it first if it's missing. Setup installs the rest.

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

Approve the installation plan, then review and approve the proposed crosscheck reviewers and role bindings. Setup applies both parts after approval. If only one part has work, setup asks once. The installation plan covers the Codagent fork of Archon, its providers and forge plugin, and the matching pack. Run any sign-in or manual install commands in the report, then rerun setup. See [Setup](setup.md) for requirements and [Roles and settings](roles-and-settings.md#roles) to change a binding.

## 2. Define a small change

Open your session in the repository and start a define. Name the change, and say what you want:

| CLI | Command |
|---|---|
| Claude Code | `/define-openspec-change:define add-dark-mode a dark theme toggle in settings` |
| Codex | `$define add-dark-mode a dark theme toggle in settings` |

Setup prepares the crosscheck reviewer list in `~/.agent-workflows/config.yaml`. Setup detects Claude Code (`claude`), Codex (`codex`), and Antigravity (`agy`). For a cross-vendor review, install and sign in to another one of those CLIs before running setup, or [configure another acpx reviewer](roles-and-settings.md#the-crosscheck-config). See [Crosschecks](crosschecks.md).

Then work through the five steps with the agent: proposal, specs, design, test plan and approach review. The agent can't move on until the step's file is written. At the end the plugin validates the change and commits `openspec/changes/add-dark-mode/`. [Defining a change](defining-a-change.md) has the details.

At the approach review, choose an implementation option to commit the documents and launch Archon in the same session. Choose **Write and stop** to finish the define and launch later.

## 3. Implement it with Archon

If you chose **Write and stop**, launch from the same repository and name the branch that holds the committed change as the base for a new branch. For example, use `main` if that is where you committed it:

| CLI | Command |
|---|---|
| Claude Code | `/codagent-archon:implement-on-archon add-dark-mode starting from main` |
| Codex | `$implement-on-archon add-dark-mode starting from main` |

The skill checks the branch the run will start from, launches the run, waits without using the model, and tells you when it stops. The run builds the change in an Archon worktree and opens a draft pull request. It can take half an hour or more. You can define your next change in the meantime. See [Implementing a change](implementing-a-change.md).

## 4. Review and merge

When the run finishes its work, it publishes a review page and waits. The skill gives you the page's address. Open it, answer the questions on each concern, and choose:

- **Send feedback** runs another round. The agents address your answers and publish a new page.
- **Merge** merges the pull request at the head the page showed.

[Reviewing a run](reviewing-a-run.md) explains the page, its tiers and its buttons. The page is experimental. If it doesn't work for you, answer from Archon's CLI instead, as that page describes.

## If something stops

A run that hits a problem stops and tells you. [Troubleshooting](troubleshooting.md) covers the common ones.
