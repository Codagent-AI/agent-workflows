# Test Plan

## Coverage Strategy

Most of this change is names, prompts and docs in `human-workflows/openspec/` and `human-workflows/archon/`. The root `AGENTS.md` forbids tests of static content, so none of that gets a test. The code changes are in `human-workflows/openspec/server/src/`: the switch when the proposal completes, the mode named in every returned step, and the instruction added on the call that hands a define over. The specifications remain the source of their unit-test requirements. The refusals at later steps, for a change with no specs, and for a missing proposal are cheap to cover in the existing server suites, and so is whether the handover instruction is present on the switching call only. Test which branch ran, not the wording.

Two integration tests cover what the switch must get right across calls and sessions. The existing tests of the review answer script in `factory-workflows/archon/tests/review-send.test.ts` run it by path, so they show that the renamed folder is whole. No end-to-end test is added: the stdio test that starts the shipped bundle already covers the entry point, and CI checks that the bundle matches the source. Implementation runs `claude plugin validate` on both changed plugin folders, as their rules ask.

## Integration Tests

### INTEG-1: A quick define switches to interactive when its proposal completes
- Covers: "Completing the proposal can switch the mode"; "A define keeps its mode"; "Later handed back"
- Boundary: `next_step`, the saved state file, the step renderer and the OpenSpec CLI stub, across sessions
- Setup: the fixture repository and stub `openspec` that `server/test/specs.test.ts` uses, with a workflow that has different text for each mode
- Action: hand an interactive define over at the proposal step, complete that step with the mode set to interactive while the guidance fetch fails, repeat it with the fetch working, resume in a new session, complete the specs step, then hand over again at the design step
- Assertions: the failed call changes nothing in the state file. The second call returns the specs step with the interactive text and none of the quick text. The state file holds interactive, the proposal step as completed, and no switch step. The new session and the next step stay interactive and mention no switch. The second handover records the design step as where it switched.
- Execution: `server/test/specs.test.ts`, in `npm test` in `human-workflows/openspec/server`, locally and in CI

### INTEG-2: An interactive define switches to quick when its proposal completes
- Covers: "Completing the proposal can switch the mode"; "Steps after a switch say where it happened"
- Boundary: the same as INTEG-1
- Setup: the same as INTEG-1
- Action: complete the proposal step of an interactive define with the mode set to quick, then resume in a new session
- Assertions: one call returns the specs step with the quick text and none of the interactive text. The state file holds quick, the proposal step as completed and as where it switched. The new session is quick at the specs step.
- Execution: the same as INTEG-1

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: a throwaway git repository in a temporary folder, with an `openspec/` folder, and the committed `plugin/server.mjs` from the branch, driven over stdio.
- Credentials and secrets: none needed.
- Authorized effects: files in the temporary folder only. Remove it afterwards.
- Live runs: 0. No agent sessions, no reviewer runs and no Archon launch.
- Required checks:
  - Read the text `next_step` returns for the proposal step in each mode. In quick mode, the confirmation says what approving starts, covers a launch that cannot happen, and offers the options in the order the spec gives, without the option to work through the rest when there are no specs. In interactive mode, the offer comes with the approval of the review's updates, in the order the spec gives. It covers a launch that cannot happen, a review with no successful reviewer, and a change that replaces the approach. In both, the agent is told to pass the mode when the person picks the other path, and to check the returned one. No other sentence in either text says the opposite.
  - Hand a define over at the design step. The returned text has the instruction to say once what is left, and no new request for approval. The next step, and a later resume, do not have the instruction.
  - Compare the interactive text of the specs, test-plan and approach-review steps with what `main` returns. It differs only by the line that names the mode. The design step also has the sentence about declined findings and the working note.
  - Search the tracked files for `quick-define`, `review-run`, and `define` used as a skill name. What is left is archived changes, past changelog entries, the `quick-define` capability folder, sample run IDs in the pack's tests, this change's documents, the MCP server name, and one scenario title in `openspec/specs/define-step-sequencing/spec.md`.
  - Read the skill descriptions, the docs and the manifests together. They agree on the two ways to develop and on when each skill starts, and every relative link to a renamed folder resolves.
- Off limits: the person's own checkout, their Archon home, their installed plugins, and the other changes under `openspec/changes/`.
- Permitted substitutes: a stub `acpx` and a stub crosscheck config, as the existing server tests use, where starting a define needs them.
- Known risk areas: text that tells the agent not to ask, close to text that tells it to ask. An agent that forgets to pass the mode when the person picks B. Accepted limitation: no agent has tried the new instructions, so whether an agent picks the right skill, writes a clear approval message, and carries out each option is untested.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| Completing the proposal can switch the mode | INTEG-1, INTEG-2 | - | - |
| A define keeps its mode | INTEG-1 | - | - |
| Steps after a switch say where it happened | INTEG-2 | - | - |
