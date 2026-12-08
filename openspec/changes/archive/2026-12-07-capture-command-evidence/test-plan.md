## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

This change is for the Archon pack in `factory-workflows/archon/`. Node, file and function names are the ones `design.md` gives.

The pack has two automated layers, and both run in the archon CI job. No new suite or CI job is added.

- **Bun tests** in `factory-workflows/archon/tests/*.test.ts`, run by `bun test tests/`. They build real temporary git repositories with `tests/helpers.ts`.
- **Archon dry-run fixtures** in `implement-change/fixtures/` and `implement-maintenance/fixtures/`, run by `bun run test:fixtures`. Agent nodes are stubbed.

**Where the tests go.** Check cases go in `tests/evidence.test.ts`, which already tests `commands()`, while it has room under the lint's 500-line limit. Recorder cases, and check cases that do not fit, go in a new file in `tests/`, run by the same `bun test tests/`, as `factory-workflows/archon/AGENTS.md` allows. No existing test is removed or shortened to make room.

Each risk goes to the cheapest layer that catches it:

- **The recorder** is a shell script that writes files, so bun tests run it in real repositories and read back what it wrote.
- **The check** reads files, so bun tests run it, `check-round-evidence` and the page data over real run folders, some written by the recorder and some by hand.
- **Existing tests** that write command evidence by hand switch to a shared helper in `tests/helpers.ts` that writes an output with its record.
- **Giving the tester the recorder** is wiring: the round-start scripts' output and the `acceptance-test` node inputs, covered by bun tests on the scripts and by the fixtures.
- **Whether a real tester uses the recorder** needs a live agent, so the acceptance pass covers it with one live trial.

The `acceptance-test` and `acceptance-handoff` instruction changes are static content and get no tests.

## Integration Tests

### INTEG-1: The recorder saves output and a record
- **Covers:** acceptance-rounds: "The tester records command evidence" (Command recorded, Command run in a scratch repository, Name already used).
- **Boundary:** `record-command.sh`, run through `sh` as a child process, with only a shell and git needed.
- **Setup:** a worktree repository with one commit, a separate scratch repository with its own commit, and an empty round folder. Git's global `core.autocrlf` is set to `true` for the test.
- **Action:** record, each through a quoted heredoc on standard input:
  - a command that prints to standard output and standard error and exits 0;
  - one that exits 3;
  - one with single and double quotes and a pipe;
  - one over several lines, ending in a newline;
  - one that prints CRLF line endings and multibyte UTF-8;
  - one run from inside the scratch repository;
  - one under a name already used, one whose name has only an orphaned hand-written `.txt`, and one with a name containing `/`.
- **Assertions:**
  - the output file holds both streams, and the recorder passed them through to its own output;
  - the recorder's exit status is the command's;
  - reading each record back through the reader in `review-media.ts` gives the exact command string, newlines included, and the exit status;
  - every record's revision is the worktree's `HEAD`, including the one run in the scratch repository;
  - every checksum equals the reader's raw-byte checksum, including the CRLF and UTF-8 output;
  - the last three names are refused, and nothing in the folder changes.

### INTEG-2: The check rejects unrecorded and changed outputs, and the page leaves them out
- **Covers:**
  - acceptance-rounds: "Bad command evidence is left off the page" (Output typed by the tester, Output changed after it was recorded, Recorded entry shown, and the existing scenarios);
  - acceptance-rounds: "The handoff corrects evidence the page would leave out" (Output not recorded).
- **Boundary:** `reviewMedia()` in `review-media.ts`, the `check-round-evidence` script, and the page data and `factory:review-media` item built from a run folder, over a real run folder.
- **Setup:** round 1 with a manifest of six entries:
  - one recorded by `record-command.sh` with a good excerpt;
  - one whose output was written by hand, with no record;
  - one recorded, then edited;
  - one with a record that is truncated;
  - one with no record and an excerpt that is not in its output;
  - one recorded, whose entry still has its own `command` and `revision` fields with other values.
- **Action:** run `reviewMedia()`, then `check-round-evidence` for round 1, then build the page data and the factory items.
- **Assertions:**
  - `reviewMedia()` returns the first and last entries, each with the command and revision from its record;
  - the problems name the second, fourth and fifth entries as not recorded, and the third as changed after it was recorded;
  - `check-round-evidence` reports those four problems, with their files;
  - the page data shows the first and last entries with their recorded commands, and none of the others;
  - the `factory:review-media` item lists the four rejected entries.

### INTEG-3: Each round gives the tester the recorder
- **Covers:** acceptance-rounds: "The tester records command evidence" (the workflow gives the tester the recorder in its pass and its handoff).
- **Boundary:** the `reset-round-evidence` and `prepare-retest` scripts, and the `acceptance-test`, `acceptance-handoff`, `retest-journeys` and `handoff-retest` nodes.
- **Setup:** a copy of the pack in a temporary folder standing in for a run's frozen workflow source, a worktree repository elsewhere, and run folders for round 2 and for a retest.
- **Action:** run each script from the copy, with the worktree as the current directory, then run the `record_command` it outputs with a name and a command.
- **Assertions:**
  - the recorder path is inside the copy, not the checkout or the worktree;
  - the command records into that round's evidence folder, with the worktree's `HEAD` as the revision;
  - in the fixtures, all four nodes receive `record_command`, and fixture stubs without it still pass.

## End-to-End Tests

None automated. The real path needs a live tester agent, GitHub and a running Archon. The acceptance pass covers it with the live trial below.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - scratch repositories and run folders, removed when done;
  - the trial repository `pacaplan/archon-live-trial` through `bun run live-trial` in `factory-workflows/archon/`.
- **Credentials and secrets:** the `gh` login and the agents' provider logins on this machine. Run `gh` and pushes with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - local scratch repositories and run folders;
  - **one live maintenance trial**, about 20 to 30 minutes, with a small target whose acceptance needs at least one command as evidence. It spends provider usage for every role and opens a public draft pull request on the trial repository, which CodeRabbit reviews. It runs from this branch's pack with `--target` and stops at its first review page. The pass checks that the trial's tester ran its evidence commands through the recorder, that each command entry has a record, and that the page shows them. It then cleans up with `bun run live-trial cleanup <branch>`. Answer and resume runs with `--detach`.
- **Off limits:**
  - merging the trial's pull request;
  - resetting or pushing the trial repository's `main`;
  - agent-workflows `main` and the fork's `dev`;
  - the shared `archon serve` and its runs, and runs, Chrome or servers another session started;
  - force pushes;
  - the `gh` login, its token scopes and any credential file;
  - `~/.archon/config.yaml` and its role bindings.
- **Permitted substitutes:** a release binary of Archon, where Bun is not on `PATH`, is not available here. The recorder needs no Bun, and INTEG-1 runs it with only a shell and git.
- **Known risk areas:**
  - A tester that runs a command with side effects outside the recorder, then cannot run it again.
  - A command string with quotes, newlines or a pipe stored and read back wrongly.
  - A recorder path that points at the checkout instead of the run's frozen workflow source.
  - A command that behaves differently in bash than in the tester's own shell.
  - One live trial shows one tester's behavior on one target. This is an accepted limit.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| acceptance-rounds: The tester records command evidence | INTEG-1, INTEG-3 | - | - |
| acceptance-rounds: Bad command evidence is left off the page | INTEG-2 | - | - |
| acceptance-rounds: The handoff corrects evidence the page would leave out | INTEG-2 | - | - |
