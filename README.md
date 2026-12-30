# agent-workflows

**Spec-driven development and a software factory for Claude Code and Codex, ready to use out of the box.**

If you've used plan mode, you already know how to start. Tell your agent what you want, answer a few questions, and approve a reviewed plan with `plan-quick-change`.

Agent Workflows takes it from there. Agents write the specs, design and test plan, and build the change. Separate agents review the code and test the change as a user would. You get a pull request, and `review-change` walks you through the decisions and results that need your attention.

You decide what to build. Go do something else while it builds. Come back to decide whether to ship it.

Want to work through the details yourself? Use `define-full-spec` to shape the proposal, specs, design and test plan with your agent before the factory builds it.

[Get started](docs/quickstart.md) · [Compare with plan mode](#compared-with-plan-mode-in-claude-code)

> **Agent Workflows is in preview.** The full define, build and accept loop works on Claude Code and Codex, on macOS and Linux, and its own changes are built with it. Expect breaking changes before 1.0, such as workflow names and settings files. The review page is experimental: expect it to change more than the rest. At least while it's in preview, it runs on the [Codagent fork of Archon](docs/archon-fork.md).

## Compared with plan mode in Claude Code

If you've used plan mode, `plan-quick-change` should feel familiar. The difference is what happens before you approve, and what you have to do after.

**Before you approve.** Your agent looks through the code, asks what it needs to know, and writes a proposal. Separate agents review it for gaps, risks and better approaches. You see the version that comes out of that review.

**While it builds.** You can do something else. Your agent finishes the specs, design and test plan, has the whole approach reviewed, and hands it to the factory. Code decides which steps run and in what order, so you don't have to ask for each one or notice when one was skipped.

**When it's ready.** You get a pull request, and [`review-change`](docs/reviewing-a-run.md#review-in-conversation) walks you through what needs your call: decisions the agents made that the spec left open, disagreements they couldn't settle, and anything that failed or couldn't be verified. You send feedback for another round, or merge.

A check means it happens by default, without you asking for it or configuring it.

| By default | Claude Code plan mode | `plan-quick-change` |
|---|:---:|:---:|
| **Plan** | | |
| Asks questions, writes a plan, and waits for your approval | ✅ | ✅ |
| Separate agents review the plan before you approve it | ❌ | ✅ |
| Writes a test plan, and specs for any behavior change | ❌ | ✅ |
| Keeps the specs in the repository for future changes | ❌ | ✅ |
| **Build** | | |
| Lets you steer while it builds | ✅ | ❌ |
| Follows a fixed sequence of build and verification steps | ❌ | ✅ |
| Checks each specified behavior and records the evidence | ❌ | ✅ |
| Separate agent reviews the code, and each finding is fixed or answered | ❌ | ✅ |
| Separate agent tests the change as a user would | ❌ | ✅ |
| Opens a pull request, then works through CI failures and review comments | ❌ | ✅ |
| **Review** | | |
| Logs the agents' decisions and unsettled disagreements | ❌ | ✅ |
| Ranks what needs your call and walks you through it | ❌ | ✅ |

Claude Code can do several of these when you ask or configure it, such as `/code-review` and pull requests.

## Deterministic workflows

A change goes through three phases: define, build and accept. To define it, you approve a reviewed proposal and let your agent finish the spec, or work through each step together. Code sets the order of the steps either way. To build it, the factory implements and verifies the change through a deterministic sequence of steps of its own. To accept it, you review the result in conversation with the `review-change` skill, which walks you through what needs your call, then send feedback for another round or merge.

## Core principles

- **Spec-driven development, with OpenSpec.** Every change starts as an OpenSpec change: a proposal, specs, a design, and a test plan. A spec is not a ticket. You still do the thinking. The tasks are not defined up front, the factory figures out how to break down the work.
- **Archon runs the factory.** Archon is the workflow engine, and the factory is Archon running the Codagent pack. It starts from a finished spec. Archon runs the pack's steps in order, and your agents do the work in each one: they implement the change, test it and fix what the checks find. Then the pack opens a pull request.
- **The factory doesn't interrupt you.** Your work happens at the beginning and the end, not in the middle. The factory starts from a well-defined spec, and it records the assumptions and decisions it made for you to review.
- **Humans make the judgment calls.** You approve what to build, decide how much of the spec to work through yourself, and review the results, including the decisions agents made and the disagreements they couldn't settle. Agents review the diff and fix CI failures before a person sees the pull request.
- **Claude Code and Codex, on the subscription you already have.** An API key works too, and you don't need both. The factory can also run Pi, or any other agent Archon supports.

## Built on OpenSpec and Archon

Agent Workflows builds on two open-source projects and adds the process that connects them.

### OpenSpec

OpenSpec specifies a set of requirement changes:

- the change documents: a proposal, spec deltas, a design and tasks, with a template and instructions for each;
- validation, and archiving a finished change into the living specs.

Agent Workflows adds:

- **A guided workflow to define the change.** The `define-openspec-change` plugin takes you through five steps, in an order code enforces: proposal, specs, design, test plan, and a review of the whole approach. Work through each step with the agent or approve the reviewed proposal and hand over the rest. Code checks the documents before the next step starts.
- **A test plan for each change.** OpenSpec has none.
- **Crosschecks.** Separate agents, from other vendors if you configure them, review the proposal and the approach.
- **No task list.** The factory plans the work itself, in place of OpenSpec's tasks and apply.
- **An archive step at the end of a full build,** which moves the finished change into the living specs. If it fails, the review page flags it.

### Archon

Archon provides governed execution of workflows:

- YAML workflows whose steps run in a fixed order, with loops, gates and waits for a person's answer;
- Claude Code, Codex and Pi as providers, on your own subscription;
- a record of every run, with its events, transcripts, cost and tokens, and a web console to read it in;
- pull request reads and writes through its forge plugin.

The pack needs features that only the Codagent-AI fork of Archon has for now. [The Archon fork](docs/archon-fork.md) lists them.

Agent Workflows adds:

- **The Codagent pack,** the workflow Archon runs to build a change. It checks the definition, writes a checklist of how each behavior will be verified, and implements the change. An agent reviews the code before the pull request opens and after each fix. An independent agent tests the change in rounds, as a user would. Before the pack asks for your review, it fixes CI failures and answers pull request comments.
- **The `codagent-archon` plugin.** It launches a run from your own session, follows it, and tells you when it's ready for review.
- **Review in conversation.** The plugin's `review-change` skill gives you a second opinion on the finished change and walks you through the decisions and disagreements that need your call. You send feedback for another round, or merge.
- **The review page (experimental).** It shows the same ranked items on a web page, with the screenshots and command output behind them. You can answer there instead.
- **Less than half the cost of Archon's built-in workflow.** On mid-tier models, a pack run cost $4.41 against $10.64, at a similar score (83.3 against 84.4 of 100), in [Factory Bench's 2026-11-26 comparison](https://github.com/Codagent-AI/factory-bench/tree/main/comparisons/2026-11-26). Costs are API-price estimates.

## Documentation

- [Introduction](docs/introduction.md)
- [Quickstart](docs/quickstart.md): set up Codagent and take one small change from definition to merge
- [Setup](docs/setup.md): requirements, Archon and its fork
- [Defining a change](docs/defining-a-change.md)
- [Crosschecks](docs/crosschecks.md)
- [Implementing a change](docs/implementing-a-change.md)
- [Reviewing a run](docs/reviewing-a-run.md)
- [Roles and settings](docs/roles-and-settings.md)
- [Workflow reference](docs/workflow-reference.md)
- [Glossary](docs/glossary.md)
- [The Archon fork](docs/archon-fork.md): what the fork changes, and which changes the pack needs
- [Troubleshooting](docs/troubleshooting.md)
- [Development](docs/development.md)
- [Coming from Agent Runner](docs/coming-from-agent-runner.md)

## Layout

Human workflows are plugins where you and an agent work together in your own session. Factory workflows are workflows an agent runs without a person.

Top-level folders are named by purpose. The folders under them are named by what they depend on.

| Folder | What it holds |
|---|---|
| [`human-workflows/codagent/`](human-workflows/codagent/) | `codagent`, the setup plugin for the other plugins, tools, and the Archon pack |
| [`human-workflows/openspec/`](human-workflows/openspec/) | `define-openspec-change`, a Claude Code and Codex plugin for defining an OpenSpec change and running independent reviews through acpx |
| [`human-workflows/archon/`](human-workflows/archon/) | `codagent-archon`, a Claude Code and Codex plugin that runs the factory workflows on Archon from your own session and supports conversational review |
| [`factory-workflows/archon/`](factory-workflows/archon/) | Codagent's factory workflows for the Archon engine |
| [`openspec/`](openspec/) | The OpenSpec changes for every project in this repository |
| [`docs/`](docs/) | The user docs |
| [`scripts/`](scripts/) | Repository scripts: the release tooling (the version sync and the release script, with one `VERSION` file for the whole repository) and the docs sync to codagent.dev |

The repository root is also a plugin marketplace for both CLIs:

- `.claude-plugin/marketplace.json` for Claude Code
- `.agents/plugins/marketplace.json` for Codex

## Install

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

[Quickstart](docs/quickstart.md) takes you from setup through your first change.

## License

MIT. See [LICENSE](LICENSE).
