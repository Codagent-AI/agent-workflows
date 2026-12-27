# Proposal

## Why

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`.

A person often wants to settle the important part of a change themselves, such as the proposal and the specs, and then leave the rest to the agent. The outcome to reach: at any point in an interactive define, the person can say "take over the rest" or start `quick-define`, and the agent carries on alone from that point through to a launched implementation, keeping what they already decided.

Today they cannot. The `add-quick-define` change fixed a define's mode at the start, and `next_step` ignores a mode passed on a resume. It left switching out because it "would need rules for a half-finished step". The person must choose at the start between approving every step and approving none. If they ask the agent to take over partway, the server keeps returning instructions to get their approval, and those conflict with the request.

## What Changes

- An interactive define can switch to quick mode at any step while it is in progress. The current step is returned again with its quick instructions, and every later step, the finish and the launch are quick.
- The person switches by asking the agent to take over the rest, or by starting `quick-define` for a define in progress. This works in the same session or a new one. The agent never switches on its own, and starting `quick-define` for something else does not switch an unrelated define.
- What the person approved or decided before the switch stands, including decisions in the step where they switched. The agent does not redo finished steps.
- Switching does not by itself run a crosscheck again. The agent uses the findings of one that already finished with at least one successful reviewer. It runs another only when none has run, when no reviewer succeeded, as quick mode already requires, or when the findings are no longer available to it.
- The define's saved progress records the step at which it switched, so a later session also knows which steps the person worked through.
- A define still never leaves quick mode. A completing call that passes `mode: "quick"` for an interactive define is refused with how to switch, instead of being ignored.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `define-step-sequencing`: a define keeps its mode unless an interactive one is resumed with the mode set to quick. The switch is saved, and later steps say where it happened.
- `quick-define`: how quick mode treats the steps and decisions that came before a switch.
- `plugin-packaging`: starting `quick-define` for an interactive define in progress switches it, and an interactive define's agent knows how to switch when asked.

## High-Level Approach

- **Reuse the resume call.** `next_step` with `start: true` and `mode: "quick"` on an interactive define in progress saves quick as its mode and returns the current step's quick text. A resume already returns the current step and tells the agent to carry on from where it left off, which is what a half-finished step needs. There is no new tool or parameter.
- **Switch only through `start`.** The quick instructions for the current step must reach the agent before it completes that step. This matters most at `approach-review`, where quick mode creates its branch before the finishing call. So a completing call with `mode: "quick"` on an interactive define is refused and changes nothing.
- **Save where it switched.** An optional field in the state file holds the step. From it, the server adds a short note to the current step and each later one: the step during which the define switched, and that the earlier steps and the decisions already made in that step are the person's and stand. A state file without the field loads as before.
- **Tell the agent when to switch.** One sentence in the interactive part of `every_step` covers a request made mid-define. The `quick-define` skill and its description cover taking over a define in progress, in this session or an earlier one, and the `define` skill's description points there. The tool's `mode` description says what passing it does.

If a review finding would reverse something the person decided, the agent declines it, records it in `design.md` like any declined finding, and names it in the summary. If a decision makes the change impossible, the agent stops to ask. When it cannot tell who made a decision in the step where the define switched, it treats it as the person's.

Alternatives considered:

- Only tell the agent, in the skill, to ignore the approval instructions. The server would keep returning them at each step, and the finish would still ask how to proceed.
- Honor `mode` on every call. A completing call at the last step would then commit on the person's current branch before the agent had the quick finish instructions.

## Out of Scope

- Switching from quick to interactive. The person can already raise anything in conversation during a quick define, and a quick define may have no specs, which an interactive one does not allow.
- Quick mode's own rules: when it stops to ask, its crosschecks, its live-run limits, and how it finishes and launches.
- Choosing in advance the step at which a define will switch.

## Impact

- `human-workflows/openspec/server/src/`: `define.ts`, `state.ts`, `steps.ts` and the `mode` description in `server.ts`. Tests go in the existing suites, and `human-workflows/openspec/plugin/server.mjs` is rebuilt.
- `human-workflows/openspec/plugin/`: `workflow.yaml`, `skills/quick-define/SKILL.md`, and the description in `skills/define/SKILL.md`.
- `docs/defining-a-change.md` and `human-workflows/openspec/README.md`, which say a define keeps its original mode.
- No new dependencies. Defines in progress carry on unchanged.
