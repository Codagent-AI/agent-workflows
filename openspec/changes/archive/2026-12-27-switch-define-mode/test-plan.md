# Test plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration obligations, the acceptance testing envelope, and exceptional human-only obligations.

The change crosses one boundary worth an integration test: a mode saved by one call and session, read by later ones, through to the committed state file. The existing suites in `human-workflows/openspec/server/test/` already run that path with a real git repository and a fake `openspec`. No new end-to-end test is needed. The existing one over stdio covers the tool's arguments and the bundle, and this change adds no argument.

No test checks the wording of a prompt, a skill, a tool description or the instructions in a refusal. Tests tell the modes apart with the marker text of the test workflow.

## Integration Tests

### INTEG-1: An interactive define switches to quick and stays quick to the finish
- Covers: A define keeps its mode; A switch to quick mode is saved; Steps after a switch say where it happened
- Boundary: `next_step`, the saved state file, prompt rendering, and the finish commit, across sessions
- Setup: a temporary git repository on a feature branch with an `origin` remote and a known default branch, so that an interactive finish would push, the fake `openspec` and `gh`, and the test workflow with a marked section for each mode
- Action: start an interactive define and complete proposal and specs. In a second session, resume at design with the mode set to quick. In a third session, resume with no mode, then complete each remaining step without passing `publish`
- Assertions: the switch returns design with the shared and quick markers and none of the interactive ones. The state file records quick, the design step as where it switched, design as current, and the same completed steps. Every later step has quick markers only and names the design step as where it switched. The finish commits the change folder, `origin` gets no new branch, and `gh` is not called
- Execution: `npm run check` in `human-workflows/openspec/server`, in CI

### INTEG-2: A call that cannot switch changes nothing
- Covers: A switch to quick mode is saved; A completing call does not switch the mode
- Boundary: `next_step`, the `openspec` subprocess, and the saved state file
- Setup: as in INTEG-1, with an interactive define in progress and its current artifact written
- Action: call `next_step` with the mode set to quick and no `start`. Then resume with the mode set to quick while the guidance fetch fails. Then make the same resume with the fetch working
- Assertions: the first two calls are refused and the state file's bytes are unchanged after each. The third switches the define
- Execution: `npm run check` in `human-workflows/openspec/server`, in CI

The current tests in `guidance.test.ts` that resume an interactive define, or one with no saved mode, as quick and expect it to stay interactive must change. Keep what else they cover: an interactive define and one with no saved mode, each resumed with no mode, stay interactive. A quick define resumed as interactive stays quick. A define with no saved mode switches when resumed as quick. `define.test.ts` and `guidance.test.ts` are at the lint limit for length, so put new tests in `specs.test.ts` or another existing suite with room.

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: temporary git repositories with an `openspec/` folder, and the built `human-workflows/openspec/plugin/server.mjs` driven over stdio by a script, with the installed `openspec` CLI. The start check needs a crosscheck config and `acpx` on `PATH`. A temporary config and a stub `acpx` are enough
- Credentials and secrets: none needed
- Authorized effects: files and commits in temporary repositories, removed afterwards
- Live runs: 0. No crosschecks with real reviewers, no agent sessions, and no Archon launches
- Required checks: by reading the text the built server returns, for a define switched at each of the five steps, confirm that it holds no instruction to get the person's approval, and that the switch note and the quick instructions do not contradict each other. By reading `quick-define/SKILL.md`, `define/SKILL.md` and the interactive `every_step` text, confirm that they agree on when to switch
- Off limits: the user's own crosscheck config, installed plugins, and defines in progress, and pushing to any remote
- Permitted substitutes: a stub `acpx` and a stub `gh`
- Known risk areas: a step reissued halfway, mostly at proposal and approach review, where a crosscheck may already have run

Left untested, because no agent session is allowed: whether an agent switches when the person asks it to take over, stays interactive after an ordinary approval, picks `quick-define` in a new session, and keeps the person's earlier decisions.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A define keeps its mode | INTEG-1 | — | — |
| A switch to quick mode is saved | INTEG-1, INTEG-2 | — | — |
| Steps after a switch say where it happened | INTEG-1 | — | — |
| A completing call does not switch the mode | INTEG-2 | — | — |
