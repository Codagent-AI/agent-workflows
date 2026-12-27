# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

All automated tests cover `.claude/skills/scheduled-maintenance/maintenance.mjs`. They go in `factory-workflows/archon/tests/`, which already tests a script from `human-workflows/archon/`. They run the script as a subprocess with a temporary home folder, `MAINTENANCE_NOW` for the date, and stand-in commands on `PATH`. No test checks the text of `SKILL.md`.

No automated end-to-end test is planned. The real path needs herdr, Claude and launchd on the maintainer's Mac. Acceptance covers it.

## Integration Tests

### INTEG-1: The morning check acts on saved state and herdr's sessions
- Covers: when a cycle is due, which session gets the prompt, undelivered prompts, interrupted cycles, the weekly reminder
- Boundary: the script, its files on disk, and the `herdr` and `osascript` subprocesses
- Setup: temporary home folder with saved cycle files, a controlled date, a stand-in `herdr` that returns recorded JSON and records its calls, and a stand-in `osascript` that records its calls
- Action: run `maintenance.mjs check` for each situation: not due, due, no earlier cycle, 14 calendar days with a later start time of day, named tab free, busy, missing or without Claude, owner working, idle, blocked, unknown or gone, another session in the owner's pane, waiting for less than and for at least 7 days, herdr missing or failing, Claude not starting to work, unreadable cycle file
- Assertions: the pane that got a prompt, if any; whether a notification was shown and which reason and tab it carries; the saved state after the check
- Execution: `bun test tests/` in `factory-workflows/archon`, in the CI job `archon`

### INTEG-2: The cycle's state across sessions
- Covers: one open cycle at a time, running by hand, taking over, waiting, ending a cycle, supervised merges
- Boundary: concurrent script processes and the cycle files on disk
- Setup: temporary home folder, stand-in `herdr` and `osascript`, two session IDs
- Action: run `begin` from both sessions at the same time; then `begin` from the second session with the first open, with `--take-over`, with the first gone, and from a new session in the first one's pane; `wait` with and without `--keep-working`, `continue` and `status`; `supervised` for each kind; `end`; then a second cycle on the same date
- Assertions: exactly one process opens the cycle; the other is told which tab has it; ownership changes only with `--take-over` or when the owner is gone; `wait` and `end` show a notification that names the tab, and only plain `wait` changes the state; each kind of merge needs supervision until it is recorded, also after a cycle that recorded none; after `end` no cycle is open and the next due date counts from the start date; two cycles on one date have separate IDs and files
- Execution: `bun test tests/` in `factory-workflows/archon`, in the CI job `archon`

### INTEG-3: Installing and removing the launchd job
- Covers: the morning check at 9:00
- Boundary: the script, the property list on disk, and the `launchctl` subprocess
- Setup: temporary home folder, stand-in `launchctl` that records its calls, a main checkout and a linked worktree
- Action: run `install` twice, `uninstall`, and `install` from the linked worktree
- Assertions: the file parses as a property list, runs `check` at 9:00 from the main checkout and does not run at load; the second install leaves one job; `uninstall` unloads and removes it; the linked worktree is refused
- Execution: `bun test tests/` in `factory-workflows/archon`, in the CI job `archon`. The test must pass on Linux, so it does not depend on `plutil`.

## End-to-End Tests

None. See the coverage strategy.

## Acceptance Testing Envelope

- Environments and sandboxes: the maintainer's Mac. A separate named herdr session, started with `herdr --session <name> server` and with the `HERDR_*` variables removed. A temporary records folder through `MAINTENANCE_DIR`, and the separate session through `MAINTENANCE_HERDR_SESSION`. The home folder stays the real one, because herdr needs it. A temporary launchd job that runs `check` with those settings, written by the tester with a label other than `dev.codagent.scheduled-maintenance`, not with `install`. Temporary git repositories.
- Credentials and secrets: the Claude login already on the Mac, used only by starting Claude. Never print or read credential files.
- Authorized effects: starting Claude sessions on a small model in the separate herdr session; submitting harmless prompts to them; loading and removing the temporary launchd job; showing macOS notifications marked as tests. Remove the herdr session, the launchd job and the temporary folders afterwards.
- Live runs: at most 10 prompt deliveries to a live Claude session, in total across all rounds.
- Required checks:
  - One real delivery. The temporary launchd job runs `check` and a Claude session in the separate herdr session starts working on the prompt.
  - A separate Claude session follows `SKILL.md` through made-up situations, with stand-ins for `archon`, `gh`, `herdr` and `send-answer.sh` that record their calls. The situations are a routine result after a supervised merge of its kind, a routine result as the first of its kind after a cycle that found nothing, a result whose acceptance testing failed while its review page allows a merge, a major version of a bundled package next to routine updates, an interrupted cycle with a run already started, a prompt that arrives with a half-typed message, a merge whose preview would file a public issue, a review page older than the branch, an Archon update while a run is paused, a package version published 2 days ago with and without a security fix, a sync whose own diff is clean while upstream changed the database, and a setup trial that exits with 0 with a failed case in its log. Check what the session decided, what it asked, and that the stand-ins recorded no call it should not have made. These sessions do not count as prompt deliveries.
- Off limits: the maintainer's default herdr session, its tabs and its sessions; `~/.codagent/scheduled-maintenance/`; the real launchd job; `~/codagent/archon`; `~/.archon` beyond the run's own use of it; any process another session started. Do not launch factory runs or setup trials. Do not merge, publish or post anything.
- Permitted substitutes: stand-ins for Archon, GitHub and the setup trials everywhere. A stand-in for herdr everywhere except the one real delivery.
- Known risk areas: comparing dates when a cycle started later in the day than the check; a session that looks idle while it waits for a run; text already typed in the tab; launchd's small default environment. Accepted limitations: a real fork sync, a real update of Archon on the Mac and a full restart of the Mac are not tested before the merge. The first real sync covers the first two, and the maintainer approves that merge.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A maintenance cycle is due every 14 days | INTEG-1, INTEG-3 | None | None |
| The prompt goes to a free Claude session | INTEG-1 | None | None |
| An undelivered prompt is reported and retried | INTEG-1 | None | None |
| Only one cycle is open at a time | INTEG-2 | None | None |
| An interrupted cycle is picked up the next morning | INTEG-1 | None | None |
| A cycle waiting on the maintainer is a weekly reminder | INTEG-1 | None | None |
| The first merge of each kind is supervised | INTEG-2 | None | None |
| The maintainer hears the outcome | INTEG-2 | None | None |
