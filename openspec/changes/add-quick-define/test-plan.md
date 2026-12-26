# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change is for the define-openspec-change plugin in `human-workflows/openspec/`. All automated
tests are local. They go in the existing suites in `human-workflows/openspec/server/test/` and use
the fake `openspec` and other fake CLIs there. No test checks the wording of a shipped prompt, step
file or skill. Tests of mode sections use made-up marker text in a fixture workflow.

The path from a real request to a launched Archon run is not tested. It needs full agent runs, which
this plan does not allow. The first real use covers it.

## Integration Tests

### INTEG-1: A quick define keeps its mode from start to finish
- Covers: A define has a mode; A define keeps its mode; A step's text fits the define's mode
- Boundary: `next_step`, the state file on disk, and a fixture workflow with sections for both modes in a prompt, a step file and the shared text
- Setup: the suites' temporary git repository and fake CLIs
- Action: start a define in quick mode, resume it partway with no mode, and complete each step with publishing off at the end. Do the same for an interactive define, and resume it with the mode set to quick
- Assertions: the state file records the mode. Each step's text holds the shared and own-mode markers in order and none of the other mode's. A resume keeps the mode and names it. The finish commits the change folder. A state file with no mode goes on as interactive
- Execution: `npm run check` in `human-workflows/openspec/server`, locally and in CI

### INTEG-2: A quick define with no specs
- Covers: A quick define with no specs skips the specs step; Each step's file is checked before advancing; The change is validated before it is committed
- Boundary: `next_step`, the change's `.openspec.yaml`, and the finish check
- Setup: as INTEG-1, with `skip_specs: true` in the change's `.openspec.yaml` and no spec file
- Action: complete the proposal step and go on to the finish, once for a quick define and once for an interactive one
- Assertions: the quick define goes from proposal to design and commits with no spec file. The interactive define is refused at the specs step and names the missing file
- Execution: `npm run check` in `human-workflows/openspec/server`, locally and in CI

## End-to-End Tests

### E2E-1: The shipped server starts a quick define
- Covers: A define has a mode; The workflow file is checked at startup
- Surface: the committed `human-workflows/openspec/plugin/server.mjs` over stdio, with the shipped `workflow.yaml` and step files
- Setup: the bundle suite's temporary repository and fake CLIs
- Journey: a client lists the tools, then starts a define in quick mode
- Assertions: `next_step` accepts the mode, the shipped workflow loads, the state file records quick, and the returned text holds no section markers
- Execution: `npm run check` in `human-workflows/openspec/server`, locally and in CI

## Acceptance Testing Envelope

- Environments and sandboxes: throwaway local git repositories in a temporary folder. The real plugin server over stdio and the real `openspec` CLI may be used there, with a crosscheck config in a temporary home folder.
- Credentials and secrets: the agent CLI's existing sign-in, for the trigger checks only. Never print or copy it.
- Authorized effects: trigger checks. Each one sends one short request to a headless agent session with this branch's `define-openspec-change` and `codagent-archon` plugins loaded, in a throwaway repository, and is stopped as soon as the agent picks a skill or starts to work without one. Each uses a little of the subscription. Delete the throwaway repositories afterwards.
- Live runs: 8 trigger checks in total, across all acceptance rounds. No other live run.
- Off limits: a full quick define by an agent, real crosschecks, Archon launches, pushes, pull requests, and the user's own agent settings, installed plugins and `~/.agent-workflows/`.
- Permitted substitutes: fake reviewers and a local bare repository as `origin`. If the agent CLI is not available, read the descriptions and report the trigger as untested.
- Known risk areas: an instruction to ask the user left outside a section, which would reach quick mode; interactive text changed by accident while it moves into sections; the trigger competing with `define` and `implement-on-archon`.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A define has a mode | INTEG-1 | E2E-1 | — |
| A define keeps its mode | INTEG-1 | — | — |
| A step's text fits the define's mode | INTEG-1 | — | — |
| A quick define with no specs skips the specs step | INTEG-2 | — | — |
| Each step's file is checked before advancing | INTEG-2 | — | — |
| The change is validated before it is committed | INTEG-2 | — | — |
| The workflow file is checked at startup | — | E2E-1 | — |
