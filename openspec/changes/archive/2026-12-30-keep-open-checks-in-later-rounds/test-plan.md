## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

Almost all of this change is prompt text, which the repository does not test. The one piece of code is the wiring that carries the chosen journeys to the retest step. An existing dry-run fixture covers it with a changed assertion.

## Integration Tests

### INTEG-1: The chosen journeys reach the retest step
- Covers: "The tester is told what the round covers", scenario "Person asks for a retest"
- Boundary: the journeys that `start-round` returns, the feedback block's inputs, and the resolved instructions of the retest step
- Setup: the `feedback-retest` fixture, whose stubbed `start-round` gives one journey with a marker as its title. The marker appears in no prompt, workflow or other fixture value
- Action: run the workflow's dry-run fixtures
- Assertions: the retest step's resolved instructions contain the marker. This takes the place of the recorder marker on that step in this fixture, because Archon takes one expected text per step. `feedback-retest-unfinished` keeps the recorder assertion. The run reaches the same nodes as before
- Execution: `bun run test:fixtures` in `factory-workflows/archon/`, in CI

## End-to-End Tests

None. A dry run cannot reach a second acceptance round, and a real one needs agents. The next runs of the pack show whether testers follow the new instructions, as the proposal describes.

## Acceptance Testing Envelope

- Environments and sandboxes: a throwaway copy of the pack in scratch
- Credentials and secrets: none needed
- Authorized effects: local scratch files only
- Live runs: 0. No agent sessions
- Required checks:
  - Read the tester's instructions as each of the two callers would give them, with the caller's scope text in place, and the handoff instructions after them. Follow them on paper for seven cases. (1) Round 2 of an ordinary acceptance, with a retest note that names one behavior and a different required check left open in round 1. (2) A first round whose required check has an agent follow a skill that runs a validator. (3) A round whose only open check needs a credential the run lacks. (4) A review retest of one journey while another required check is open. (5) An ordinary round whose tester has left a check open only because the round was about the fix, both before the CI wait and at the handoff, and how the next round learns of it. (6) A review retest whose journey needs an agent check that is inconclusive after its repeat. (7) The two sides of the suite ban: an older plan that asks acceptance to rerun the project's suite, and a tester who follows instructions that run the tests. For each, say what the tester must do, whether it may report ready, and which line says so. Report any line that points the other way.
  - Compare the old and new text for review retests. Every exception the old command and handoff gave a review retest still reaches the retest step. None of them is left where an ordinary tester reads it.
- Off limits: live trials, `~/.archon`, other runs and their worktrees, and any push or pull request beyond this run's own
- Permitted substitutes: None
- Known risk areas: an earlier change set the right rule, and testers misread which kind of round they were in. A leftover condition in the shared text would bring that back. The first round, later rounds, the retest and the handoff read overlapping text, so look for sentences that disagree about readiness, open checks or the suite ban.

Left untested before merge: whether a real tester follows the new instructions. No agent will have tried them.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| The tester is told what the round covers | INTEG-1 | — | — |
