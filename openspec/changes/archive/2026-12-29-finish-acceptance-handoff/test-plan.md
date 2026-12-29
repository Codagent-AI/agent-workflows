# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change is for the Archon pack in `factory-workflows/archon/`. Commands below run from that folder. The CI statement and the handoff check are small functions that unit tests cover. The integration tests cover the scripts as the workflow runs them, and the graph. No test reads a prompt.

## Integration Tests

### INTEG-1: The CI wait script reports the CI statement
- Covers: The handoff is told whether CI holds the round back
- Boundary: the `wait-ci` script, its environment inputs, the forge command and the files it writes
- Setup: a temporary git repository and the existing fake `archon` command, with a pull request that has no checks. The case must not wait in real time for the no-checks period. If the script cannot take a controlled clock, test the statement and the report through the functions it calls, and run the script itself on a result that settles at once, such as a failed check.
- Action: run the script for a round
- Assertions: the output has the required fields and the statement, `ci/round-<n>.md` starts with the same statement, and the report below it is as before
- Execution: `bun test tests/`, in an existing test file

### INTEG-2: The handoff check script reads a round's files
- Covers: An unfinished handoff is finished once by its tester
- Boundary: the check script, its environment inputs, and a real artifacts folder with evidence records
- Setup: temporary artifacts folders: a complete round; a round with no handoff and no status; round 2 with only `exploration-log-round-2.md`; a round with no files and a faulty command record; a complete round with a faulty command record; a complete round that also has the current round's numbered log; a `READY` round with a short tested revision; a `NOT_READY` round with no tested revision
- Action: run the script on each folder
- Assertions: `ok` is true for the complete round, the complete round with only a faulty record, and the `NOT_READY` round with no tested revision, and false for the others; `problems` names each missing or malformed file, the numbered log and, when `ok` is false, the faulty record; the script exits 0 each time
- Execution: `bun test tests/`, in an existing test file or a new one if the file has no room

### INTEG-3: Both blocks wire the statement and the finishing step
- Covers: The handoff is told whether CI holds the round back; An unfinished handoff is finished once by its tester
- Boundary: the workflow YAML of the acceptance and feedback blocks
- Setup: the parsed workflows, as the existing wiring tests load them
- Action: read the nodes
- Assertions: in each block the handoff takes the statement from its own CI wait with a literal fallback; the finishing step runs only when the check is not ok, resumes the handoff's session, and has the same role and result schema; the gate depends on the check and the finishing step and has the `none_failed_min_one_success` trigger rule; each CI wait requires the statement in its output
- Execution: `bun test tests/`, in the existing wiring tests

### INTEG-4: The graph finishes a handoff only when it is unfinished
- Covers: An unfinished handoff is finished once by its tester
- Boundary: the engine's dry run of the whole workflow
- Setup: fixtures with stubs. In one the acceptance check is not ok. In one the retest's check is not ok. The other fixtures stub the check as ok and leave the finishing step without a stub.
- Action: run the fixtures
- Assertions: with a check that is not ok, the finishing step and then the gate are reached, and the finishing step's prompt has the stubbed problems; with a check that is ok, the gate is reached without the finishing step; the handoff's prompt has the stubbed CI statement
- Execution: `bun run test:fixtures`

## End-to-End Tests

None. A run with real agents is the only end-to-end journey, and this plan authorizes none.

## Acceptance Testing Envelope

- Environments and sandboxes: the change's worktree, temporary git repositories, and the pack's dry-run fixtures with a throwaway engine home
- Credentials and secrets: none needed
- Authorized effects: none outside the machine. The tester may run the pack's scripts by hand on artifacts folders it makes in its scratch folder.
- Live runs: 0
- Required checks:
  - Read `.shared/commands/acceptance-test.md`, `acceptance-handoff.md` and `finish-handoff.md` in full, as the tester would meet them in one session. Check that no instruction still tells the tester to stop without writing its files, that none contradicts the CI statement for a pull request with no checks, and that none makes a faulty evidence record a reason for not ready.
  - Compare each row of the design's CI statement table with what the script says for that result, and check that no row that holds the round back can be read as the opposite.
- Off limits: real pull requests, the live-trial repository, any engine home in use, running workflows, and servers that other sessions started
- Permitted substitutes: the fake `archon` command for the forge
- Known risk areas: a misread CI result when there are no checks; a log saved with the round's number; a `READY` line without a full SHA; the retest block, which wires its own copies of the nodes. No agent has tried the new prompts. Whether a real tester follows them stays untested here.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| The handoff is told whether CI holds the round back | INTEG-1, INTEG-3, INTEG-4 | - | - |
| An unfinished handoff is finished once by its tester | INTEG-2, INTEG-3, INTEG-4 | - | - |
