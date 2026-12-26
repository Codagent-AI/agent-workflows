# Proposal

## Why

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`, with one small change to the `codagent-archon` plugin, in `human-workflows/archon/`.

A define makes the agent think a change through step by step, and has independent reviewers check the proposal and the finished approach. That is worth having on small changes too. But a define needs the person at every step: they approve the proposal, each capability's spec, the design, the test plan and the review's updates. For a small change, or one where the person trusts the agent to decide, that attention costs more than the change seems worth. So the person skips the define and asks the agent to edit the code directly, and the change gets no spec, no crosscheck and no factory run.

The outcome to reach: when a person asks for a behavior change, however small, it goes through every define step and both crosschecks and on to the factory, and the person answers at most a few questions at the start.

Two causes stand in the way:

- The person has to remember to ask for a define, and choose it over a direct edit each time.
- The step instructions require the person's approval throughout. A skill that only tells the agent not to ask would conflict with them. The step instructions arrive later and are more specific, so they would often win.

## What Changes

- A new skill, `quick-define`, starts a define in quick mode. The agent can start it on its own. Its description says which requests it is for: any request to add, change, fix or remove behavior, however small, in a repository with an `openspec/` folder.
- The `define` skill's description changes to say that it is the full spec-driven process, worked through with the person. When the agent is unsure which of the two fits, it asks.
- A define has a mode, interactive or quick. It is set when the define starts and saved with its progress. `define` starts an interactive one, which works as it does today.
- `next_step` returns the instructions for the define's mode. In quick mode the agent never receives an instruction to get the person's approval or to discuss a decision with them, except in the cases where it stops to ask.
- In quick mode, the agent:
  - reads the repository first, then asks in the proposal step only what it still needs, and nothing when it has enough context;
  - writes the proposal, specs, design and test plan without asking;
  - runs both crosschecks, checks each finding, and applies the ones it agrees with. It writes the findings it declined, with its reasons, in `design.md`, because no person sees them in the conversation;
  - goes on when at least one reviewer succeeds, and names any that failed in its summary. When none succeeds, it retries once and then stops;
  - carries on without a spec when the change has no behavior to specify. It marks the change as having no specs, skips the specs step, and writes the other documents;
  - plans local automated tests and no live test runs, for the automated steps and for acceptance, unless the person asked for one;
  - never asks how to proceed at the end. It finishes and launches as described below;
  - ends with a short summary: what it decided, which findings it declined, what is left untested, any reviewer that failed, any doubt about whether the change is worth making, and anything the person may want to reverse.
- Quick mode has one way to finish. The change documents are committed on a new branch named after the change, and the implementation runs on that same branch in the run's own worktree. The documents and the code end up in one pull request against the default branch. The person's checkout returns to where it was.
- `implement-on-archon` no longer checks for other runs on the machine, or asks about them, before any launch. It still refuses a second run on the same change.
- When the implementation cannot be launched, the documents stay committed locally. The agent says why, and does not open a pull request that holds only documents.

**When it stops to ask.** In quick mode the agent stops to ask only when the request and the conversation have not already settled the point, and one of these is true:

1. It cannot do what was asked. The request is impossible, is already done, or contradicts itself, so the agent would have to build something different.
2. The change would permanently destroy existing data, with no way to recover it.
3. The change would remove or break an existing feature the person did not mention, and there is no reasonable way to keep it working.
4. The change needs something only the person can provide, such as a new paid account or a credential.
5. The change needs a material architecture change. This usually shows in the design step, but the rule applies as soon as the agent sees it.

A material architecture change is one of these:

- it adds something new to run or install: a service, a background process, a database, a framework, or a tool that users must install;
- it moves a responsibility or the ownership of data between parts that ship separately, such as two plugins;
- it replaces a shared mechanism that unrelated features rely on, or adds a second one that does the same job;
- it breaks a public interface or a saved data format for existing users;
- it weakens a security check or widens permissions.

Moving code within one package, new files or functions, an added optional field or parameter, and a local file that follows an existing pattern are not material by themselves.

After the person answers, the define carries on in quick mode.

Everything else the agent decides. That includes token cost, a change that turns out larger than expected, design trade-offs, reviewers who disagree, and its own uncertainty.

## Capabilities

### New Capabilities

- `quick-define`: how a define runs without the person. It covers the questions at the start, the decisions the agent makes itself, when it stops to ask, a change with no specs, how it handles crosscheck findings and failed reviewers, its limits on live tests, how it finishes, and its summary.

### Modified Capabilities

- `define-step-sequencing`: a define's mode is set at start, saved, and kept on resume. Each step's text holds only the instructions for that mode, and bad mode markers are refused at startup. A quick define may have no specs. The requirements on asking the person how to proceed, and on the choices offered, apply to interactive defines.
- `define-finish`: the check before the commit needs no spec file for a quick define's change with no specs.
- `live-test-allowance`: showing live tests before the plan is approved applies to interactive defines. A quick define lists a live test the person asked for in its summary.
- `change-launch`: other runs on the machine do not hold up a launch.
- `plugin-packaging`: the plugin ships the `quick-define` skill, an agent can start it on its own, and the requests that go to `quick-define` and to `define` are told apart.

## High-Level Approach

- **One workflow, two modes.** Both modes use the same steps, checks, crosschecks and finish. `next_step` takes the mode when it starts a define, and saves it in the define's state file. A state file with no mode is interactive, so defines already in progress carry on unchanged.
- **Mode sections in the instructions.** In `workflow.yaml` and the step files, the parts that involve the person are marked as interactive or quick. The server keeps the parts for the define's mode and drops the others. The rest, such as what makes a good spec or design, is shared and written once.
- **A small skill.** `quick-define` holds the trigger description, then follows the `define` skill with the mode set to quick. The questions at the start and the cases where it stops to ask are in the instructions the server returns. So the setup checks run before the person is asked anything, and the rules are still there in a new session or after a long conversation is summarized.
- **The mode stays with the define.** A resumed define keeps the mode it started in, whichever skill resumes it.
- **A change with no specs uses OpenSpec's own marker.** The Archon pack's workflow for a defined change already accepts it. The pack's maintenance workflow is not used, because it takes an issue or a text request and writes its own change.
- **The launch gets its answers up front.** The quick instructions give `implement-on-archon` the branch and the pull request target, so it does not ask for them. The launch skill's check for other runs on the machine is removed for every launch. It asked each time, and the answer was always to go ahead.

Alternatives considered:

- A skill with no server change. The step instructions would still ask for approval, and the agent would have to choose between two conflicting orders.
- A line in the shared step text that says to ignore the approvals under `quick-define`. This is smaller, but it leaves the conflict in place and explains it away in every step.
- A second workflow file or a second set of step files. This removes the conflict, but most of the text would be copied and would drift.

**Main risks**

- *The trigger is too eager or too shy.* The description says when to use the skill, and names only the requests it could be confused with: feedback on a change already being built or reviewed, a request to implement an issue or a defined change on Archon, and a change the person wants to work through step by step. Whether an agent picks the skill cannot be unit tested. It is checked by trying a set of sample requests, some that should start it and some that should not.
- *The agent decides something the person would not have.* The two crosschecks, the cases where it stops to ask, and the summary limit this, and the person still reviews the finished change before it merges.
- *Every user of the plugin gets the trigger.* It applies only in repositories with an `openspec/` folder, and a person can always ask for a direct change.

## Out of Scope

- Skipping, merging or shortening steps, and lighter crosschecks.
- Changing what an interactive define asks or does. It still needs at least one spec.
- Switching a define's mode after it starts.
- Changes to the Archon pack, and any change to the `codagent-archon` plugin beyond removing the check for other runs.
- A setting that turns the trigger off.

## Impact

- `human-workflows/openspec/plugin/`: the new `skills/quick-define/`, the `define` skill's description, and mode sections in `workflow.yaml` and the files in `steps/`.
- `human-workflows/openspec/server/src`: the `next_step` input, the state file, loading and rendering of step text, and the messages that assume the user is involved, such as refusals and the finish result. Tests go in the existing suites, and `human-workflows/openspec/plugin/server.mjs` is rebuilt.
- `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md`: the preflight step that checks for other runs goes.
- `docs/defining-a-change.md`, `human-workflows/openspec/README.md` and `human-workflows/openspec/AGENTS.md`: quick mode, the new skill, and how to mark mode sections.
- More defines and factory runs start than today, since small changes that used to be direct edits now go through both.
- No new dependencies.
