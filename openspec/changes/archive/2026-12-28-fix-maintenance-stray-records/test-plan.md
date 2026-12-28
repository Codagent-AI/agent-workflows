# Test plan

One new local test, described in `design.md`. It changes nothing outside its temporary directory. Do not add tests of static content.

## Implementation and CI

The implementor runs these on the final code, and CI runs its own jobs again:

- `factory-workflows/archon`: `bun run lint`, `bun test tests/`, `bun run test:fixtures`
- The project's validator

## Outcome checks

- **OUT-1, stray files.** In a temporary records directory (`MAINTENANCE_DIR`), put a valid archived cycle such as `cycles/2027-01-04.json` beside unrelated `.json` files, one of them with a name that begins with a cycle ID, such as `cycles/2027-01-04-choices.json`, and a subfolder `cycles/2027-01-04/`. With `MAINTENANCE_NOW` set, `status` succeeds and reports the archived cycle's start and a next due date 14 days after it. `check` on a day before that date logs "Cycle not due". The script on `origin/main` fails on the same folder with "invalid cycle record".

## What must keep working

- A damaged file named like a cycle record, including a suffixed one such as `cycles/2027-01-04-2.json`, still makes `status` fail with "invalid cycle record" or a read error.
- With several archived cycles, including suffixed IDs, the latest start decides the next due date.
- With no archived cycle, a first cycle is due.
- A damaged `open.json` is still reported and preserved.

## Acceptance Testing Envelope

- Environments and sandboxes: this checkout and temporary directories, removed afterwards. Every run of the script sets `MAINTENANCE_DIR` to a temporary directory and `HOME` to a temporary home. Before any `check`, put stub `herdr` and `osascript` commands first on `PATH`, so no real session is prompted and no notification is raised. Acceptance runs OUT-1 and the checks under "What must keep working". It does not repeat the automated suites, linters or validator.
- Services: none
- Credentials and secrets: none
- Authorized effects: local files in temporary directories only. No paid use and no changes to outside systems
- Live runs: 0
- Required cleanup: remove the temporary directories
- Off limits: the real records in `~/.codagent`, the installed launchd job, `maintenance.mjs install` and `uninstall`, `launchctl`, and the user's herdr sessions
- Permitted substitutes: stub `herdr` and `osascript`

## Human-Only Testing

None.
