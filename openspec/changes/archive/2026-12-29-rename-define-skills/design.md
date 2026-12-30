# Design

## Context

See `proposal.md` for why. All paths below are from the repository root.

- The define plugin's skills are thin. `human-workflows/openspec/plugin/skills/define/SKILL.md` runs the workflow. `skills/quick-define/SKILL.md` points to it and adds the mode.
- What the agent does in a step is text in `human-workflows/openspec/plugin/workflow.yaml` and `plugin/steps/<step>.md`. The server returns the shared text and the sections for the define's mode, and adds the `every_step` text to each step.
- The server can switch a define from interactive to quick on a resume (`start: true`, `mode: "quick"`). It refuses that on a completing call. It ignores a request to go the other way.
- The quick section of the proposal step already asks for the confirmation, and keeps a temporary working note and any declined findings at the end of `proposal.md`. The quick section of the design step moves the findings to `design.md` and removes the note.
- `review-run` is one skill folder in `human-workflows/archon/plugin/skills/`, with scripts that one test in `factory-workflows/archon/tests/` calls by path.
- The root `AGENTS.md` forbids tests of static content. Only the server change gets tests.

## Goals / Non-Goals

**Goals:**

- A person knows what each answer starts, before they give it, in both directions.
- The two choices at the end of the proposal use one mechanism, and neither leaves a step half done.
- The text for a mode stays short. The agent composes the message; the prompt says what it covers.

**Non-Goals:**

- A fixed template for the messages.
- Renaming server code, modes or log names.
- Rewriting history: `CHANGELOG.md` entries for past releases and archived changes keep the old names.

## Approach

### Renames

Move the folders with `git mv` so history follows, and change `name` in each `SKILL.md`:

| From | To |
|---|---|
| `human-workflows/openspec/plugin/skills/define/` | `.../skills/define-full-spec/` |
| `human-workflows/openspec/plugin/skills/quick-define/` | `.../skills/plan-quick-change/` |
| `human-workflows/archon/plugin/skills/review-run/` | `.../skills/review-change/` |

- `plan-quick-change/SKILL.md` links to `../define-full-spec/SKILL.md`.
- The `define-full-spec` description says it is full, interactive spec-driven development, and sends a change the person wants planned and then built to `plan-quick-change`.
- The `plan-quick-change` description says it plans a change, asks the person to approve the plan, then finishes the definition and launches the implementation, like plan mode with OpenSpec. It keeps today's triggers and exclusions, adds a request to plan a change, and excludes a request to plan without implementing.
- `review-change` keeps its instructions. Only its name, its heading and the start of its description change, to say that it reviews a finished change in conversation. It still accepts a run ID.
- Every pointer changes with them: `implement-on-archon/SKILL.md`, both codagent-archon manifests, `.claude/skills/scheduled-maintenance/SKILL.md`, the sender path in `factory-workflows/archon/tests/review-send.test.ts`, and the docs listed in the proposal. The value `review-run` in the other pack tests is a sample run ID and stays.

### The quick approval

In the quick section of the proposal step, the text that asks for confirmation adds:

- Before asking, check whether the repository has a commit and an `origin`, and whether `implement-on-archon` is available in the session. These are local checks. The full checks stay at the end of the define.
- Say what approving starts, or, when one of those is missing, that the documents are committed locally with no implementation, and why.
- Offer the lettered options in the same message, in the order and with the recommendation the spec gives. Do not use a question tool for it, so that the plan and the options are read together. An approval in words with no letter means the first option.
- For the option to work through the rest together, call `next_step` to complete the step with `mode: "interactive"`. Leave it out for a change with no specs.
- After that call, check that the returned step names the mode the person chose. If it does not, stop and tell the person.

The approved wording, as an example of the tone and the length:

> **Do you approve this plan?**
> - **A. Approve it, and I'll take it from here (recommended).** I'll write the specs, design and test plan, have them reviewed, commit them to a new `add-dark-mode` branch, and start the build on Archon, which opens a pull request for you to review. I won't ask for approval again before then, unless I hit a problem only you can settle.
> - **B. Approve it, and we work through the rest together.** We switch to the full spec process, and you approve the specs, design and test plan one by one.
> - **C. Change something first.** Tell me what, and I'll update the plan.

### The offer in full mode

In the interactive section of the proposal step, the text that discusses the findings adds the matching offer. It comes once the findings that need discussion are settled, in the message that asks for approval of the updates:

> **How do you want to continue?**
> - **A. Make these updates and keep going step by step (recommended).** You approve the specs, design and test plan one by one, then choose how to finish.
> - **B. Make these updates and switch to a quick plan.** I'll take it from here: (the same promise as above).
> - **C. Change something first.** Tell me what, and I'll update the proposal.

- The offer needs at least one successful reviewer. When every reviewer failed, the agent reports it as today and makes no offer.
- It uses the same local checks as the quick approval. When a launch cannot happen, B says so and why, and A leaves out "then choose how to finish", because the define can then only write and stop.
- It is asked in the message, not with a question tool. An approval in words with no letter means A.
- B writes the approved updates, then completes the proposal step with `mode: "quick"`. The specs step comes back in quick mode. The agent never sees the quick proposal text, so nothing asks it to review or confirm again. It checks the returned mode in the same way.
- After C, the agent makes the agreed changes and asks again. The review's updates stay open until the person approves them. When the changes replace the approach, it runs the crosscheck on the new proposal before it asks.

