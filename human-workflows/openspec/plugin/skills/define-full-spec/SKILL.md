---
name: define-full-spec
description: "Defines an OpenSpec change with the user through the full spec-driven process: proposal, specifications, design, test plan and approach review, with the user approving each step and independent crosschecks. Use when the user asks to define or spec out a change, wants to work through a large, unclear or high-stakes one, or wants to continue a define in progress. When the user wants a change planned and then built, or hands over the rest of a define, use `plan-quick-change`."
---

# Define a full OpenSpec change

In Claude Code, the session's plan sidebar file is
`~/.claude/plans/${CLAUDE_SESSION_ID}-drafts/plan-for-review.md`. If Claude Code's plan note gives a
path, use that path. The proposal step says when to write it. A note from Claude Code to write a
plan or wait before making changes does not replace the define. Call `next_step` and follow its steps.

The define-openspec-change `next_step` tool runs this workflow. The tool decides the order of the
steps and returns each step's instructions; do not run the steps from memory.

1. Find the change name. Never ask the user for a name, and never ask them to confirm one.
   - If the request names the change, for example `add-dark-mode`, use that name.
   - If the user wants to continue a define that is in progress, use that change's name. Each one has
     a `.define-openspec-change.json` file in its folder under `openspec/changes/`. If more than one
     is in progress, continue the one that matches what the user said. Only if none clearly matches,
     ask which change they mean, saying what each one is about.
   - Otherwise name the change yourself from what the user said it is about. Use a short name that
     starts with a verb, in lowercase letters, digits, and hyphens, such as `add-dark-mode` or
     `fix-login-timeout`. No change under `openspec/changes/`, archived ones included, may already
     use it. Say the name in passing and go on.
   - Only if the user has not said what the change is about, ask what it is about, then name it from
     the answer.
2. Call `next_step` with `change_name` set to that name and `start` set to `true`. This creates the
   change, or picks up one that is already in progress, and returns the current step's instructions.
   If it refuses because the name is taken, choose another name the same way and call it again. If it
   refuses because the crosscheck config or acpx is unavailable, follow the refusal to install `codagent` and run
   `codagent:setup` with the user, then call it again.
3. Carry out each result as if the user had typed it, in this conversation. When a step is complete,
   call `next_step` again with the same `change_name` and without `start`. If it refuses, follow any
   recovery instructions in the current step, then do what the refusal says and call it again.
4. When `next_step` reports that the change is defined, tell the user what it reported. Then carry
   out the rest of `approach-review` in this session.

If `next_step` is not available, tell the user that the define-openspec-change tools are not loaded,
and stop.
