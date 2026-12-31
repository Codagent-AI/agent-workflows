# Design

## Context

See `proposal.md` for the motivation. Paths below are under `human-workflows/openspec/plugin/` unless they start at the repository root.

The proposal step's text comes from three places: the step's prompt in `workflow.yaml`, `steps/proposal.md`, and the shared `every_step` text. The server fills in the mode's sections and returns the result. The entry skills are loaded earlier, before the first `next_step` call.

What was seen in trials on Claude Code 2.1.358:

- Writing `~/.claude/plans/<session ID>-drafts/plan-for-review.md` with the Write tool opens the sidebar, with or without Claude Code's note. It asked for no permission in the default or accept-edits mode. Another file name in that folder did ask.
- Claude Code replaces `${CLAUDE_SESSION_ID}` in a skill's text when it loads the skill. A file the agent reads itself is not filled in.
- With the note present, a skill that says the note does not replace its steps was followed in order.
- A line comment arrives as `On the plan: <comment>`, with a note that quotes the line and tells the agent to edit the sidebar's file only and to reply in one short sentence. The agent still updated both files when the skill said so.
- Start arrives as `Start the plan`, with a note to read the file again. The agent did what the skill said approval means.
- Writing the same file again after Start showed the new version with a new Start button.
- A sidebar the person closed stayed closed after later writes. `/plan open` brought it back.
- A session started in a terminal 90 columns wide never showed the sidebar, also after it was widened.

## Goals / Non-Goals

**Goals:**

- One place in the instructions says how a proposal is shown. The points that ask for an approval refer to it.
- Codex reads the same files and behaves as it does today.

**Non-Goals:**

- Detecting whether the sidebar opened.
- Any change to the server, the saved state, or the order of steps.

## Approach

**Entry skills.** `skills/define-full-spec/SKILL.md` and `skills/plan-quick-change/SKILL.md` each get a short paragraph for Claude Code. It says that:

- the session's plan sidebar file is `~/.claude/plans/${CLAUDE_SESSION_ID}-drafts/plan-for-review.md`, and that a path in Claude Code's own note is used instead when there is one;
- the proposal step says when to write that file;
- a note from Claude Code about writing a plan, or about changing nothing until the person starts it, does not replace the define. The agent still calls `next_step` and follows the steps.

Both skills need the paragraph. `plan-quick-change` points to the full skill, which the agent then reads as a plain file, where the session's ID is not filled in.

**The proposal step.** The step's prompt in `workflow.yaml` gets one passage outside the mode sections, on showing the proposal for approval:

- In Claude Code, write the short version to the sidebar's file with the Write tool, whole, and always to that same file. If the path is not known, get the session's ID from `CLAUDE_CODE_SESSION_ID` in the shell. If that is empty, or the file cannot be written, or anywhere other than Claude Code, put the short version in the message.
- Write short lines and no tables. End with what Start approves.
- Ask in the message and end the turn, without a question tool. The `ask-questions` skill prefers a tool, but an open dialog blocks comments and Start. This holds for the full mode draft and updates too.
- Keep the message short, with the contents the `proposal-sidebar` spec lists. Say what changed when the person saw an earlier version. Offer to show the plan in the conversation, and name `/plan open`. If the person asks for the conversation, use it from then on.
- `Start the plan` is the approval the last line names. Go on with the define and build nothing.
- A message that starts with `On the plan:` is a comment on a line. A question gets an answer. A change follows the step's rules for requested changes, also when Claude Code's note names only the sidebar's file.

**Where the passage is used.**

| Point | What the sidebar shows | What Start approves | Is `proposal.md` changed by a comment? |
|---|---|---|---|
| Full mode, draft (`steps/proposal.md`, "Approve and write") | the draft | the draft | No, it is not written yet |
| Full mode, after a review with updates, with lettered choices | the proposal with the open updates in it | choice A | Yes for a change to the proposal itself. Never with an update the person has not approved, or a change to one |
| Full mode, after a review with no updates, when the agent asks how to continue | the proposal as it stands | choice A | Yes |
| Full mode, after a review with updates, when the person already said how to continue | the proposal with the open updates in it | the updates | As in the row on open updates |
| Quick mode, confirmation | the reviewed proposal | choice A | Yes, with the working note |

After a review with no updates, the sidebar is written again so that its last line fits the question. If the person already said how to continue, there is nothing to ask and nothing is written.

**The edit rule.** The `every_step` rule that every edit stays in the change folder gets the exception for the sidebar's file, for the proposal step only. The proposal prompt's line that keeps planning artifacts in the change folder stays, and says that the sidebar's text is a copy for reading, not an artifact.

**Documents.** `human-workflows/openspec/README.md` and `docs/defining-a-change.md` say that Claude Code shows the proposal in the plan sidebar, what Start and comments do, and what the sidebar needs: fullscreen mode, 110 columns when the session starts, and an account that has the feature.

**Failure behavior.** Nothing depends on the sidebar. If the path changes in a later Claude Code, or the account lacks the feature, the agent writes a file nobody sees, and the message still asks the question and offers the plan in the conversation.

## Decisions

**Write the file, do not try to trigger the note.** The note depends on Claude Code guessing from the prompt's words. Writing the file is what opens the sidebar in both cases.

**The skill gives the session's ID.** Alternatives were a shell command, which can ask for permission, and the server, whose environment may hold an old ID after the session is cleared. The skill's text is filled in each time it is loaded. The shell variable is only the fallback, for a session where the skill's text is no longer at hand. It is set in Claude Code 2.1.358's shell.

**Instructions, not server code.** The server could send the passage only to Claude Code. That keeps a few lines out of Codex's prompt, but adds a branch, a placeholder and a build for text that already says when it applies.

**Everything in the sidebar, only the essentials in the message.** Declined findings, failed reviewers and doubts go in the sidebar with the rest, so the person can comment on them. A doubt or a default that could change the person's answer is in the message too.

### Declined proposal findings

- **Hold back changes to `proposal.md` after a comment until a later turn, and add a sidebar-only draft with its own approval before the review.** The trials showed that neither is needed. A second approval would also undo what quick mode is for.
- **Have the server build the path and send the sidebar text only to Claude Code.** See the decisions above.
- **Add a rule for a saved preference to show proposals in the conversation.** An agent already follows such an instruction, and the passage covers a request made in the session.

### Approach review findings

Both reviewers succeeded. One found no gaps. The other's seven findings were all applied: ask without a question tool, keep open updates and changes to them out of `proposal.md`, say what changed, cover a review with no updates, fix where acceptance checks the rule for other agents, guard against an empty session ID, and limit the edit exception to the proposal step.

## Risks / Trade-offs

- [Claude Code does not document the path and can change it] → The path in Claude Code's own note wins when there is one, and the message offers the plan in the conversation.
- [Claude Code's note on a comment tells the agent to edit only the sidebar's file] → The passage names that note. The trial with such an instruction updated both files.
- [Claude Code's configuration folder is not `~/.claude`] → Not tried. The path in the note is right in that case. Otherwise the person uses the conversation.
- [A person without the sidebar gets a shorter message than today] → One reply brings the whole short version into the conversation, and it stays there for the session.
- [Codex shows the paragraph with the ID not filled in] → The paragraph starts by saying that it is for Claude Code only.
