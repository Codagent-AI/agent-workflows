# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change edits instructions in one skill and one guide. It changes no code, so it needs no new automated test. The repository does not test prompt wording. Answers already use option IDs, and the existing tests of the answer check cover that.

## Integration Tests

None.

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: a local checkout of the branch.
- Credentials and secrets: none needed.
- Authorized effects: local scratch files only.
- Live runs: 0. No agent sessions are authorized.
- Required checks: read `human-workflows/archon/plugin/skills/review-run/SKILL.md` in full, and compare it with its version on the base branch and with this change's spec. Check that:
  - the rule for an individual question is stated once and covers High items, Medium and Low items, and items the skill raises;
  - no sentence still suggests that the first option shown, or option A, is always the factory's;
  - no other rule of the skill was lost or changed;
  - the skill does not point to a skill in another plugin;
  - "Review in conversation" in `docs/reviewing-a-run.md` describes the order and labels as the skill does.
- Off limits: runs waiting for a review answer, and any pull request or issue outside this change's own.
- Permitted substitutes: the tester may follow the instructions itself on made-up round data that covers the spec's scenarios, including agreement and disagreement with the factory. It must say that it played the agent. This shows that the instructions are clear, not that an agent follows them.
- Known risk areas: the round's data lists the factory's recommendation first, so an agent that keeps that order puts the wrong option first when it disagrees.

Not tested before merge: whether an agent that reads the new wording follows it. The next reviews in conversation show that.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| None beyond the acceptance pass | — | — | — |
