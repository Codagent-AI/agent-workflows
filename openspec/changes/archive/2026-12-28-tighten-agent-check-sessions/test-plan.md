# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

The change edits instructions and documents of the Archon pack in `factory-workflows/archon/` and
nothing else. No script, workflow file or setting changes, and the repository does not test prompt
wording. So there is no code to add a test for. Add no test that checks whether a prompt contains
certain text. The pack's existing checks still have to pass, and the implement step and CI run them.

## Integration Tests

None. No boundary between components changes.

## End-to-End Tests

None. Only a full run with a tester that starts an agent would show the new behavior. That needs live
agents, and this plan allows none.

## Acceptance Testing Envelope

- Environments and sandboxes: the run's own worktree, for reading, and local scratch files.
- Credentials and secrets: none needed.
- Authorized effects: none outside scratch.
- Live runs: 0
- Agent sessions: none.
- Required checks:
  - By reading: take each requirement in the change's specs, and find the sentence in the pack that tells an agent to do it. Read `.shared/agent-checks.md`, `.shared/commands/acceptance-test.md`, `.shared/commands/acceptance-handoff.md`, `.shared/verify-behavior.md` and `feedback/commands/address-feedback.md` in `factory-workflows/archon/` in full. Report any requirement with no sentence, and any two files that disagree, above all on whether an inconclusive check holds a round back.
  - By reading: compare `.shared/agent-checks.md` with its version on the base branch. Report any rule that was lost and that the specs do not change.
  - By reading: check that `docs/implementing-a-change.md`, `docs/reviewing-a-run.md`, `docs/workflow-reference.md` and `factory-workflows/archon/AGENTS.md` agree with the new rules.
- Off limits: other Archon runs, the outer run's own records, and any remote change.
- Permitted substitutes: None.
- Known risk areas:
  - A rule that reads as covering a real defect, so that a tester could call a product problem a badly run check.
  - The three kinds of open check in `acceptance-test.md`. A reader has to be able to tell which kind they have.
  - Accepted limit: no agent has tried the new instructions. Whether testers follow them shows only in later runs, as `proposal.md` describes.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional integration, end-to-end or human-only obligation.

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
