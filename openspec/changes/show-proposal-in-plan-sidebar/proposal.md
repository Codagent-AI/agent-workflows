# Proposal

This change is for the define-openspec-change plugin in `human-workflows/openspec/`.

## Why

In Claude Code, a person who defines a change should get the proposal in Claude Code's plan sidebar every time their session can show it, so they can comment on single lines. Today they get it only now and then, and otherwise read it as a chat message they can only answer as a whole.

Claude Code opens the sidebar when the agent writes the file `plan-for-review.md` in the session's drafts folder under `~/.claude/plans/`. The plugin never tells the agent to write that file. The agent does so only when Claude Code adds a note of its own to the prompt. Claude Code adds that note by guessing from the wording, on prompts with a word like "plan". Even then the note competes with the step's instructions, which say to show the proposal in the conversation.

The note is not needed. In trials on Claude Code 2.1.358, a prompt that got no note led the agent to write the file, and the sidebar opened with line comments and a Start button. So the plugin can ask for the sidebar itself.

## What Changes

- In Claude Code, whenever the proposal step asks the person to approve the proposal, the agent first writes a short version of it to the sidebar's file. It uses that same file each time. This holds in both modes:
  - Quick mode: the reviewed proposal.
  - Full mode: the draft, before `proposal.md` is written, and then the proposal with the review's updates in it.
- The sidebar holds the whole short version, with the declined findings, failed reviewers and doubts that the quick confirmation must show. Its last line says what the Start button approves at that point: choice A where there are lettered choices, otherwise the draft or the updates being asked about.
- The agent asks in a chat message, not with a question tool, so that the person can comment or press Start. The message does not repeat the plan. It holds the outcome in a sentence or two, what changed since the version shown before, any default or doubt the person should look at first, what approving starts, the path of `proposal.md` once it exists, and the lettered choices where the step has them. It says that `/plan open` brings back a closed sidebar, and that the agent can show the plan in the chat instead.
- Pressing Start gives the approval the last line names. The agent goes on with the define and does not start building.
- A line comment that asks for a change is a requested change, under the rules the step already has for those. The agent updates the sidebar's file, and `proposal.md` too once it exists. A review update the person has not approved stays out of `proposal.md`. A comment that asks a question gets an answer. Neither is an approval.
- Claude Code's own notes do not replace the define's steps. The agent still writes the proposal and has it reviewed before it asks for confirmation.
- Everywhere else, such as in Codex, and in Claude Code where the agent cannot write the file, today's behavior stays: the short version is shown in the conversation.

## Capabilities

### New Capabilities

- `proposal-sidebar`: when the proposal is shown in Claude Code's plan sidebar, what the sidebar and the chat message each hold, what Start and line comments mean, and what happens where there is no sidebar.

### Modified Capabilities

- `quick-define`: in Claude Code the confirmation shows the short version in the sidebar, and the chat message that asks for the confirmation holds the lettered options.
- `define-step-sequencing`: the rule that every edit stays in the change folder gets one exception, the sidebar's file in the proposal step. The offer after an interactive proposal review shows its updates in the sidebar.

## High-Level Approach

- The change is to instructions only. The proposal step, in `plugin/workflow.yaml` and `plugin/steps/proposal.md`, gets one shared passage on how to show the proposal, and each mode says when to use it. The server's code does not change.
- Both entry skills give the agent the sidebar file's path. Claude Code fills in the session's ID when it loads a skill, so the agent needs no shell command to find it. If Claude Code's own note gives a path, the agent uses that one.
- The entry skills also say that Claude Code's note about a plan does not replace the define. That note comes with the typed command, before the first step's instructions arrive.
- The sidebar holds a short version, not the whole `proposal.md`, because it is a narrow pane. `proposal.md` stays the source of truth.
- The agent cannot tell whether the sidebar opened. It needs fullscreen mode, a terminal at least 110 columns wide when the session starts, and a Claude Code feature that is not on for every account. This is why the chat message offers the plan in the chat.

The main risk is that Claude Code does not document the file's path and can change it in any release. If it does, no sidebar opens, the person asks for the plan in the chat, and the define goes on.

## Out of Scope

- Showing the specs, design, test plan or approach review findings in the sidebar.
- Opening a sidebar in Codex, or building a pane of the plugin's own.
- Turning the sidebar on for accounts or terminals that do not have it.
- Changing when Claude Code adds its note, or how plans outside a define are shown.

## Impact

- `human-workflows/openspec/plugin/workflow.yaml` and `human-workflows/openspec/plugin/steps/proposal.md`: the proposal step's instructions, and the shared rule on where edits go.
- `human-workflows/openspec/plugin/skills/define-full-spec/SKILL.md` and `human-workflows/openspec/plugin/skills/plan-quick-change/SKILL.md`: the file's path and the line about Claude Code's note.
- `human-workflows/openspec/README.md` and `docs/defining-a-change.md`: how the proposal is shown and what the sidebar needs.
- No server code, dependency or saved state changes. The changed text is static, so it gets no automated test.
