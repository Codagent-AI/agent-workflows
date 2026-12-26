# Design

## Context

This change is for the define-openspec-change plugin in `human-workflows/openspec/`, with one small edit to the `codagent-archon` plugin in `human-workflows/archon/`. See `proposal.md` for the motivation.

- The server (`server/src`, bundled as `plugin/server.mjs`) returns one step at a time from `next_step`. `steps.ts` builds the text from the step's prompt in `plugin/workflow.yaml`, the step file `plugin/steps/<id>.md`, the shared `every_step` text, and OpenSpec's guidance.
- Instructions to ask, present or wait for approval are spread through the step prompts, all four step files and `every_step`. They are mixed with guidance that applies to any define.
- `state.ts` saves a define's progress in `.define-openspec-change.json` in the change folder. A missing optional field loads without an error.
- `checks.ts` requires at least one spec file, at the specs step and at the finish.
- The Archon pack's `implement-change` workflow accepts a change that declares `skip_specs: true` when its proposal, design and test plan are not empty.
- An Archon step gets only the skills it names, and the pack's steps name none. So a factory agent cannot start `quick-define`, and no guard is needed.

## Goals / Non-Goals

**Goals:**

- A quick define never receives an instruction to ask for approval, apart from the five cases in the spec.
- Guidance that applies to both modes is written once.
- An interactive define gets the same instructions as today.

**Non-Goals:**

- A general template language for step text. Two fixed section names are enough.
- A change to the Archon pack.

## Approach

### Mode sections

Text for one mode sits between markers, in a `workflow.yaml` prompt, in `every_step`, or in a step file:

```
{{#interactive}}
Present the new details and wait for approval, then write the spec file.
{{/interactive}}
{{#quick}}
Decide the details yourself and write the spec file.
{{/quick}}
```

- Text outside the markers goes to both modes.
- Each marker is on its own line. Sections do not nest.
- When the server returns a step, it drops the other mode's sections and the marker lines, then fills the placeholders as it does today. Dropping a section leaves no run of blank lines.
- When the server loads the workflow, it refuses a section that is not closed, is closed by another name, is nested, names an unknown mode, or has a marker that shares its line with other text. This holds for prompts and step files. The message names the file, as for the other workflow rules.
- Sections are checked before the placeholder check in `steps.ts`, which must not see the markers. Step files have no other placeholders, and that does not change.
- This code goes in a new file, `server/src/modes.ts`, since `steps.ts` is near the 300-line limit.

### The mode of a define

- `next_step` takes an optional `mode`, `interactive` or `quick`. It matters only on the call that creates the define.
- `DefineState` gets an optional `mode`. A new define saves it. A state file without one means interactive.
- Every later call reads the mode from the state file. A `mode` on a resume is ignored.
- The text returned on start and on resume says which mode the define is in.
- `steps.ts` already uses the name `StepMode` for new, continue and resume. The new type is `DefineMode`, to keep the two apart.

### A change with no specs

- In quick mode, the proposal step tells the agent to add `skip_specs: true` to the change's `.openspec.yaml` when the change has no behavior to specify.
- The server reads that file with the YAML parser it already bundles. A change has no specs when the define is quick and the file declares `skip_specs: true`.
- A missing file, or one without the declaration, means the change has specs. A file that is not valid YAML is refused with a message that names it.
- For such a change, completing the proposal step returns the design step, and the finish check leaves the specs step out. Strict validation still runs at the finish. OpenSpec 1.17 accepts such a change in strict mode.
- An interactive define ignores the declaration, so its specs step still needs a spec file.

### What the quick sections say

Keep them short. They say what to do differently, not how to think.

- `every_step`: the agent decides and writes without asking for approval. It stops to ask only in the five cases, with the definition of a material architecture change, and then carries on in quick mode. The cases and the definition are in `specs/quick-define/spec.md`.
- Proposal: look first, then ask only what is still needed. Doubts about the change's worth go in the summary, not into a stop. How to handle a change with no behavior to specify.
- Proposal and approach-review: check the crosscheck's findings, apply the ones it agrees with, and write the declined ones with reasons in `design.md`. The proposal review comes before `design.md` exists, so its declined findings are noted at the end of `proposal.md` and moved to `design.md` when that is written. What to do when no reviewer succeeds.
- Specs: decide and write.
- Design: decide and write. Move any declined findings from the end of `proposal.md` into `design.md`.
- Test plan: local automated tests, and no live runs unless the person asked for one, and then as few as the test needs. Say what is left untested.
- Approach-review: the finish below, then the summary.

The parts of today's text about asking, presenting and approving go into interactive sections with their wording unchanged. So do three passages that stop for the person without naming an approval: the go or no-go verdict in `steps/proposal.md`, the lines in `steps/proposal.md` and `steps/design.md` about discussing a product or scope choice, and the line in `steps/test-plan.md` about asking for permission to run a live test.

### The finish and the launch

The quick section of approach-review tells the agent to:

