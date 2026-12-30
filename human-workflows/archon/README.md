# codagent-archon

A Claude Code and Codex plugin for running the Codagent pack's Archon workflows from your own session. Give your agent a committed OpenSpec change name, an issue URL, `#N` or a maintenance request in text. It launches `Codagent-AI/codagent:implement-change` for a defined change or `Codagent-AI/codagent:implement-maintenance` for an issue or text, then follows the run until it waits for your review or ends. A run doesn't pause mid-build to ask you questions. If it hits a blocker only a person can resolve, it stops, and the plugin brings you the question. Answering usually means updating the change and starting a new run. When the build finishes, the run waits for your review, and `review-change` takes you through it in conversation.

## Requirements

- Archon and its user-scope `archon-cli` skill, which [Codagent setup](../../docs/setup.md#set-up-archon) installs.
- What the pack needs to run, listed in [Setup](../../docs/setup.md#requirements): Archon from the fork with its database store, the providers your role bindings name, signed in, `git` with push access to the target repository, the forge plugin for your git host, and the `openspec` CLI.
- The [Codagent pack](../../factory-workflows/archon/README.md), installed in Archon or available from a local checkout.
- `jq` and `curl` on `PATH`. The `serve` skill manages the review page server.

## Install

From GitHub:

```sh
# Claude Code
claude plugin marketplace add Codagent-AI/agent-workflows
claude plugin install codagent-archon@agent-workflows

# Codex
codex plugin marketplace add Codagent-AI/agent-workflows
codex plugin add codagent-archon@agent-workflows
```

## Use

| CLI | Implement a change | Review the result |
|---|---|---|
| Claude Code | `/codagent-archon:implement-on-archon <target>`, or ask to implement the change with Archon | `/codagent-archon:review-change <change, issue, PR or run ID>` |
| Codex | `$implement-on-archon <target>`, or ask to implement the change with Archon | `$review-change <change, issue, PR or run ID>` |

The change must be committed under `openspec/changes/<name>/` in the repository you run it from. The run builds it on its own branch in an Archon worktree, opens a pull request, and never merges unless you choose Merge.

When the run waits for your review, the skill stops following. Ask `review-change` to walk you through the round with its own recommendations. Its last question tells you what your choice will send. Once your decisions settle the answer, the agent sends it, tells you what it sent, and follows the run to its next round or outcome. You can also answer on the review page, which is experimental. Tell the agent when you have.

## Documentation

- [Implementing a change](../../docs/implementing-a-change.md)
- [Reviewing a run](../../docs/reviewing-a-run.md)
- [Setup](../../docs/setup.md)

Rules for changing this plugin are in [AGENTS.md](AGENTS.md).

Issue and text requests can start without an OpenSpec project. Triage proceeds when it can define a
verifiable outcome within the scope of maintenance. If it stops, the skill reports why. Update the
issue or request and launch again. An issue uses the same item and default branch each time.
