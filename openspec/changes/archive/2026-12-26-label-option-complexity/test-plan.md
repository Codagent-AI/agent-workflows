# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change is for the define-openspec-change plugin in `human-workflows/openspec/`. It edits
instruction text and changes no code, so it needs no new automated test. No test checks the wording.
The existing suites already load the shipped `workflow.yaml` through the bundled server and test how
mode sections render. They must still pass: `npm run check` in `human-workflows/openspec/server`,
run locally during implementation. The local result is the evidence.

**Left untested:** that an agent in a real define loads the `ask-questions` skill before a question
and labels its options, that it leaves other questions unlabelled, and that quick mode asks no more
questions than before. Only live agent sessions show these, and this plan allows none. The first
real defines cover it.

## Integration Tests

None.

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: throwaway local git repositories in a temporary folder. The real plugin server over stdio and the real `openspec` CLI may be used there, with a crosscheck config in a temporary home folder, to read the step text an agent gets in each mode.
- Credentials and secrets: none needed.
- Authorized effects: local files in the throwaway repositories. Delete them afterwards.
- Live runs: none.
- Off limits: headless agent sessions, real crosschecks, Archon launches, pushes, pull requests, and the user's own agent settings, installed plugins and `~/.agent-workflows/`.
- Permitted substitutes: fake reviewers. The tester may follow the changed skill to write sample questions for the spec's scenarios. That shows the instruction is clear, not that an agent in a define loads the skill, so report those scenarios as only partly checked.
- Known risk areas: the shared line placed inside a mode section, which would hide it from the other mode; wording that reads as a reason for quick mode to ask more questions.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional obligation.

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
