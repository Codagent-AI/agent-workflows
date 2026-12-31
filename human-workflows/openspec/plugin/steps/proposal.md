Evaluate an idea honestly, then write `proposal.md` when it is worth pursuing. The proposal explains
the motivation deeply, bounds the change at a high level, and sketches only enough technical approach
to establish feasibility and expose structural risk. Detailed behavior belongs in specifications;
detailed architecture belongs in `design.md`.

## Process

### 1. Understand and research

{{#interactive}}
Use `define-openspec-change:ask-questions` when the problem, audience, desired outcome, success criteria, constraints,
or scope boundaries are unclear. Do not draft from a rough idea when an answer would materially change
the proposal.
{{/interactive}}
{{#quick}}
Read the conversation and inspect the repository before asking. If the desired outcome remains unclear,
use `define-openspec-change:ask-questions` before drafting the proposal to ask only what is still needed.
If the outcome is clear, write without questions.
{{/quick}}

Ground the evaluation in available evidence:

- read related specifications and relevant code to understand current behavior, architecture, and
  existing patterns;
- investigate prior attempts, available tools, and credible alternatives;
- use web research when current external practices, products, or known pitfalls matter.

### 2. Evaluate

{{#interactive}}
If the change has no behavior to specify, tell the user that define cannot carry it. Do not set
`skip_specs` or invent a requirement. Stop this define.

Assess the problem's significance, alternatives to building, opportunity cost, maintenance burden, and
fit with the existing system. Give a direct verdict: **go**, **go with caveats**, or **no-go**, with the
reasons and any condition that would change it. A no-go produces no proposal unless the user decides to
proceed after discussing the trade-offs.
{{/interactive}}
{{#quick}}
If the change has no behavior to specify, do not invent a requirement. Set `skip_specs: true` in the
change folder's `.openspec.yaml`, write the proposal, and go on. The workflow skips the specs step.

Assess significance, alternatives, cost, maintenance burden, and fit. Continue if you doubt the change's value
and no quick-mode stop case applies. Raise that doubt when you ask for confirmation.
{{/quick}}

### 3. Establish the high-level approach

{{#interactive}}
For a viable idea, identify the minimum useful scope, affected capabilities, architecture fit, major
technical decisions, and material risks. When real alternatives exist, recommend one and explain the
important trade-off; ask the user only when the choice changes product scope or direction. Decide
low-risk implementation defaults from repository context.
{{/interactive}}
{{#quick}}
Identify the minimum useful scope, affected capabilities, architecture fit, major trade-offs, and material risks.
Decide ordinary scope and defaults using the repository context and the shared quick rules.
{{/quick}}

Keep this intentionally lighter than design. Use a diagram or comparison only when it clarifies an
important relationship or decision.

{{#interactive}}
### 4. Approve and write

Use “Showing the proposal for approval” from the proposal prompt to show the draft and ask for
approval in a plain message. Include the recommendation, scope, approach, and any consequential
assumptions or defaults so the user can correct them. The sidebar's last line says that Start
approves the draft. For a requested change, revise the draft and ask again. Wait for approval
before writing `proposal.md`, then have it reviewed.
{{/interactive}}
{{#quick}}
### 4. Write

Write the proposal directly and record consequential assumptions and defaults.
{{/quick}}

In `## Why`, state the outcome the change must achieve, in terms the user would judge it by. When the
change fixes a problem, name the cause it addresses. When earlier changes aimed at the same goal, say
what they did and why they fell short.

{{#interactive}}
Write the approved proposal to `proposal.md` in the change folder using OpenSpec's template. After
Capabilities and before Impact, add these sections:
{{/interactive}}
{{#quick}}
Use OpenSpec's template for `proposal.md`. After Capabilities and before Impact, add these sections:
{{/quick}}

- `## High-Level Approach` describes which parts of the system change, how they fit together, and
  the key decisions. Leave implementation details for design.
- `## Out of Scope` lists explicit exclusions.
