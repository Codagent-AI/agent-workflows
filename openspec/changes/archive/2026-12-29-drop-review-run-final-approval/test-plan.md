# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change edits instructions in one skill and the two documents that describe it. It changes no code, so it needs no new automated test. The repository does not test prompt wording. `factory-workflows/archon/tests/review-send.test.ts` already covers how the script checks, refuses and sends an answer.

## Integration Tests

None.

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: a local checkout of the branch.
- Credentials and secrets: none needed.
- Authorized effects: local scratch files only.
- Live runs: 0. No agent sessions are authorized.
- Required checks: read `human-workflows/archon/plugin/skills/review-run/SKILL.md` in full, and compare it with its version on the base branch and with this change's spec and design. Check that:
  - no sentence still asks for approval of the complete answer;
  - every decision the answer can carry (merge or feedback, each item, each issue filing) is asked before the skill sends;
  - a person who says "answer for me", at the start or partway through, is still asked about a merge or public issue they have not seen recommended;
  - the warning about what a merge would drop is still there;
  - the skill writes every pick into the choices file for a merge too, compares the output of `--check` with the person's decisions, and says what it sent;
  - no other rule of the skill was lost or changed;
  - `docs/reviewing-a-run.md` and `human-workflows/archon/README.md` describe the ending as the skill does.
- Off limits: runs waiting for a review answer, and any pull request or issue outside this change's own.
- Permitted substitutes: the tester may follow the instructions itself on made-up round data that covers the spec's scenarios, and may run `send-answer.sh --check` with a stand-in `archon` command that serves that data. It must say that it played the agent. This shows that the instructions are clear, not that an agent follows them.
- Known risk areas: a merge with no work requested, where the merge must be asked once and not twice; an agreed batch that recommends a fix, which cannot be confirmed together with a merge; a declined merge with no work, where nothing can be sent; and a Low follow-up issue that the script adds by default.

Not tested before merge: whether an agent that reads the new wording follows it. The next reviews in conversation show that.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| None beyond the acceptance pass | — | — | — |
