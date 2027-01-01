# define-openspec-change

A Claude Code and Codex plugin that defines an OpenSpec change in your own session. It takes the change through five steps: proposal, specs, design, test-plan, and approach-review. A batch of independent reviewers, run through acpx, checks the proposal and the finished approach. At the end the plugin validates the change and commits its documents.

## Requirements

- macOS or Linux.
- Node.js 22 or later and the `openspec` CLI on `PATH`: OpenSpec 1.17 or later (tested with 1.17.0 and 2.4.1).
- A git repository with an `openspec/` folder. For **Write and stop** on a feature branch, Git push access to `origin` lets define push the branch. A signed-in `gh` lets it open a pull request.
- acpx 0.23 or later on `PATH` and at least one configured reviewer. Sign in to the agents you use, such as `claude`, `codex` and `agy`.

[Setup](../../docs/setup.md#requirements) has the details.

## Install

From GitHub, with no clone:

```sh
# Claude Code
claude plugin marketplace add Codagent-AI/agent-workflows
claude plugin install define-openspec-change@agent-workflows

# Codex
codex plugin marketplace add Codagent-AI/agent-workflows
codex plugin add define-openspec-change@agent-workflows
```

## Use

Use `plan-quick-change` for plan mode with OpenSpec. Approve the reviewed proposal, then let the agent finish the documents and launch implementation. Use `define-full-spec` for full spec-driven development, where you approve each step and choose how to finish.

In Claude Code, proposal approval uses the plan sidebar. Start gives the approval described on the last line and continues the define. Leave a line comment to request an edit or ask a question. Edits stay in the sidebar until you approve, then go into `proposal.md`. The sidebar needs fullscreen mode, at least 110 terminal columns when the session starts, and an account with the feature. Claude Code closes the sidebar after you press Start. Use `/plan open` to reopen it, or ask to see the proposal in chat. In Codex, the proposal appears in chat.

| Mode | Claude Code | Codex |
|---|---|---|
| Interactive | `/define-openspec-change:define-full-spec [what you want]` | `$define-full-spec [what you want]` |
| Quick | `/define-openspec-change:plan-quick-change [what you want]` | `$plan-quick-change [what you want]` |

Say what you want in a sentence or two, or point at an issue. The agent names the change. To pick up a define in a new session, on either CLI, start it again with the same name. An ordinary resume keeps the saved mode. To hand over the rest of an interactive define, ask your agent to take over or start `plan-quick-change` for that change. It resumes the current step in quick mode and keeps your earlier decisions.

Quick mode completes both reviews and waits for you to confirm the reviewed proposal before continuing without further approvals. At proposal approval, you can switch to the full process if there are specs. After the interactive proposal review, you can also hand over and start quick mode at specs. When you hand over a review step, it reuses available findings from a crosscheck that finished for that step with at least one successful reviewer. A pending review of a revised proposal still gets its own crosscheck. It uses a new branch for the documents and the Archon run. Your checkout returns to its starting branch or commit. If launch is unavailable, the documents stay committed locally.

In interactive mode, at the end of approach review, choose to implement with codagent-archon in the same session or choose **Write and stop**. With **Write and stop**, the define only commits locally on the branch it identifies as the default. It pushes a feature branch when `origin` and a known default branch are available, then tries to open a pull request with `gh`. For an implement choice, the run pushes and opens the pull request.

The define uses the local `origin/HEAD` when present. If the remote default branch changed, a stale `origin/HEAD` can cause **Write and stop** to push the new default branch. Refresh that ref with `git remote set-head origin --auto` before finishing.

## Documentation

- [Defining a change](../../docs/defining-a-change.md): the steps, resuming, and how a define finishes
- [Crosschecks](../../docs/crosschecks.md): the reviewers, and running one at any time
- [Roles and settings](../../docs/roles-and-settings.md#the-crosscheck-config): the crosscheck config file
- [Setup](../../docs/setup.md)
- [Troubleshooting](../../docs/troubleshooting.md)

Rules for changing this plugin are in [AGENTS.md](AGENTS.md).
