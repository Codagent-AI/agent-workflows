# Design

## Context

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`. See `proposal.md` for the motivation and `specs/` for the behavior.

The server returns each step's text from `plugin/workflow.yaml` and `plugin/steps/<step>.md`, and keeps only the sections marked for the define's mode. Two quick texts shape this change:

- The quick section of `every_step`, which every step returns, in any session. It says to decide everything and write without approval, and lists the five cases where the agent stops to ask.
- The quick section of the proposal prompt, which says how to handle the crosscheck's findings. It is followed by the step file, then by the instruction to call `next_step`.

The rule that a person's earlier decisions stand exists today only in the note the server adds after a handover. A define that started in quick mode never gets that note.

## Goals / Non-Goals

**Goals:**

- The instruction to confirm reaches the agent at the point where it applies, and nothing else in the quick text contradicts it.
- The rule that the confirmed proposal stands reaches every later step, also in a new session.

**Non-Goals:**

- Enforcing the confirmation in the server, or recording it in the state file.
- Prescribing the layout or the wording of what the agent shows.

## Approach

Only text changes. No file in `server/src` changes, so `plugin/server.mjs` stays as it is.

**`plugin/workflow.yaml`, proposal step, quick section.** After the paragraph on verifying findings and recording declined ones, add a short paragraph. It covers:

- Show the person a short version of the reviewed proposal in the conversation, with the content the spec lists and the file's path. Ask them to confirm it, and wait. Do this every time.
- If they ask for changes, make them, show what changed and ask again. Run the crosscheck again only if they ask or if their changes replace the approach.
- After a handover, skip this if the person already approved the proposal as it now stands.
- Complete the step only after they confirm.

**`plugin/workflow.yaml`, `every_step`, quick section.** Two edits:

- The opening exception names the confirmation: "Apart from the questions and the confirmation the proposal step calls for, decide everything yourself and write without approval."
- One added rule says that once the proposal step is complete, the proposal is the person's and stands. If it makes the change impossible, stop and ask. Otherwise decline a later finding that would reverse it, record it in `design.md`, and name it in the summary. The exception is part of the rule, as in the server's handover note, because the five cases cover only points that are not settled, and a confirmed proposal is settled.

**`plugin/steps/proposal.md`, quick sections.**

- In section 2, a doubt about the change's value is raised when the agent asks for the confirmation, instead of being carried to the summary. The end summary in `approach-review` still includes any doubt, so nothing changes there.
- In section 4, "Write the proposal directly" stays. The agent still writes the draft without asking, because the crosscheck reads the file.

**`plugin/skills/quick-define/SKILL.md`, description.** The first sentence says that the skill asks the person to confirm the proposal, and otherwise asks few or no questions. The requests that start the skill stay the same, so the rest of the description does not change.

**Docs.**

- `docs/defining-a-change.md`, "Quick define": the new quick define paragraph says that the agent shows the reviewed proposal and waits for the confirmation. The next paragraph starts "Apart from the initial questions and your confirmation of the proposal, the agent pauses only for", so that the five cases still apply during the proposal step. The handover paragraph says when the confirmation is asked.
- `human-workflows/openspec/README.md`, "Use": the same in one sentence.
- `human-workflows/openspec/AGENTS.md`: the rule that keeps approval instructions in interactive sections names the proposal confirmation as the one exception.

**Main spec Purpose.** The Purpose of `openspec/specs/quick-define/spec.md` says that the person is asked only for what the agent cannot settle. A delta cannot change a Purpose, so the implementation edits that sentence directly to add the confirmation of the proposal.

**Flow in the proposal step**

```
questions, if needed -> draft -> crosscheck -> apply findings -> show and ask
                                     ^                              |
                                     |   approach replaced          | changes asked for
                                     +------------------------------+--> revise, show, ask again
                                                                    |
                                                                    +--> confirmed -> next_step
```

**Failure behavior**

- No reviewer succeeds twice: the define stops, as today, before any confirmation.
- The session ends before the answer: the state file still says that the proposal step is current. A resume returns the whole step and tells the agent to carry on from where it left off. `proposal.md` holds the reviewed text with the declined findings at its end, and the state file lists the finished crosscheck, so the agent can ask again. If it cannot tell whether the findings were applied, running the crosscheck again is safe.
- A session with no person: the define waits at the proposal step. This is intended.

## Decisions

**Text only, with no check in the server.** The server cannot see the person's answer. A `confirmed` parameter on `next_step` would hold only what the agent says about itself, and would add a refusal, a state field and tests. Interactive approvals work without one.

**The standing rule goes in `every_step`.** The proposal step's text is gone once the define moves on, and a new session never sees it. Putting the rule in the approach-review step alone would miss the design step. The server's handover note could be extended to every quick define, but that needs a server change for one sentence.

**A completed proposal step is the record of the confirmation.** The agent may complete the step only after the person confirms, or when they already approved the reviewed proposal. So a later session that sees the step as completed knows that the proposal stands. It needs no note in `proposal.md` and no state field.

**One place holds the procedure.** The proposal prompt holds how to confirm. `every_step` only names it. The step file does not repeat it. This keeps the texts from drifting apart.

**The skill body does not mention it.** The server's instructions carry it, like the other quick rules, so it is still there in a resumed session.

## Risks / Trade-offs

- [The agent skips the confirmation, because the rest of the quick text says not to ask] → The exception is in the same sentence as the rule, and the procedure is the last thing in the prompt before the step file. No automated test can show this. The person notices at once if it happens.
- [The agent asks for approval in later steps too] → `every_step` still says to write without approval, with one named exception.
- [The confirmation becomes a long document] → The prompt asks for a short version with the path of the full file.
- [The standing rule makes the agent decline a finding worth raising] → The finding and the reason are in `design.md` and the summary, and a proposal that cannot work still stops the define.

## Migration Plan

Nothing to migrate. A quick define in progress at the proposal step gets the new text when it is resumed after the update. One already past that step when the update arrives gets the standing rule for a proposal the person did not confirm. The agent then keeps to the proposal it wrote, and names in the summary any finding it declined for that reason. This affects only defines in progress at the update, so nothing handles it specially. To roll back, revert the text.

## Review findings

None of the proposal crosscheck's findings was declined.

Declined from the approach crosscheck:

- *Write a note in `proposal.md` when the person confirms, so that a new session can tell a confirmed proposal from an older one.* Every define that completes the proposal step under the new text has a confirmed or approved proposal, so the completed step already says it. The note would help only the few defines that are past the step when the update arrives, where keeping to the proposal does little harm. The finding did show that the earlier Migration Plan promised a distinction the agent could not make, so that text and the standing rule are corrected.