### Switching when the proposal completes

`next_step` without `start` can carry a `mode` that is not the define's. `completeStep` and `checkAndAdvance` in `server/src/define.ts` handle it:

1. At any step after the proposal, refuse. For quick, say to resume the define with `start: true` and `mode: "quick"`, as today. For interactive, say that a quick define can switch only when its proposal completes.
2. For interactive, refuse when the change declares `skip_specs: true`, and say that an interactive define needs a spec.
3. Check the proposal as today. A refusal changes nothing.
4. Set the new mode. For quick, set `switched_at` to the proposal step. For interactive, clear it. Render the specs step for the new mode, and save the state only when OpenSpec's guidance was fetched. This is the order `advance` already follows.

Handing over in the middle of a step, the proposal included, still uses the resume with `mode: "quick"`. `mode: "interactive"` on a resume of a quick define is still ignored.

`renderStep` in `server/src/steps.ts` names the define's mode for a new and a resumed step only. It now does so for the next step too, so the agent can see whether a switch happened. The `mode` description in `server/src/server.ts` names both new uses. The state file's format does not change: an interactive state with no `switched_at` is already valid. The bundle is rebuilt.

The existing test that a completing call refuses a switch to quick runs at the proposal step. It moves to a later step. The renderer test that compares paragraph counts is adjusted to the added line.

### Leaving nothing behind in the proposal

The sentence in the design step that moves declined findings from `proposal.md` to `design.md` and removes the working note moves out of the quick section, so an interactive define that came from a quick one does it too. It has no effect on a define that has neither.

### A handover says what is left

The server already adds a note to each step of a define that switched, in `switchNote` in `server/src/steps.ts`. The resume that makes the switch also adds one instruction to it: unless the agent asks for the confirmation of the proposal, say once what is still to be written, reviewed and launched, without waiting, and use the same local checks to avoid promising a launch that cannot happen. Later resumes and later steps do not get the instruction. A switch made by completing the proposal does not get it either, because the offer already said it.

### The docs

The introduction and the root `README.md` share their opening text, so any change to it is made in both. "Defining a change" opens with a table of the two ways: which skill, what the person does, when it fits. It describes both switches. The quickstart's second section uses `plan-quick-change`, and its third covers launching by hand for a define that stopped early. "A define" stays the word for the process.

The Purpose of `openspec/specs/quick-define/spec.md` needs no edit. It speaks of quick mode, not of the skill.

## Decisions

- **Switch on the completing call when the proposal is done.** The person's answer approves the proposal, so the step is finished. A resume would return the proposal step again for the other mode, with instructions to review and ask that the agent would have to ignore. If the session ended there, a new one would review and ask again. The `switch-define-mode` change refused every switch on a completing call because one at the last step would commit on the person's branch before the agent had made a new one. That cannot happen at the proposal step, so the refusal stays for the later steps only.
- **Quick to interactive only at the proposal step.** A quick define has no other stop where the person chooses how to go on. A switch at a later step would need the person to take over documents they have not seen.
- **The handover instruction comes from the server, on the switching call.** In the text added to every step, an agent in a new session could not tell a fresh handover from an old one, and would announce it again.
- **Refuse, rather than ignore, a switch that cannot happen.** The agent would otherwise tell the person that they are in full mode while the server carries on in quick mode.
- **Local checks before promising a launch.** The remote and preflight checks take longer and can change before the define ends. A launch that fails then is still reported, as today.
- **The first option is always the recommended one, and always the mode the person chose.** This is simpler than having the agent judge the size of the change again, and the person can see the other path in the same message.
- **No question tool for these two questions.** The person has to read the plan to answer, and in some CLIs the tool hides the message behind it. The shared rule for asking questions prefers the tool, so the prompt says this explicitly.
- **No aliases for the old names.** See the proposal.

Every finding of the proposal review was applied. From the approach review, these were declined:

- **Rename the scenario "Quick define resumed with the define skill" in `define-step-sequencing`.** `openspec validate` refuses a modified requirement that drops an existing scenario title. Removing and re-adding the whole requirement for a title is not worth it. The scenario's text names no skill.
- **Extend INTEG-1 to an interactive finish on a feature branch.** The finish reads only the saved mode, which INTEG-1 checks, and the existing finish tests cover an interactive finish.

## Risks / Trade-offs

- [No agent has tried the new text. An agent may forget to pass the mode when the person picks the other path.] → The returned step names its mode, and the text tells the agent to check it, and to stop and say so when it is wrong. From interactive, the person can still hand over at the specs step. From quick, the define cannot switch back, and would lose the choice of how to finish. That is why the agent stops there.
- [People who installed 0.2.0 have `define` in saved instructions.] → The docs and the release notes give the new names. The project is in preview and says to expect this.
- [`plan-quick-change` starts for "plan X" when the person wanted a short plan in chat.] → The description excludes plan-only requests, and nothing is built before the approval.
- [The full-mode offer adds a question to a define that had no updates to approve.] → It is skipped when the person already said how to continue.
- [An old name is left behind in a file.] → Search the tracked files for the three old names, outside archived changes and past changelog entries.

## Migration Plan

One pull request to `main`. Installed plugins get the new names on their next update. A define in progress resumes with either new skill, since the state file does not name a skill. To roll back, revert the pull request. A define that switched from quick to interactive stays valid for the older version.
