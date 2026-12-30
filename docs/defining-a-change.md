---
title: Defining a change
group: Guides
order: 1
description: The five steps of a define, how to start and resume one, what is checked before each step advances, and how a define finishes.
---

# Defining a change

| | `plan-quick-change` | `define-full-spec` |
|---|---|---|
| Way to develop | Plan, then implement | Full spec-driven development |
| What you approve | The reviewed proposal | The proposal, specs, design and test plan, one at a time |
| Who works out the details | The agents | You and the agent |
| When it fits | You're comfortable handing over the details | The details matter enough to work through together, or you want to stop after writing the documents |

Quick refers to how much of your time it takes, not how much work the agents do. Both write the change documents and have separate agents review the proposal and the whole approach. You can start with `define-full-spec` and hand over the rest at any step.

A define takes an OpenSpec change from an idea to committed documents in your own Claude Code or Codex session. Install Codagent and run its setup skill before your first define. [Setup](setup.md#install-the-plugins) has the commands for each CLI and the requirements.

## Compared with plan mode in Claude Code

If you've used plan mode, `plan-quick-change` should feel familiar. The difference is what happens before you approve, and what you have to do after.

**Before you approve.** Your agent looks through the code, asks what it needs to know, and writes a proposal. Separate agents review it for gaps, risks and better approaches. You see the version that comes out of that review.

**While it builds.** You can do something else. Your agent finishes the specs, design and test plan, has the whole approach reviewed, and hands it to the factory. Code decides which steps run and in what order, so you don't have to ask for each one or notice when one was skipped.

**When it's ready.** You get a pull request, and [`review-change`](reviewing-a-run.md#review-in-conversation) walks you through what needs your call: decisions the agents made that the spec left open, disagreements they couldn't settle, and anything that failed or couldn't be verified. You send feedback for another round, or merge.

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

## The five steps

| Step | What you write | Reviewed by a crosscheck |
|---|---|---|
| `proposal` | `proposal.md`: why, what changes, high-level approach, scope, and impact | Yes |
| `specs` | One `spec.md` per capability, under `specs/` | No |
| `design` | `design.md`: approach and trade-offs | No |
| `test-plan` | `test-plan.md`: a risk-based plan for testing the change | No |
| `approach-review` | Nothing new. The reviewers read the proposal, specs, design and test plan together. | Yes |

The server determines the order in both modes. In interactive mode, you work through the steps with your agent. The agent asks for the next step with a tool called `next_step`, and the tool returns the next prompt in the same conversation. Nothing restarts.

All files go in `openspec/changes/<name>/`. A define leaves out `tasks.md`, so OpenSpec apply reports the change as blocked. The [Archon pack](implementing-a-change.md) implements the defined change.

## Start a define

Use `define-full-spec` for a change you want to work through step by step. Ask to plan or change behavior in an OpenSpec repository to have the agent start `plan-quick-change`, or start the skill directly. Tell the agent if you want a plan only or if you want it to edit the code directly. Starting or resuming requires OpenSpec 1.17 or later (tested with 1.17.0 and 2.4.1).

| Mode | Claude Code | Codex |
|---|---|---|
| Interactive | `/define-openspec-change:define-full-spec [what you want]` | `$define-full-spec [what you want]` |
| Quick | `/define-openspec-change:plan-quick-change [what you want]` | `$plan-quick-change [what you want]` |

You don't need to name the change. The agent names it from what you want, without asking. If you'd rather choose the name, include it in your request. To [resume a define](#resume-a-define) in a new session, give its name or say which change you mean. A name uses lowercase letters, digits and hyphens, and starts with a letter or digit, for example `add-dark-mode`.

The first `next_step` creates the change with `openspec new change`. It refuses to start over a change folder that exists without a state file, so pick another name if the folder is already there. It also refuses outside a git repository.

The session you start is the lead. You choose its CLI, model and effort as usual. The plugin never launches or switches the lead, and the same model works all five steps.

## Plan, then implement

You can hand over an interactive define at any step. Ask the agent to take over the rest, or start `plan-quick-change` for that change. The current step resumes in quick mode, and the rest of the define and its launch follow quick mode. Your earlier approvals and decisions still stand, including those you made in the current step. If you hand over during the proposal step, the agent asks for confirmation unless you already approved the version that stands after review. An approved draft left unchanged by review counts. A later handover needs no proposal confirmation. The agent tells you what is left and whether it can launch implementation, then proceeds. The agent reuses available findings from a crosscheck that finished for the current step with at least one successful reviewer. When a revised proposal has a review pending, the agent runs a new crosscheck before asking for confirmation.

For a new quick define, the agent checks the conversation and repository first and asks only for missing details about the desired outcome. After the proposal review, the agent shows you the reviewed proposal and waits for your confirmation. The agent explains what approval starts and whether it can launch Archon. You can approve and hand over the rest, approve and work through it together if the change has specs, or ask for edits. After a handover the agent completes the remaining steps without further approvals unless it hits a problem that needs you. If you choose to work together, you start at specs with the reviewed proposal already approved. It runs both crosschecks and records why it declined any findings in the design. For a refactor or another change without behavior to specify, quick define skips the specs step and still runs both crosschecks. Its test plan allows live runs only at your request.

Apart from the initial questions and your confirmation of the proposal, the agent pauses only for an unresolved request it cannot fulfill as asked, permanent data loss, unavoidable breakage of an existing feature you did not mention, a prerequisite only you can provide, or a material architecture change. Examples of material changes include adding a service or required installation, moving responsibility between separately shipped components, changing a shared mechanism, breaking an existing public interface or saved format, or widening permissions. If the confirmed proposal makes the change impossible, the agent also stops to ask. The define continues in quick mode after you answer.

At the end, the agent commits the documents on a new branch named for the change, restores your checkout, and starts [implementation on Archon](implementing-a-change.md) on that branch. The pull request targets the default branch. If the launch is unavailable, the agent reports the reason and the branch holding the local commit. In a repository without an initial commit, it uses the current branch for the local commit. Its summary includes decisions, declined findings, reviewer failures, any testing gaps and planned live runs, and choices you might want to revisit.

## Switch after an interactive proposal review

After a successful proposal review in `define-full-spec`, the agent offers to continue step by step, hand over the rest, or make changes first. If you hand over, the agent applies the updates you approved and starts quick mode at specs. The offer explains what starts and whether implementation can launch. If you've already said how you want to continue, the agent follows that choice.

## What is checked before a step advances

A step is done when its file has content, not only when it exists.

| Step | Done when |
|---|---|
| `proposal` | `openspec status` says the proposal is done, and `proposal.md` is not empty |
| `specs` | `openspec status` says specs are done, at least one `spec.md` has content, and strict validation passes |
| `design` | `openspec status` says design is done, and `design.md` is not empty |
| `test-plan` | `test-plan.md` is not empty. It is not an OpenSpec artifact, so only the file is checked. |
| `approach-review` | Nothing to check |

When a step check fails, `next_step` reports what is missing or shows the validation output.

`next_step` also refuses while a crosscheck is running. Collect the crosscheck or cancel it first. See [Crosschecks](crosschecks.md).

## Resume a define

Progress is saved in `.define-openspec-change.json` in the change folder. To pick up a define in a new session, on either CLI, start it again with the same name. The agent gets the current step and a list of the completed steps with their files. A define one CLI started can be resumed on the other. An ordinary resume keeps the saved mode. To hand over an interactive define from a new session, use `plan-quick-change` with the change name. Quick mode continues across later sessions, and the saved progress records where the handover happened.

If only one define is in progress, the agent can leave the name out of later calls. With two in progress it must give the name.

A finished define can't be restarted. The call is refused and gives the completion time.

## How a define finishes

In interactive mode, at the end of `approach-review`, the agent asks how to proceed when it asks you to approve any review updates. If there are no updates, it asks only how to proceed. An applicable preference in your saved instructions or memory answers the proceed question. You still approve any updates. With no commit, no `origin`, or no codagent-archon implementation skill loaded, the agent uses **Write and stop**.

| Checkout | Choice | What happens |
|---|---|---|
| Default branch, detached HEAD, or unknown default branch | **Implement on a new branch** (recommended) | The plugin commits the documents on a new branch from your current commit. Your checkout returns to its original branch or commit, and Git restores the change folder to its original contents or removes it if it was absent. |
| Feature branch | **Implement on a new branch off this one** (recommended) | The plugin commits on your current branch and leaves it checked out. The run starts a new branch from it. The launch asks whether the pull request targets this branch or the default branch, and a pull request to the default branch carries any commits that have yet to reach it. |
| Feature branch | **Implement on this branch** | The plugin commits on your branch and detaches your checkout at that commit, keeping your files, index and other work. Switch back to the branch after the run. If launch stops before the run starts, the agent switches back for you. Without an open pull request for the branch, the launch asks which branch it targets. |
| Any checkout | **Write and stop** | The plugin commits in your current checkout. On a feature branch with a known default branch and an `origin`, it pushes and uses a signed-in `gh` to open a PR titled `Define OpenSpec change <name>`. If `gh` is unavailable or fails, the branch stays pushed and the result tells you to open the PR. The default branch, detached HEAD, and an unknown default branch get a local commit. |

The new branch takes the change name or the first free numbered name, such as `add-dark-mode-2`. The offer shows the exact name. For every implement choice, the agent launches [the Archon implementation](implementing-a-change.md) in the same session. The run pushes and opens the PR. **Implement on this branch** reuses an open PR for that branch, keeps its title and marks it draft. A new implementation branch leaves the original branch's PR alone.

Before committing, the plugin runs `openspec validate --type change <name> --strict --no-interactive` and checks every step's artifact. It marks the state file complete and commits only `openspec/changes/<name>/`, with the message `chore: add change documents for <name>`. The result lists up to ten paths with unrelated work and a count of the rest. A change folder with merge conflicts is refused before anything is staged. If a commit fails, the state file and staged entries are restored so the finish can be retried. A failed write-and-stop push or PR creation is reported once.

## Skills

| Skill | Claude Code | Codex | Who starts it |
|---|---|---|---|
| `define-full-spec` | `/define-openspec-change:define-full-spec` | `$define-full-spec` | You or the agent when you ask to define a change |
| `plan-quick-change` | `/define-openspec-change:plan-quick-change` | `$plan-quick-change` | You or the agent for a behavior change you delegate |
| `crosscheck` | `/define-openspec-change:crosscheck` | `$crosscheck` | You |

The agent can use `ask-questions` during a define to put the recommended option first in multiple-choice questions about requirements or design and mark the other options as simpler or more complex when they differ. The proposal, specs, design, and test-plan prompts each include a step file that explains their process.

`openspec init` also installs OpenSpec's own skills, such as `openspec-propose` and `openspec-apply-change`. A define doesn't use them. Its steps write the change using artifact guidance from the OpenSpec CLI, and the Archon pack builds it without a task list.

## Logs

The plugin logs to `$TMPDIR/define-openspec-change-<uid>/`, outside the repository. [Troubleshooting](troubleshooting.md) covers the common problems.
