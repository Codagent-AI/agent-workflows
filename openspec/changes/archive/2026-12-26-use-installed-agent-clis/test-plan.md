## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

All automated tests are local. They use the fake CLIs in `human-workflows/openspec/server/test/helpers.ts` and go into the existing suites. `test/agentcall.test.ts` is near the 500-line lint limit, so extend its existing tests where they fit. No automated test starts a real agent. A fake adapter cannot show that a real one honors the variable, so the acceptance pass checks that live.

## Integration Tests

### INTEG-1: Each reviewer's process gets the right CLI file
- Covers: Claude and Codex reviewers run the installed CLI; the user's own CLI choice wins; the log names the CLI; a reviewer is available when its CLI is installed
- Boundary: the crosscheck, the file system and the acpx process it starts, with the fake acpx recording its environment
- Setup: the existing fixture, with fake `claude` and `codex` first on `PATH`. Cases: no override; an override for each CLI; a blank override; an override with that CLI missing from `PATH`; a CLI on `PATH` that is a symbolic link; a relative `PATH` entry with the reviewer in another folder
- Action: start crosschecks through the session, with Claude and then Codex as the lead
- Assertions: the Claude reviewer's process has `CLAUDE_CODE_EXECUTABLE` set to the expected absolute path, or to the override unchanged; the same for Codex and `CODEX_PATH`; `command.json` holds the same path; agy and another agent get neither variable from the plugin; the entry with only an override runs, and the one with a blank override and no CLI does not
- Execution: `npm run check` in `human-workflows/openspec/server`, in the existing `test/agentcall.test.ts`

### INTEG-2: The CLI file is found again for each crosscheck
- Covers: Claude and Codex reviewers run the installed CLI, when the CLI was updated and when it disappears during the start
- Boundary: one running session, the file system and the acpx process
- Setup: the existing fixture, with a second folder earlier on `PATH` that starts empty
- Action: run a crosscheck, put a `codex` in the earlier folder, and run another crosscheck in the same session. Then start one more and remove that `codex` after the reviewers are chosen and before they start
- Assertions: the second reviewer's process gets the path in the earlier folder. The third still gets that path, not the later `codex`
- Execution: `npm run check` in `human-workflows/openspec/server`, in the existing `test/agentcall.test.ts`

### INTEG-3: A failed CLI is not replaced
- Covers: No fallback to the bundled CLI
- Boundary: the crosscheck and two acpx processes, one of which fails
- Setup: the existing fixture, with an override for one reviewer, and the fake acpx set to exit non-zero with an adapter error for it
- Action: start a crosscheck with that reviewer and one that answers
- Assertions: the first reviewer is `failed` and its result holds the error; the other succeeds; acpx started exactly once for the failed one, with its variable set
- Execution: `npm run check` in `human-workflows/openspec/server`, by extending the existing failure test in `test/agentcall.test.ts`

## End-to-End Tests

### E2E-1: Codex passes the user's CLI choice through the shipped bundle
- Covers: Codex passes on the user's CLI choice
- Surface: `human-workflows/openspec/plugin/server.mjs` over stdio, started with only the variables that `.codex-mcp.json` forwards
- Setup: the existing Codex test in `test/bundle.test.ts`, with `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` added to the host's variables
- Journey: a Codex client calls `crosscheck`, and the Claude reviewer runs. A second run has no Claude on `PATH` and no `CLAUDE_CODE_EXECUTABLE`, so the Codex reviewer runs
- Assertions: the Claude reviewer's process has the host's `CLAUDE_CODE_EXECUTABLE` value, and the Codex reviewer's process has its `CODEX_PATH` value
- Execution: `npm run check` in `human-workflows/openspec/server`, by extending that test

## Acceptance Testing Envelope

- Environments and sandboxes: Paul's Mac, in the change's worktree. Start the built `plugin/server.mjs` with an MCP client, as `test/bundle.test.ts` does, with the real acpx, `claude` and `codex`. The client's name sets the lead: with a Codex client the Claude reviewer runs, and with a Claude client the Codex reviewer runs. Keep `agy` from running with a changed `PATH`: `agy`, `claude` and `codex` share `~/.local/bin`, so replace that folder in `PATH` with a temporary one that has links to `claude` and `codex` only. Leave `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` unset for the two required runs.
- Credentials and secrets: the `claude` and `codex` sign-ins already on the Mac, and the real `~/.agent-workflows/config.yaml`. Read them only through the CLIs. Do not print or copy them.
- Authorized effects: up to 6 live crosschecks in total, across all acceptance rounds, on the user's own Claude and Codex plans. Use a one-line prompt with a unique marker that asks for a one-word answer and tells the reviewer to change nothing. The plan must show at least one live Claude reviewer and one live Codex reviewer on the installed CLI. No cleanup is needed: the logs and session records are private and local.
- Evidence: the reviewer's own session record gives the CLI version that ran: `version` in the file under `~/.claude/projects/`, and `cli_version` in the one under `~/.codex/sessions/`. Find the file by the prompt's unique marker, never by its age, because other sessions write there at the same time. Also check that `command.json` names the expected path. Compare it with `claude --version` and `codex --version`. For Claude, also record the `model` that `opus` ran. Do not use the reviewer's answer about its own version as evidence.
- Off limits: changing the installed CLIs, acpx, the adapters or the npm cache; changing `~/.agent-workflows/config.yaml` or the CLIs' settings; stopping processes the pass did not start.
- Permitted substitutes: the fake CLIs, for an adapter that refuses an old CLI, because making a real mismatch would mean changing installed tools. A wrong override can be checked live, because it fails before a model runs. It still counts toward the 6.
- Known risk areas: if the variable is lost anywhere on the way, the reviewer still answers, but on the bundled CLI. Success alone proves nothing, so check the version. When the installed and the bundled CLI have the same version, the version cannot tell them apart. Then look at the running process's file path. If that is not possible, report the check as inconclusive.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| Claude and Codex reviewers run the installed CLI | INTEG-1, INTEG-2 | — | — |
| The user's own CLI choice wins | INTEG-1 | E2E-1 | — |
| No fallback to the bundled CLI | INTEG-3 | — | — |
| The log names the CLI a reviewer was told to run | INTEG-1 | — | — |
| A reviewer is available when its CLI is installed | INTEG-1 | — | — |
| Codex passes on the user's CLI choice | — | E2E-1 | — |
