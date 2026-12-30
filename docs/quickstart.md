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

Setup also picks the agents that review your plans, from the CLIs you have: Claude Code (`claude`), Codex (`codex`) and Antigravity (`agy`). For reviews from another vendor, install and sign in to a second one before you run setup, or [configure another reviewer](roles-and-settings.md#the-crosscheck-config).

## 2. Plan a small change

Open a session in your repository and say what you want, the way you'd explain it to a colleague:

```text
/define-openspec-change:plan-quick-change The app is hard to read at night. Add a dark theme
people can turn on in settings, and remember their choice the next time they open it.
```

In Codex, start with `$plan-quick-change` instead. You can also give it a link to an issue, or run it partway through a conversation and tell it to plan what you just discussed.

Then:

1. **Answer a few questions.** The agent reads the code first and asks only what it can't work out. If it already has what it needs, it goes straight to the plan.
2. **Read the plan.** The agent writes a proposal, has other agents review it, and shows you the result.
3. **Change it or approve it.** Say what you'd change in your own words, as many times as you like. When it's right, approve it.

You don't need to name the change. The agent does that.

To work through each step together instead, use `define-full-spec`. [Defining a change](defining-a-change.md) covers both.

## 3. Let it build

Approving starts the rest. The agent finishes the specs, design and test plan, then launches the factory, which builds and tests the change on its own branch and opens a pull request. A small change often takes about an hour. Your checkout is free in the meantime, so you can plan the next change.

## 4. Review and merge

The agent tells you when the change is ready. In the same session, run:

| CLI | Command |
|---|---|
| Claude Code | `/codagent-archon:review-change` |
| Codex | `$review-change` |

It says whether it would merge, and walks you through what needs your call, with a recommendation for each. You can answer with a letter or a few words. Then it either sends your feedback for another round or, with your yes, merges the pull request.

From a different session, add the change's name or the pull request. To look at the screenshots yourself, open the experimental review page the agent links to. [Reviewing a run](reviewing-a-run.md) covers both.

## If something stops

A run that hits a problem stops and tells you. [Troubleshooting](troubleshooting.md) covers the common ones.

If the agent couldn't launch the factory, it tells you why and which branch holds the plan. Fix the problem, then ask it to [implement the change](implementing-a-change.md).