1. Look at the checkout first: the current branch or commit, whether there is any commit, `origin`, the default branch, and any commits that the default branch lacks.
2. Pick the branch name with today's rule: the change's name, or the first free numbered one. Create the branch at the current commit. In a repository with no commits, stay on the current branch.
3. Call `next_step` with `publish: false`. Then switch back, unless the repository had no commits.
4. Call `implement-on-archon` with the change, the new branch, no base, and the default branch as the pull request target. The skill asks about a branch when a base comes with an existing one, and about a target when none is given, so it asks nothing here.
5. Treat these as a launch that cannot happen: no commit at the start, no `origin`, no known default branch, a default branch that `origin` does not have, or no `implement-on-archon` skill. Give the reason and the branch, and do not ask for another target.
6. Give the summary the spec lists, with any commits the pull request carries from a feature branch.

The git recovery rules for a failed branch, finish or switch are the same as for an interactive define, so they stay outside the mode sections.

### The check for other runs

Preflight step 6 of `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md` goes, for every launch. It lists other runs and asks before it launches beside one. The later steps are renumbered, with the references to them in that file. Step 4, which refuses a second run on the same item, stays.

### Messages

These messages assume that the person is involved in every step. They get neutral wording that suits both modes, so they need no variants:

- the workflow's description, which starts with "Interactively define";
- "Fix these with the user", in `define.ts` and `finish.ts`;
- "Carry out the rest of the user's choice from this step", in `finish.ts`;
- "When you or the user determine this step is complete", in `steps.ts`.

Messages that report a failure to the user stay.

### Skills

`plugin/skills/quick-define/SKILL.md` tells the agent to follow the `define` skill, read from `../define/SKILL.md` so that it works on both CLIs, and to set `mode` to `quick` on the call that starts the define. Its description is:

> Takes a behavior change from request to implementation with few or no questions. Use whenever the user asks to add, change, fix or remove behavior in a repository with an `openspec/` folder, however small, even if they don't mention a spec, instead of editing the code directly. Examples: a new option, a bug fix, a changed default, message, limit or rule, or an edit to a skill, prompt or workflow that changes what an agent does. Do not use it in a project that doesn't use OpenSpec, for feedback on a change already being built or reviewed, or to implement an issue or an already defined change on Archon. For a change the user wants to work through step by step, use `define`. If unsure which fits, ask.

The `define` skill's description becomes:

> Defines an OpenSpec change with the user through the full spec-driven process: proposal, specifications, design, test plan and approach review, with the user approving each step and independent crosschecks. Use when the user asks to define or spec out a change, wants to work through a large, unclear or high-stakes one, or wants to continue a define in progress. For a change the user leaves to the agent, use `quick-define`.

In the `define` skill's last step, "the rest of the choice from `approach-review`" becomes "the rest of `approach-review`". The rest of that skill applies to both modes.

### Docs

- `docs/defining-a-change.md`: when to use each skill, what quick mode does, when it stops to ask, and how it finishes. Add the skill to the skills table.
- `human-workflows/openspec/README.md`: the new skill in the commands table.
- `human-workflows/openspec/AGENTS.md`: the new skill in the layout, how mode sections work, and the rule that any instruction to ask, present or wait for approval goes in an interactive section.
- `human-workflows/openspec/plugin/PROVENANCE.md`: list the new skill with the files written here.

## Decisions

- **Sections in one file, not a file for each mode.** The approval parts sit between shared parts in each process. Separate files would either copy the shared text or make the reader join two files. Sections keep both versions side by side.
- **The server picks the text, not the agent.** A line telling the agent to ignore approvals would leave two conflicting orders in the same prompt.
- **The mode is fixed at the start.** Letting a resume change it would need rules for a half-finished step. A person who wants to discuss something in a quick define can say so in the conversation.
- **`quick-define` follows the `define` skill, with no shared third skill.** Everything in the `define` skill applies to both. If it ever gains a rule that fits only interactive defines, move the shared part to a skill that agents cannot start on their own.
- **A change with no specs goes to `implement-change`, not to the maintenance workflow.** The maintenance workflow takes an issue or a text request and writes its own change, so it would ignore the one just defined and reviewed.
- **Neutral messages, not a variant for each mode.** The few messages need no real difference between modes.

## Risks / Trade-offs

- [Someone adds an instruction to ask the user outside a section, and quick mode starts asking] → The rule in `human-workflows/openspec/AGENTS.md`. No test covers it, since tests of prompt wording are not allowed in this repository.
- [Moving text into sections changes an interactive define by accident] → Keep the wording. Compare the interactive text of each shipped step before and after the change by hand. The only differences are the neutral messages.
- [An older plugin version resumes a quick define and drops the mode] → It goes on as an interactive define, which asks more and loses nothing.
- [Agents start `quick-define` too often or too rarely] → Try sample requests after the change, and adjust the description.
- [Two runs at once strain the machine's memory] → Accepted. The person starts the runs and prefers not to be asked.
- [The launch skill's questions change later, and a quick define starts asking at the end] → The quick section gives it every answer it needs today. A new question there would show up in use.
