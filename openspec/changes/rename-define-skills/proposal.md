# Proposal

This change is for the define-openspec-change plugin in `human-workflows/openspec/`, and the docs that present it. It also renames one skill of the codagent-archon plugin in `human-workflows/archon/`.

## Why

A person who opens the plugin should see the two ways they already develop with an agent, and know at once which one to start:

- **Plan, then implement.** The agent may ask a few questions, makes a plan, and you approve it. Then the agent does the rest. This is what people do with their CLI's plan mode. Here the plan is an OpenSpec proposal, and approving it has the agent write the rest of the change and hand it to the factory to build.
- **Full spec-driven development.** You work through the proposal, specs, design and test plan with the agent and approve each one.

The skill names hide this. `define` and `quick-define` read as one activity at two speeds, and both names stop at the definition, although `quick-define` goes on to launch the implementation. The person has to learn what "define" means here before they can choose.

The approval in the quick path has the same gap. The `confirm-quick-proposal` change makes the agent show the reviewed proposal and wait for the person. It does not have the agent say what a yes starts. A person can think they are approving a document, when they are also starting the specs, design, test plan, a branch, an Archon run and a pull request, with no further approval. In plan mode, everyone knows that approving the plan starts the work.

The skill that takes a person through the finished result, `review-run`, is named after the machinery. What the person reviews is their change.

Now is the cheapest time to rename. `quick-define` and `review-run` have not been in a published release, so only `define` breaks for people who installed one.

## What Changes

