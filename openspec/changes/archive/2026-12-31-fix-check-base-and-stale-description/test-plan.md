# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

Most of this change is instructions in prompts and a skill. The repository never tests their words, so
no test may check them. Only the page edit is code. The existing dry-run fixtures cover the
workflow graph, which does not change, and must still pass.

## Integration Tests

### INTEG-1: A partial correction to a "Not tried live" line reaches the ranking
- Covers: `review-handoff`, "The page review returns edits that a script applies", the scenarios "Correction gives one part of a "Not tried live" line" and "New "Not tried live" line lacks a part".
- Boundary: the page review's edits, the script that applies them, and the ranking files it reads and writes.
- Setup: the ranking and artifacts folder the existing page review tests build in a temporary repository.
- Action: apply `live` edits that name a line and give only the tests, then only the feature, and a `live` edit with no ID that gives only the tests. Shape the edits as the schema returns them: the unused field is an empty string, and each edit has an `item`. Use an `item` of empty strings on one edit that names a line, and an `item` with a title on the edit with no ID.
- Assertions: the named line has the new part and keeps the other part and its sources. No skip is recorded for those edits. The edit with no ID adds no line and its skip is recorded on the factory item. A `replace` that sets a title to an empty string is still skipped, as the existing test asserts.
- Execution: `bun test tests/` in `factory-workflows/archon/`, in the existing page review test files. The case in `tests/page-review.test.ts` that expects a partial `live` edit to be skipped changes to expect the new result. That file is near its 500-line limit, so new cases go in `tests/page-review-mends.test.ts`.

## End-to-End Tests

None. A run of the workflow with real agents is the only end-to-end path for the prompts, and it is a live run that this plan does not allow.

## Acceptance Testing Envelope

- Environments and sandboxes: a local checkout of this repository, temporary git repositories, and local dry runs of the workflows with stubbed agents.
- Credentials and secrets: none needed.
- Authorized effects: local files only.
- Live runs: 0. No agent sessions, no Archon run with real agents and no change to a forge.
- Required checks:
  - Read every changed prompt, `.shared/verify-behavior.md` and the launch skill in full, against the specs and against each other. Look for two instructions that disagree on which branch a check compares with, on what the implementor, the judge and the audit do with a row that names another branch, on when a merge is allowed, and on what the description leaves out. Read the unchanged prompts that touch the same subjects too: `repair-checklist.md`, `acceptance-fix.md`, `fix-pr.md` and `rank-review.md`.
  - Preview the changed prompts with a local dry run and confirm that the branch name replaces the variable in each prompt that names it. The existing fixtures reach these steps. Use both entry workflows where the step is in both.
- Off limits: real pull requests, issues, other Archon runs and their worktrees, the installed plugins and the Archon home of this machine.
- Permitted substitutes: a throwaway Archon home and a temporary repository, as the fixture runner uses.
- Known risk areas: page edits that are dropped without the person knowing; a rule stated in one prompt and contradicted in another; a wrongly planned row that keeps the completion check from passing.

What stays untested: no agent follows the new instructions in this plan. That covers which branch agents compare with, what they do with a wrongly planned row, that no other branch is merged, what the description leaves out, and that the launch skill passes the base of an open pull request. The proposal says which later runs show it.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| `review-handoff`: The page review returns edits that a script applies | INTEG-1 | — | — |
