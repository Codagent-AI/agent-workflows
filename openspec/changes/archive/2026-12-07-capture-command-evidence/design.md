# Design

This change is for the Archon pack in `factory-workflows/archon/`. `<pack>` stands for `factory-workflows/archon`.

## Context

The acceptance tester writes command evidence by hand today. For each command whose output shows a behavior it checked, it saves the output to a file under `acceptance-commands/round-<n>/` and adds an entry to that folder's `manifest.json` with a title, what it shows, the revision, the command, an excerpt and the output file's name. `readCommand()` in `<pack>/.shared/lib/review-media.ts` reads each entry. It rejects an entry whose output file is missing or not a regular file, whose excerpt is not a verbatim run of whole lines from that file, or whose excerpt is longer than 20 lines. Nothing ties the file to a command that ran.

Every reader of command evidence goes through `reviewMedia()` in the same file: `check-round-evidence`, the ranking's `review/evidence.json`, the page data, and the page review's edits. A rejected entry cannot reach the page another way.

`check-round-evidence` runs after the tester's pass in each acceptance round (`acceptance/acceptance.yaml`) and each feedback-round retest (`feedback/feedback.yaml`). Its problems go to the handoff (`acceptance-handoff` and `handoff-retest`), where the same tester session corrects the records. The page leaves out entries that are still bad and lists them in the `factory:review-media` item.

A release binary of Archon runs bun script steps on its own Bun, so `bun` may not be on the tester's `PATH`. The tester's command tool runs commands in a shell; with Codex that is `zsh -lc` on a Mac.

## Goals and Non-Goals

Goals:
- Command evidence on the page is output the pack captured from a command that ran.
- An entry whose output was typed, or changed after it was captured, does not reach the page as evidence, and the tester is told in the handoff.

Non-goals: see the proposal's Out of Scope.

## Decisions

### The recorder is a shell script

`<pack>/.shared/scripts/record-command.sh`, a POSIX shell script that needs only `sh` and git. The pack's rule is that checks are TypeScript run by bun and the pack has no shell scripts. The recorder is not a check: the tester runs it itself, and it must work when Bun is not on `PATH`. The change adds an exception to the rule in `<pack>/AGENTS.md` for helpers an agent runs itself, and keeps checks in TypeScript. Bun tests run the recorder as a child process.

### How the tester calls it

The tester appends a name to the `record_command` it is given and passes the command on standard input, in a quoted heredoc, so the command needs no extra quoting:

```sh
<record_command> verifier-broken-sample <<'EOF'
bun run verify samples/broken
EOF
```

`record_command` is `sh '<recorder>' '<worktree>' '<round folder>'`, all paths absolute and shell-quoted. Calling it through `sh` means the script needs no execute bit, which an install or the run's frozen copy may not keep.

The recorder:

- takes exactly one name, of letters, digits, `.`, `_` and `-`, not starting with `.` or `-`, and not ending in `.txt` or `.record`, and refuses anything else;
- refuses a name whose output or record already exists, so a rerun never overwrites earlier evidence;
- reads the whole command from standard input, keeping it exactly, newlines included;
- runs it with `bash -c`, or `sh -c` when bash is missing, in the current directory, with standard input from `/dev/null`;
- writes standard output and standard error together to `<round folder>/<name>.txt`, and also passes them through to its own output, so the tester sees what it would have seen running the command directly;
- writes the record, then exits with the command's exit status.

The acceptance-test instructions say that the command runs in bash, not the tester's own shell.

### The record

A file beside the output, `<name>.record`, in a line-based format the shell can write without escaping problems, written last. It holds:

- the command, exactly as read;
- the exit status;
- the revision: `git -C <worktree> rev-parse HEAD`, the branch under test, whatever directory the command ran in. Testers often run commands in scratch repositories, whose commits are not the tested revision;
- the checksum: git's SHA-1 blob hash of the output file's raw bytes, with no clean filters or line-ending conversion, whatever repository the recorder runs in (for example `git hash-object --no-filters`, run outside any repository).

The exact format is left to the implementation. The reader must read back exactly what the recorder wrote, including a command with quotes, a pipe, several lines or a trailing newline.

### Giving the tester the recorder

`reset-round-evidence` (`acceptance/scripts/reset-round-evidence.ts`) and `prepare-retest` (`feedback/scripts/prepare-retest.ts`) already start each round. Each also outputs `record_command` for that round's evidence folder. The recorder's path is found from the script's own location, so it points into the run's frozen workflow source, not the checkout. The worktree is the directory the script runs in.

Both scripts' `output_format` gain `record_command`. It is not a required field, as `comments_command` is not in `wait-ci`'s output, so fixture stubs that omit it keep working.

The field goes to the tester's pass and its handoff in both workflows: `acceptance-test` and `acceptance-handoff` in `acceptance/acceptance.yaml`, and `retest-journeys` and `handoff-retest` in `feedback/feedback.yaml`. The handoff needs it to record a command again.

### The manifest

An entry gives `title`, `shows`, `excerpt` and `output`. `command` and `revision` leave the manifest: `readCommand()` takes them from the record, so every consumer gets them with no other change. An entry that still has them is not an error; they are ignored.

### The check

`readCommand()` checks in this order, and stops at the first problem, so the handoff gets the one that matters:

1. the output file exists, is a regular file, and its name ends in `.txt`;
2. the record `<base>.record` exists, is a regular file, and parses with a command, an exit status and a 40-character checksum. Otherwise: "not recorded";
3. the checksum of the output's raw bytes matches the record. Otherwise: "changed after it was recorded";
4. the excerpt, as today.

The checksum is computed in TypeScript from the raw bytes (SHA-1 of `blob <size>\0` followed by the content), so the check does not run git for each file. A test compares it with the recorder's.

An entry with either new problem is treated as every bad entry is today. `check-round-evidence` gives it to the handoff. The page leaves it out and lists it in the `factory:review-media` item. Readiness does not change.

### The handoff

For an unrecorded or changed output, the tester either runs the command again through the recorder under a new name and points the entry at the new output, with an excerpt from it, or removes the entry. It never writes or edits an output or a record. A command that cannot be run again, for example because it needs a tag that was deleted, is removed from the evidence, and the handoff says what it would have shown.

### Instructions and docs

`acceptance-test` says to run any command whose output may become evidence through the recorder, before relying on it, and that a command run any other way cannot be command evidence. `acceptance-handoff` gives the fix above. `<pack>/AGENTS.md` gains the shell exception, and its table of run files lists the `.record` files as written by the recorder. These are static content and get no tests.

### Existing tests

Tests that write command manifests by hand, such as `tests/evidence.test.ts`, `tests/review-factory.test.ts`, `tests/review-page-sections.test.ts` and `tests/page-review.test.ts`, need their evidence written with records. A shared helper in `tests/helpers.ts` writes an output and its record, so each test changes by one call.

## Risks

- A tester can still forge a record by hand. This is an accepted limit; see the proposal.
- A tester may forget the recorder for a command with side effects, such as pushing a tag, that it cannot run again. The entry is then removed, and the behavior has no command evidence. The instructions tell the tester to record such commands the first time.
- A command that changes the working directory or the environment runs in a child shell, so the change does not carry to the tester's next command. The tester runs those steps as it does today and records only the command that shows the behavior.
- Windows needs a shell with `sh` and git, such as Git for Windows. The pack does not test Windows today.