- **BREAKING**: the `quick-define` skill becomes `plan-quick-change`. It is presented as plan mode with OpenSpec: a few questions if needed, a reviewed plan, your approval, then the implementation.
- **BREAKING**: the `define` skill becomes `define-full-spec`. It is presented as full, interactive spec-driven development.
- **BREAKING**: the `review-run` skill becomes `review-change`. What it does and what it accepts stay the same.
- The old names stop working. There are no aliases.
- When the agent asks for the approval of the reviewed proposal, it says what a yes starts: it writes the specs, design and test plan, has them reviewed, commits them on a new branch, and launches the implementation on Archon, which opens a pull request. It says that it will not ask for another approval before the pull request is ready for review, and stops only for a problem that needs the person. For a change with no specs, it leaves the specs out. When the repository has no commit or no `origin`, or the `implement-on-archon` skill is not available, it says instead that a yes writes and commits the documents locally and starts no implementation.
- The approval gives the person lettered options: **A**, approve and let the agent take it from there, always first and marked as recommended; **B**, approve the proposal and work through the rest together; **C**, ask for changes. With B, the define switches to interactive mode and goes on at the specs step, with the approved proposal and its finished review kept. From there it runs like any `define-full-spec` define, with an approval at each step and the choice of how to finish. The agent does not offer B for a change with no specs, because an interactive define needs at least one.
- In interactive mode, the end of the proposal review makes the matching offer, in the same message that asks the person to approve the review's updates, or on its own when there are none: **A**, continue step by step, first and marked as recommended because the person chose this mode; **B**, let the agent take it from there, with what that starts; **C**, ask for changes. B hands the define over, as the person can already ask for in words. It is offered only when at least one reviewer succeeded.
- When a define is handed over to the agent and no approval of the proposal is due, the agent says once what it will still write and launch, and goes on without waiting. This holds however the define was handed over, a new session included.
- The skill descriptions, which agents use to choose a skill, follow the new framing. A request to plan a behavior change in a repository with an `openspec/` folder now also starts `plan-quick-change`. The rule for unclear cases stays: when the agent cannot tell which skill fits, for example for a large or vague change, it asks. A request to plan without implementing does not start `plan-quick-change`. `define-full-spec` can stop once the documents are written.
- The spec for handovers says when a finished proposal review is not reused: the approach was replaced, the person asked for another review, the review of a revision is pending, or it is unclear whether its findings were handled. The agent's instructions already say so. The older requirement still says always to reuse it.
- The docs present the two skills as the two ways to develop, and use the new names everywhere.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plugin-packaging`: the names of the two skills, the commands that start them, and when an agent starts each one.
- `quick-define`: the confirmation of the reviewed proposal says what it starts and offers to work through the rest together, and a handover that needs no confirmation says what is left. The requirement on reusing a finished crosscheck names its exceptions.
- `define-step-sequencing`: a define can switch to the other mode when its proposal step completes, and every returned step names the mode. An interactive define offers the handover to quick mode at the end of its proposal review.
- `conversational-review` and `review-response`: the new name of the `review-run` skill. No behavior changes.

## High-Level Approach

- **Rename the two skill folders** under `human-workflows/openspec/plugin/skills/`, and the `name` in each. `plan-quick-change` keeps following `define-full-spec` for naming, running and resuming a change, so the shared instructions stay in one place. `review-run` is renamed the same way under `human-workflows/archon/plugin/skills/`, with the files, the one test path and the maintenance skill that point to it.
- **Extend the confirmation text** in the quick section of the proposal step in `plugin/workflow.yaml`. The handover instruction comes from the server, on the call that hands the define over, so it reaches a new session too and is not repeated later.
- **Add the offer to the interactive section** of the same step.
- **Add the switch from quick to interactive.** Today only the other direction exists: a quick define stays quick whatever a later call asks for. The `switch-define-mode` change left this direction out because the person could raise anything in conversation, and because a quick define may have no specs. The approval is now a natural point to choose, and the second reason is handled by not offering it. The `next_step` call that completes the proposal step can set the other mode, in both directions. The server refuses that for a change that declares no specs. It works at that step only, so no half-finished step or review has to be carried across.
- **Otherwise change names and framing, not the machinery.** The five steps, the two modes and the format of the saved state file stay as they are. A define in progress started under an old name can be resumed with the new skills.
- **Keep "a define" as the word for the process** of writing a change's documents, in either mode. It is in the plugin's name, its state file and its tool text. The two skills are the ways to run one.
- **Update the docs that name the skills**: the root `README.md` and `AGENTS.md`, `docs/introduction.md`, `docs/quickstart.md`, `docs/defining-a-change.md`, `docs/development.md`, `docs/coming-from-agent-runner.md`, `docs/implementing-a-change.md`, `docs/reviewing-a-run.md`, the `README.md` and `AGENTS.md` of both plugins, and the define plugin's `PROVENANCE.md`. The introduction and "Defining a change" open with the choice between the two ways. The define plugin's descriptions in its manifests and the Claude Code marketplace file mention both. The codagent-archon manifests use `review-change`.

This change builds on `confirm-quick-proposal`, which has merged. It modifies requirements that change added.

Assumptions and defaults:

- No aliases for the old names. An alias would keep a third and fourth entry in the skill list, which is the confusion this change removes, and the project says to expect breaking changes before 1.0.
- The quickstart switches to `plan-quick-change` and points to `define-full-spec` for the full process. Its example is a small change, which is what `plan-quick-change` is for.

## Out of Scope

- Renaming the plugin, its `next_step` tool, the mode values, or the state file.
- Renaming the `quick-define` capability folder in `openspec/specs/`. It is internal, and a rename would mean removing and re-adding every requirement in it.
- A choice at the approval to write the documents without implementing them. A person who wants that can work through the rest together and choose **Write and stop** at the end.
- Switching a quick define to interactive mode at a later step.
- Integration with a CLI's own plan mode.
- The changelog, which the release pull request writes. The open one for 0.3.0 announces `quick-define` and `review-run` as new. If this change merges first, those entries need the new names.
- The copy of the docs on codagent.dev, which is synced from these.

## Impact

- **Users**: anyone who types `/define-openspec-change:define` or `$define` has to use the new name. So do saved instructions that name any of the three skills.
- **Files**: skill files, `plugin/workflow.yaml`, manifest and marketplace descriptions, docs. A small change in `server/src`, with tests in the existing suites and a rebuilt `plugin/server.mjs`.
- **Dependencies**: none added.
