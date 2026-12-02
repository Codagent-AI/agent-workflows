## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

The change is for the Archon pack in `factory-workflows/archon/` and the `codagent-archon` plugin in `human-workflows/archon/`. Tests cover code only. The commands, the skill, the docs and the acceptance wording are static content, and no test reads them.

## Integration Tests

### INTEG-1: the maintenance workflow's graph in dry runs
- Covers: the triage stop, the proceed path, an intake failure, a triage repair, and the end node's stop result in `maintenance-triage`, `maintenance-intake` and `pack-settings-and-run-files`; and the unchanged existing workflow in `maintenance-delivery`.
- Boundary: the new entry workflow's wiring, run by Archon's dry-run runner with the agent nodes and the scripts that push or call the forge stubbed.
- Setup: one `fixtures/*.stubs.yaml` per case under the new workflow's folder, each stating the expected outcome and the nodes the run must reach. One proceed case ends after acceptance with `stop_after: acceptance`, and another runs through finish.
- Action: `bun run test:fixtures` in `factory-workflows/archon/`.
- Assertions: after a stop, the blocks after triage are skipped and the end node's reason starts with `TRIAGE_STOPPED:`; after an intake failure, triage never runs; after a triage check failure the run fails with no repair; after a definition validation failure the definition repair runs and then the run goes on or fails as a definition does; after a stop the end node still runs; on proceed, every shared block is reached with the folder triage named. Every fixture of `codagent-implement-change` still passes unchanged.
- Execution: `bun run test:fixtures`, as part of the pack's existing test layers.

## End-to-End Tests

No new automated end-to-end test is warranted. A real run needs live agents, a public draft pull request and a real issue read, which is too costly and too slow for a test that runs on every change. The acceptance pass covers it through the live trials its envelope allows.

## Acceptance Testing Envelope

- Environments and sandboxes: this checkout and its worktrees; scratch git repositories, with and without an `openspec/` folder; and the repository `pacaplan/archon-live-trial` through the pack's live-trial script, extended with a `--target` mode, where the pass may start `codagent-implement-maintenance` runs. Run one live trial at a time, because the machine has 16 GB of memory. Leave Chrome and server processes that other sessions started alone.
- Credentials and secrets: the GitHub login or token the Archon forge already uses, and the role bindings in the Archon config. Bind every role alias the pack uses before a trial, since an unbound alias falls back silently to its tier's default. Never print a token or a credentials file.
- Authorized effects: live trials of the new workflow on `pacaplan/archon-live-trial` with a plain text target and with throwaway issues the pass creates there, including one issue triage should stop on and one it should proceed on. Each trial spends usage on every role's provider and opens a public draft pull request. Cleanup is required: close each throwaway issue, close each trial pull request and delete its branch with `bun run live-trial cleanup <branch>`, and remove any scratch repository the pass created.
- Off limits: every other repository; production data; the main checkouts of any repository, which stay on `main`; installing or reinstalling the plugin on the person's machine; and processes another session started.
- Permitted substitutes: the fake forge and fake `openspec` the pack's tests use, for a failure a live forge cannot produce, such as a forge plugin without the web URL read or a failed comment read. Real `openspec` is used in the live trials and for any archive check in a scratch repository.
- Known risk areas: the repeated wiring against the 50-token lint rule; triage stopping too often or too rarely; the real `openspec` behaving differently from the fake in a repository with no `openspec/` folder; the forge plugin's support for the web URL read; the item key's accepted characters; a relaunch over the branch a stopped run left behind; and a complete rename with no reference to the skill's former name outside archived changes.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A stop ends the run and leaves nothing | INTEG-1 | — | — |
| Triage returns one verdict | INTEG-1 | — | — |
| A failed read fails the run | INTEG-1 | — | — |
| Proceed writes an OpenSpec change without specs | INTEG-1 | — | — |
| Later nodes read the folder triage wrote | INTEG-1 | — | — |
| The existing workflow is unchanged | INTEG-1 | — | — |
