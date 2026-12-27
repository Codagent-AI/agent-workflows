## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change edits prompts, one step of the define plugin, one new shared document and docs. No script changes. The repository does not test static text, so the change adds no test. The implement step and CI run the existing suites, to show that nothing else broke.

**Left untested.** No agent will have followed the new wording when this merges. That a tester makes every required check, carries an open one into a later round, leaves an approved tool alone and runs a valid agent check can only be seen in a real run of the pack. A live trial would cost usage on every role and would still show one case at most. The next five runs are read for it, as the proposal says.

## Integration Tests

None. No boundary between components changes.

## End-to-End Tests

None. The real path needs live agents, a forge and a running Archon.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - this repository's files, read in the run's worktree;
  - scratch repositories, with the define plugin's server run over stdio, the real `openspec` command and a crosscheck config in a temporary home folder.
- **Credentials and secrets:** none needed.
- **Authorized effects:** local scratch files only.
- **Live runs:** 0
- **Required checks:**
  - **The prompts agree, checked by reading.** For each row of the table in the design's "Where each rule lives", read every file it names, whole, and compare what they say about the rule. Then search `factory-workflows/archon/`, `human-workflows/` and `docs/` for any other text that contradicts it. Record, for each row, the files read and what was found.
  - **No rule was lost, checked by reading.** Compare `factory-workflows/archon/.shared/commands/acceptance-test.md` with its version on the base branch, section by section. Every rule that was removed is stated elsewhere in the new prompt, or the design says it goes.
  - **The define step still loads.** In a scratch repository, take a define to its test plan step through the plugin's real server, once interactive and once quick. Each returned text has the new part, and neither has a section marker or the other mode's text.
- **Off limits:**
  - any agent session, live trial or Archon run;
  - any change to an outside system, `gh` writes and force pushes included;
  - real crosschecks;
  - the artifacts of real runs under `~/.archon`, except this run's own and except to read them;
  - runs, browsers or servers another session started, `~/.archon/config.yaml` and any credential file.
- **Permitted substitutes:** the fake `archon`, `gh` and `openspec` commands and fake reviewers the existing suites use.
- **Known risk areas:**
  - Two prompts that say different things about one rule. An earlier change in this area failed that way.
  - A rule the person's Retest should not follow. Retest uses the same tester prompt and must still run only the journeys it was given.
  - Text for one define mode reaching the other.
  - That no agent has followed the new wording is an accepted limit. Requirements about how a future tester behaves are covered by the reading checks above.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional integration, end-to-end or human-only obligation.

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
