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

## 2. Plan a small change

Open your session in the repository and start a define. Name the change, and say what you want:

| CLI | Command |
|---|---|
| Claude Code | `/define-openspec-change:plan-quick-change add-dark-mode a dark theme toggle in settings` |
| Codex | `$plan-quick-change add-dark-mode a dark theme toggle in settings` |

Setup prepares the crosscheck reviewer list in `~/.agent-workflows/config.yaml`. Setup detects Claude Code (`claude`), Codex (`codex`), and Antigravity (`agy`). For a cross-vendor review, install and sign in to another one of those CLIs before running setup, or [configure another acpx reviewer](roles-and-settings.md#the-crosscheck-config). See [Crosschecks](crosschecks.md).

The agent writes and reviews a proposal, then shows you the plan and what approval starts. Approve and hand over to have the agent finish the documents, commit them, and launch Archon if available. To work through each step together, choose that in the approval or start with `define-full-spec`. [Defining a change](defining-a-change.md) has the details.

## 3. Launch manually if the define stopped after writing

If you chose **Write and stop** or the quick plan could not launch, use the branch holding the committed change as the base for a new branch once Archon is available. For example, use `main` if that is where the documents were committed:

| CLI | Command |
|---|---|
| Claude Code | `/codagent-archon:implement-on-archon add-dark-mode starting from main` |
| Codex | `$implement-on-archon add-dark-mode starting from main` |

The skill checks the branch the run will start from, launches the run, waits without using the model, and tells you when it stops. The run builds the change in an Archon worktree and opens a draft pull request. It can take half an hour or more. You can define your next change in the meantime. See [Implementing a change](implementing-a-change.md).

## 4. Review and merge

When the run finishes its work, it waits for your review, and the agent tells you. Review the change in conversation:

| CLI | Command |
|---|---|
| Claude Code | `/codagent-archon:review-change add-dark-mode` |
| Codex | `$review-change add-dark-mode` |

The skill says whether it would merge or run another round, and walks you through the items that need your call with its own recommendations. Once you've decided, it sends your answer:

- **Feedback** runs another round. The agents address your answers, and the run waits for your review again.
- **Merge** merges the pull request at the head you reviewed. The skill needs your yes first.

The agent also gives you the address of a review page, which shows the same items with their screenshots and command output. The page is experimental. [Reviewing a run](reviewing-a-run.md) covers both.

## If something stops

A run that hits a problem stops and tells you. [Troubleshooting](troubleshooting.md) covers the common ones.
