# Design

## Context

This is a change to the define-openspec-change plugin in `human-workflows/openspec/`. See proposal.md for the motivation.

- `server/src/state.ts` holds a define's saved state. `mode` is optional, and a missing one means interactive.
- `resumeDefine` in `server/src/define.ts` runs for `start: true` on a define in progress. It renders the current step for `state.mode`, adds an entry to `starts`, and writes the state. It ignores the `mode` argument.
- `completeStep` in the same file runs for a call without `start`. It ignores `mode` too.
- `renderStep` in `server/src/steps.ts` builds the text for a new, continued or resumed step. On a resume it already says to carry on from where the step was left.
- Everything after that, such as skipping specs, finishing locally and choosing the prompt sections, reads `state.mode`. So a changed `state.mode` is enough to make the rest of the define quick.
- The lint limits in `server/` are tight: 300 lines for a source file, 500 for a test file, 50 for a function, and a cognitive complexity of 10.

## Goals / Non-Goals

**Goals:**

- One saved change of mode, after which no code path needs to know that the define was once interactive, except the note in the step text.
- No loss when the switch fails.

**Non-Goals:**

- Tracking progress inside a step.

## Approach

**State.** `DefineState` gets an optional `switched_at`, the id of the step that was current when the define switched. `stateSchema` accepts it as an optional step id, and refuses it when `mode` is not `quick`, with a `refine` like the one for `current_step`. A state file without it loads as before.

**Switching.** `startDefine` passes `mode` on to `resumeDefine`. When `mode` is `quick` and the define's mode is interactive or missing, `resumeDefine` sets `state.mode` to `quick` and `state.switched_at` to the current step in memory, before it renders the step. It writes the state only after the guidance fetch succeeds, as it does today, so a refused call changes nothing on disk. The resume entry in `starts` is added as for any resume. Any other combination leaves `mode` and `switched_at` alone, so resuming a switched define with `mode: "quick"` keeps the first `switched_at`.

The existing checks run first and need no change: a running crosscheck, a complete define, the OpenSpec version, and the crosscheck config.

**Refusal.** `completeStep` receives `mode`. After its check for a complete define, it refuses when `mode` is `quick` and the define's mode is interactive or missing. The message gives the call to make instead: the same change name with `start: true` and `mode: "quick"`. It returns before the step's artifact is checked.

Use one small helper for "this call asks an interactive define to be quick", shared by the switch and the refusal.

**Step text.** `RenderInput` gets an optional `switchedAt`, passed from `resumeDefine` and `advance`. When it is set, `renderStep` adds a short note before the step's own prompt, for resumed and continued steps. Build the note in its own function so `renderStep` stays within the limits. It says:

- the define switched from interactive to quick mode during step X;
- what the person approved or decided before that, in earlier steps or in X itself, stands. A review finding that would reverse it is declined and named in the summary. If such a decision makes the change impossible, stop and ask. When it is unclear who decided something in step X, treat it as the person's;
- on a resume only: when a crosscheck for this step already finished with at least one successful reviewer and its findings are at hand, use them instead of running another. Do not say "succeeded" alone: a crosscheck's overall status is `failed` when any one reviewer fails.

Where a declined finding is recorded is already in the quick prompts, so the note does not repeat it.

**Prompts and skills.**

- `plugin/workflow.yaml`, interactive section of `every_step`: when the user asks the agent to take over the rest of the define, write what they have already approved, then call `next_step` with the change name, `start: true` and `mode: "quick"`, and carry out what it returns. Approving a step is not such a request.
- `plugin/skills/quick-define/SKILL.md`, body: pass `mode: "quick"` with `start: true` for a new define, and for an interactive define in progress that the user wants the agent to take over. That is one they name or refer to, or the one being worked on in this session when they start the skill with nothing else. Do not pass it for any other define in progress. This replaces "An existing define keeps its saved mode."
- `plugin/skills/quick-define/SKILL.md`, description: also use it when the user asks the agent to take over the rest of a define in progress. Keep the description within 1,024 characters.
- `plugin/skills/define/SKILL.md`, description: its last sentence sends a change, or the rest of one, that the user leaves to the agent to `quick-define`.
- `server/src/server.ts`, the `mode` description: with `start: true`, `quick` also switches an interactive define in progress to quick mode, and a resume otherwise keeps its saved mode.

**Docs.** `docs/defining-a-change.md` gets the switch in its Quick define section, and its Resume section no longer says the original mode is always kept. The sentence in `human-workflows/openspec/README.md` changes the same way.

**Build.** Run `npm run build` in `server/` and commit `plugin/server.mjs` with the source. `npm run lint` and `npm run check` must pass.

## Decisions

- **Switch on resume, not with a new tool or on any call.** A resume returns the current step without advancing, which is what a half-finished step needs. If a completing call could switch, a define at `approach-review` would commit on the person's current branch before the agent had been told to create one. That is also why such a call is refused rather than ignored: an ignored `mode` returns the next step in interactive mode, and the agent believes it has switched.
- **Save the step, not only the mode.** The conversation holds the person's decisions only until it is summarized or a new session starts. Without the saved step, a later session sees a quick define and has no reason to treat the approved specs as settled. A list of approved steps was considered. It would repeat `steps` and `switched_at`.
- **The person's decisions outrank a reviewer.** The person handed over the remaining choices, not the ones they had made. Findings that would reverse one still reach them through `design.md` and the summary.
- **Quick mode to interactive stays unsupported.** Asking for it on a resume is ignored and the returned text names the mode, as today.

### Declined proposal findings

- **Save the branch and original checkout before the finish, so a switch between creating the branch and the finishing call can be reconciled.** The agent runs those commands together, right after the person has chosen how to finish. A switch in that gap is very unlikely, the agent sees in the conversation which branch it created, and nothing is lost if it goes wrong. It does not justify a new checkpoint in the state file.
- **Have the server look up finished crosschecks and add a note to the review steps.** The conversation shows whether a crosscheck succeeded and whether its findings are at hand. One sentence in the switch note covers it.

### Declined approach findings

- **Write a handover record that lists the decisions the person had approved in the step where the define switched.** It matters only when a define switches partway through a step, a later session takes over, and a review then challenges something from that step. For that case there is a safe default instead: when it is unclear who decided, treat it as the person's. The finding still reaches the person through `design.md` and the summary.

## Risks / Trade-offs

- [The agent takes an ordinary approval as a handover, and launches an implementation the person did not expect] → The instruction says that approving a step is not a request to take over. The change still reaches the person as a draft pull request that they review.
- [The agent finishes a handover without switching, by ignoring the approval instructions] → The instruction sits in every interactive step. If the agent passes the mode on a completing call, the refusal corrects it.
- [An older plugin version resumes a switched define] → It keeps quick mode, drops `switched_at` when it next saves, and shows no note.
- [Whether agents follow the new instructions is not covered by automated tests] → The code paths are tested. The test plan says what stays untested.

## Migration Plan

None. State files without `switched_at` load as before. Reverting the change leaves switched defines in quick mode.
