---
title: Introduction
group: Getting Started
order: 1
description: What Agent Workflows is, its core principles, and the three parts it is made of.
---

# Introduction

**Spec-driven development and a software factory for Claude Code and Codex, ready to use out of the box.**

If you've used plan mode, you already know how to start. Tell your agent what you want, answer a few questions, and approve a reviewed plan with `plan-quick-change`.

Agent Workflows takes it from there. Agents write the specs, design and test plan, and build the change. Separate agents review the code and test the change as a user would. You get a pull request, and `review-change` walks you through the decisions and results that need your attention.

You decide what to build. Go do something else while it builds. Come back to decide whether to ship it.

Want to work through the details yourself? Use `define-full-spec` to shape the proposal, specs, design and test plan with your agent before the factory builds it.

[Get started](quickstart.md) · [Compare with plan mode](https://github.com/Codagent-AI/agent-workflows#compared-with-plan-mode-in-claude-code)

> **Agent Workflows is in preview.** The full define, build and accept loop works on Claude Code and Codex, on macOS and Linux, and its own changes are built with it. Expect breaking changes before 1.0, such as workflow names and settings files. The review page is experimental: expect it to change more than the rest. At least while it's in preview, it runs on the [Codagent fork of Archon](archon-fork.md).

## Deterministic workflows

A change goes through three phases: define, build and accept. To define it, you approve a reviewed proposal and let your agent finish the spec, or work through each step together. Code sets the order of the steps either way. To build it, the factory implements and verifies the change through a deterministic sequence of steps of its own. To accept it, you review the result in conversation with the `review-change` skill, which walks you through what needs your call, then send feedback for another round or merge.

## Core principles

- **Spec-driven development, with OpenSpec.** Every change starts as an OpenSpec change: a proposal, specs, a design, and a test plan. A spec is not a ticket. You still do the thinking. The tasks are not defined up front, the factory figures out how to break down the work.
- **Archon runs the factory.** Archon is the workflow engine, and the factory is Archon running the Codagent pack. It starts from a finished spec. Archon runs the pack's steps in order, and your agents do the work in each one: they implement the change, test it and fix what the checks find. Then the pack opens a pull request.
- **The factory doesn't interrupt you.** Your work happens at the beginning and the end, not in the middle. The factory starts from a well-defined spec, and it records the assumptions and decisions it made for you to review.
- **Humans make the judgment calls.** You approve what to build, decide how much of the spec to work through yourself, and review the results, including the decisions agents made and the disagreements they couldn't settle. Agents review the diff and fix CI failures before a person sees the pull request.
- **Claude Code and Codex, on the subscription you already have.** An API key works too, and you don't need both. The factory can also run Pi, or any other agent Archon supports.

## The three parts

Agent Workflows is three pieces that live in one repository.

| Part | What it is | Where you use it |
|---|---|---|
| `define-openspec-change` | A Claude Code and Codex plugin. Use it to approve a plan and hand over implementation, or work with the agent through each step. Crosschecks provide independent review. | In your own session. See [Defining a change](defining-a-change.md). |
| `codagent-archon` | A Claude Code and Codex plugin. It launches the implementation on Archon, follows the run, and reviews the result with you in conversation. | In your own session. See [Implementing a change](implementing-a-change.md). |
| The Codagent pack | The workflows Archon runs: `codagent-implement-change` and the two definition workflows it includes. | In Archon. You rarely touch it directly. See [Workflow reference](workflow-reference.md). |

The repository root is a plugin marketplace for both CLIs, so you install the two plugins from it. Archon can read the workflow pack from an install at a release tag or from a checkout of the repository.

## How they fit

1. **You define the change.** In Claude Code or Codex, use `plan-quick-change` to approve a plan and hand over the work, or `define-full-spec` to work through the proposal, specs, design, test plan and approach review together. The plugin commits the change documents.
2. **The factory builds it.** You ask for the change to be implemented. Archon runs the pack's workflow on its own branch in an isolated worktree, and your agents implement the change, check it and test it as a user would. The pack archives the change and opens a pull request. It never merges on its own.
3. **You accept it.** The run ranks what needs your call and waits. Ask your agent to review the change with `review-change`. It walks you through the items with its own recommendations, then sends your feedback, which runs another round, or merges. An experimental [review page](reviewing-a-run.md#the-review-page) shows the same items.

## Where to go next

- [Quickstart](quickstart.md): set up Codagent and take one small change through all three steps.
- [Setup](setup.md): what each part needs.
- [Glossary](glossary.md): the terms used across these docs.
- [The Archon fork](archon-fork.md): what the fork of Archon changes, and which changes the pack needs.
