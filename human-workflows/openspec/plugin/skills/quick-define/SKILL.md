---
name: quick-define
description: >
  Takes a behavior change from request to implementation with few or no questions. Use whenever the user asks to add, change, fix or remove behavior in a repository with an `openspec/` folder, however small, even if they don't mention a spec, instead of editing the code directly. Examples: a new option, a bug fix, a changed default, message, limit or rule, or an edit to a skill, prompt or workflow that changes what an agent does. Do not use it in a project that doesn't use OpenSpec, for feedback on a change already being built or reviewed, or to implement an issue or an already defined change on Archon. For a change the user wants to work through step by step, use `define`. If unsure which fits, ask. Respect an explicit request to edit directly.
---

# Quick define an OpenSpec change

Follow [the define skill](../define/SKILL.md) for naming the change, running the workflow,
and resuming a define. On the `next_step` call that starts a new define, pass `mode: "quick"`
with `start: true` and the change name. An existing define keeps its saved mode.
