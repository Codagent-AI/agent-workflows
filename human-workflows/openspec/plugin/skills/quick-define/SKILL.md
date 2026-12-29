---
name: quick-define
description: >
  Takes a behavior change from request to implementation, asking the user to confirm the reviewed proposal and otherwise asking few or no questions. Also use it when the user asks you to take over the rest of a define in progress. Use whenever the user asks to add, change, fix or remove behavior in a repository with an `openspec/` folder, however small, even if they don't mention a spec, instead of editing the code directly. Examples: a new option, a bug fix, a changed default, message, limit or rule, or an edit to a skill, prompt or workflow that changes what an agent does. Do not use it in a project that doesn't use OpenSpec, for feedback on a change already being built or reviewed, or to implement an issue or an already defined change on Archon. For a change the user wants to work through step by step, use `define`. If unsure which fits, ask. Respect an explicit request to edit directly.
---

# Quick define an OpenSpec change

Follow [the define skill](../define/SKILL.md) for naming the change, running the workflow,
and resuming a define. Pass `mode: "quick"` with `start: true` and the change name when
starting a new define or taking over an interactive define the user wants to hand over.
Take over the define they name or refer to, or the interactive define you are working on in
this session when they invoke this skill with no other request. Write what they already
approved before making the call. For any other define in progress, leave the mode argument
out. If the user asks for a new change, start it under its own name.
