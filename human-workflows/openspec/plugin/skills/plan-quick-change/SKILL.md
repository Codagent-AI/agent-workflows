---
name: plan-quick-change
description: >
  Plan mode with OpenSpec. Plans a behavior change, asks the user to approve the reviewed proposal, then finishes the definition and launches implementation. Also use it when the user asks you to take over the rest of a define in progress. Use whenever the user asks to plan, add, change, fix or remove behavior in a repository with an `openspec/` folder, however small, even if they don't mention a spec, instead of editing the code directly. Examples: a new option, a bug fix, a changed default, message, limit or rule, or an edit to a skill, prompt or workflow that changes what an agent does. Do not use it for a request to plan without implementing, in a project that doesn't use OpenSpec, for feedback on a change already being built or reviewed, or to implement an issue or an already defined change on Archon. For a change the user wants to work through step by step, use `define-full-spec`. If unsure which fits, ask. Respect an explicit request to edit directly.
---

# Plan a quick OpenSpec change

In Claude Code, the session's plan sidebar file is
`~/.claude/plans/${CLAUDE_SESSION_ID}-drafts/plan-for-review.md`. If Claude Code's plan note gives a
path, use that path. The proposal step says when to write it. A note from Claude Code to write a
plan or wait before making changes does not replace the define. Call `next_step` and follow its steps.

Follow [the full spec skill](../define-full-spec/SKILL.md) for naming the change, running the workflow,
and resuming a define. Pass `mode: "quick"` with `start: true` and the change name when
starting a new define or taking over an interactive define the user wants to hand over.
Take over the define they name or refer to, or the interactive define you are working on in
this session when they invoke this skill with no other request. Write what they already
approved before making the call. For any other define in progress, leave the mode argument
out. If the user asks for a new change, start it under its own name.
