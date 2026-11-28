---
title: Introduction
group: Getting Started
order: 1
description: What Agent Workflows is, its core principles, and the three parts it is made of.
---

# Introduction

Agent Workflows is an opinionated toolkit for spec-driven development that just works out of the box. You write each spec with an agent. Then a software factory builds, reviews and tests the change, and hands back a pull request with the key decisions and results highlighted.

## Deterministic workflows

A change goes through three phases: define, build and accept. To define it, you and an agent write a spec by following a pre-defined workflow, one step at a time. To build it, the factory implements and verifies the change through a deterministic sequence of steps of its own. To accept it, you answer the questions on the review page the factory publishes, then send feedback for another round or merge. In no phase does the model decide which steps to follow or which shortcuts to take. Code controls the order of the steps and checks that each step's documents exist before the next one starts.

## Core principles

- **Spec-driven development, with OpenSpec.** Every change starts as an OpenSpec change: a proposal, specs, a design, and a test plan. A spec is not a ticket. You still do the thinking. The tasks are not defined up front, the factory figures out how to break down the work.
- **Archon runs the factory.** Archon is the workflow engine, and the factory is Archon running the Codagent pack. You hand off a finished spec. Archon runs the pack's steps in order, and your agents do the work in each one: they implement the change, test it and fix what the checks find. Then the pack opens a pull request.
- **The factory doesn't interrupt you.** Your work happens at the beginning and the end, not in the middle. You give the factory a well-defined spec, and it records the assumptions and decisions it made for you to review.
- **Humans make the judgment calls.** You review the spec, the agents' decisions and unsettled disagreements, and the results. Agents review the diff and fix CI failures before a person sees the pull request.
- **Claude Code and Codex, on the subscription you already have.** An API key works too, and you don't need both. The factory can also run Pi, or any other agent Archon supports.

## Built on OpenSpec and Archon

Agent Workflows builds on two open-source projects and adds the process that connects them.

**OpenSpec defines what a change is.** It provides:

- the change documents: a proposal, spec deltas, a design and tasks, with a template and instructions for each;
- the project's own context and rules for writing them;
- validation, and archiving a finished change into the living specs.

`openspec init` also installs OpenSpec's own skills for writing a change and applying its tasks. Agent Workflows replaces both: you define the change with an agent, step by step, and the factory builds it without a task list.

**Archon runs the workflows.** It provides:

- YAML workflows whose steps run in a fixed order, with loops, gates and waits for a person's answer;
- an isolated worktree for each run, and resume after a failure;
- Claude Code, Codex and Pi as providers, on your own subscription;
- a record of every run, with its events, transcripts, cost and tokens, and a web console to read it in;
- pull request reads and writes through its forge plugin.

The pack needs two features that only the Codagent-AI fork of Archon has for now. [Setup](setup.md#install-archon) explains them.

**Agent Workflows adds the process.**

- **Define.** The `define-openspec-change` plugin takes you through five steps, in an order code enforces: proposal, specs, design, test plan, and a review of the whole approach. Each step is a conversation with you, and code checks its documents before the next step starts. The test plan is Agent Workflows' own; OpenSpec has none. Agents from other vendors crosscheck the proposal and the approach without editing anything.
- **Build.** The Codagent pack is the workflow Archon runs. It checks the definition, writes a checklist of how each behavior will be verified, and implements the change. An agent reviews the code before the pull request opens and after each fix. An independent agent tests the change in rounds, as a user would. Before the pack asks for your review, it archives the change into the living specs, fixes CI failures and answers pull request comments.
- **Accept.** The review page ranks the agents' decisions and unsettled disagreements, asks the questions only you can answer, and shows the evidence. You send feedback for another round, or merge at the commit you reviewed.

## The three parts

Agent Workflows is three pieces that live in one repository.

| Part | What it is | Where you use it |
|---|---|---|
| `define-openspec-change` | A Claude Code and Codex plugin. It takes you through the five steps of defining a change and has agents from other vendors review it. | In your own session. See [Defining a change](defining-a-change.md). |
| `codagent-archon` | A Claude Code and Codex plugin. It launches the implementation on Archon, follows the run, and brings you its questions. | In your own session. See [Implementing a change](implementing-a-change.md). |
| The Codagent pack | The workflows Archon runs: `codagent-implement-change` and the two definition workflows it includes. | In Archon. You rarely touch it directly. See [Workflow reference](workflow-reference.md). |

The repository root is a plugin marketplace for both CLIs, so you install the two plugins from it. Archon reads the pack from a clone of the repository.

## How they fit

1. **You define the change.** In Claude Code or Codex, you run the define skill. It walks you through the proposal, specs, design, test plan and an approach review. It commits the change's documents.
2. **The factory builds it.** You ask for the change to be implemented. Archon runs the pack's workflow on its own branch in an isolated worktree, and your agents implement the change, check it and test it as a user would. The pack archives the change and opens a pull request. It never merges on its own.
3. **You accept it.** The run publishes a review page and waits. The page lists what needs your call, ranked. You answer its questions and send feedback, which runs another round, or you merge.

## Where to go next

- [Quickstart](quickstart.md): install both plugins and take one small change through all three steps.
- [Setup](setup.md): what each part needs.
- [Glossary](glossary.md): the terms used across these docs.
