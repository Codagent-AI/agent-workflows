---
name: spec
description: >
  Drives interactive requirement discovery to produce spec files.
  Use when the user says "spec this", "write specs", "create specs", or "run the spec skill".
---

# Spec

Turn the proposal's capabilities into testable behavioral requirements through collaborative
discovery. Specifications define observable behavior, not architecture or implementation.

Do not write a capability's spec until you have presented its new details and the user has approved
them.

## Process

1. Read the proposal and related existing specifications. Use the proposal's capability names to
   determine the new or modified spec files. For modified capabilities, locate the current requirement
   blocks before drafting the delta.
2. Work through capabilities one at a time. Use `define-openspec-change:ask-questions` to resolve material behavior,
   boundaries, errors, and edge cases. Ask only questions that affect observable behavior or scope,
   recommend a default when useful, and do not use a generic approval question as discovery.
3. Ask for approval of each capability by presenting only its new details. New details are behavior,
   boundaries, errors, defaults, or decisions that the user has not already explicitly asked for or
   agreed to earlier in the conversation, for example in the proposal. Do not spell out what only
   writes out an earlier decision in spec format, or what follows from basic logic in writing the
   scenarios. If the capability has no new details, say so in one line and ask for approval.
   - At the first capability, tell the user once that two other forms are available. The short form
     is the complete list: one plain line per requirement and no scenarios, followed by the defaults
     you inferred and any decision that needs the user's call. The long form is the full
     requirements and scenarios.
   - Once the user asks for a form, use it for the remaining capabilities unless they ask otherwise.
   - Approving a summary approves the requirements it covers. Derive the written scenarios only from
     what was already agreed plus the details you showed, adding no new behavior. If the user later
     asks for the full version, show it and revise the spec file to match their feedback.
4. After approval, write the spec file using the format below. Continue until each proposal capability
   has a corresponding spec.

If behavior depends on an unresolved architectural choice, specify as much as is currently knowable and
add `<!-- deferred-to-design: <reason> -->` to the affected scenario. The design phase will complete or
revise it. Do not ask architecture or implementation questions during specification.

Report the relative paths created. Do not invoke another lifecycle skill.

## OpenSpec format

- Use one file per capability: `specs/<capability>/spec.md`.
- Write normative requirements with SHALL or MUST.
- Use `### Requirement: <name>` and at least one `#### Scenario: <name>` per requirement.
- Scenarios describe observable WHEN/THEN behavior. Exactly four hashes on scenario headings are
  required by the parser.
- Avoid scenarios about file contents, configuration structure, or skill text unless those are the
  actual public contract.

Use delta sections as applicable:

- `## ADDED Requirements` for new behavior.
- `## MODIFIED Requirements` for changed behavior. Copy the entire existing requirement block and all
  scenarios before editing it.
- `## REMOVED Requirements` with **Reason** and **Migration**.
- `## RENAMED Requirements` with FROM and TO.

```markdown
## ADDED Requirements

### Requirement: <name>
<normative behavior>

#### Scenario: <name>
- **WHEN** <condition>
- **THEN** <observable result>
```
