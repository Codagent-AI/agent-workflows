## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change edits three places in one prompt. No code changes. The repository does not test static text, so the change adds no test. The implement step and CI run the existing suites, to show that nothing else broke.

**Already seen.** The tester model followed this wording in two sessions before the plan was written. The proposal gives the results.

**Left untested.** A full pack run with the new wording. The proposal says which later runs are read for it, and how.

## Integration Tests

None. No boundary between components changes.

## End-to-End Tests

None. The real path needs live agents, a forge and a running Archon.

## Acceptance Testing Envelope

- **Environments and sandboxes:** this repository's files, read in the run's worktree.
- **Credentials and secrets:** none needed.
- **Authorized effects:** local scratch files only.
- **Live runs:** 0
- **Required checks:**
  - **The prompt agrees with itself, checked by reading.** Read `factory-workflows/archon/.shared/commands/acceptance-test.md` whole, and `acceptance-handoff.md` beside it. The three edits in the design are in place with its wording. No other sentence asks for a document or diff to be recorded, or lets a partial read count as reading.
  - **Nothing else changed, checked by reading.** List the files the branch changes from the base branch. Outside `openspec/`, `factory-workflows/archon/.shared/commands/acceptance-test.md` is the only one. Read its whole diff. It holds the three edits and nothing else, and the only sentence removed is the recorder sentence the design replaces.
- **Off limits:**
  - any agent session, live trial or Archon run;
  - any change to an outside system, `gh` writes and force pushes included;
  - the artifacts of real runs under `~/.archon`, except this run's own;
  - runs, browsers or servers another session started, `~/.archon/config.yaml` and any credential file.
- **Permitted substitutes:** None.
- **Known risk areas:**
  - Two sentences in the prompt that say different things about recording a command whose output is cited. The recorder is still required for output that shows a behavior.
  - Requirements about how a future tester behaves are covered by the reading checks above. That no full run has used the wording is an accepted limit.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional integration, end-to-end or human-only obligation.

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
