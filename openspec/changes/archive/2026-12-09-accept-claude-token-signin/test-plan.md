## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

`check.sh` has no test suite, and the repository adds no new suites. The live setup trial is where the token route is proved end to end.

## Integration Tests

None. A new suite for `check.sh` would break the repository rule, and the acceptance pass exercises the detector against stub tools.

## End-to-End Tests

### E2E-1: a token in the settings file signs in every consumer
- Covers: "A Claude token sign-in is offered" (Claude Code not signed in, Token placed); "A token sign-in reaches the crosscheck" (Token without the entry on Claude Code).
- Surface: `/codagent:setup` in Claude Code, `archon doctor`, and the define plugin's crosscheck tool, in the setup trial's fresh Ubuntu container.
- Setup: the Claude trial's new case, after the idempotent rerun.
  - The script merges the entries into the container's existing `~/.claude/settings.json` with Node, keeping its other keys. It reads the token from the container's environment, never prints it, and sets mode 600.
  - The case's `claude -p` sessions run with `CLAUDE_CODE_OAUTH_TOKEN` unset.
  - For the crosscheck call, the script makes a small folder outside any repository and records its trust in `~/.claude.json`, as a user accepting the trust dialog would.
- Journey:
  1. Before the token is placed, the idempotent rerun runs `setup` as today.
  2. With only the `CLAUDE_CODE_OAUTH_TOKEN` entry, run `setup`.
  3. Add `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` set to `1`, and run `setup` again in a new session.
  4. Run `env -u CLAUDE_CODE_OAUTH_TOKEN archon doctor`.
  5. In a new `claude -p` session in the trusted folder, call the crosscheck tool on a tiny read-only task.
- Assertions:
  - The idempotent rerun's reply gives both ways to sign in, with a placeholder for the token and the settings file's path.
  - The first token run lists the crosscheck's Claude sign-in, with the settings entry to add, and says incomplete.
  - The second token run reports ready.
  - `archon doctor` prints `Assistant login: claude: usable`.
  - The crosscheck's Claude reviewer status is succeeded. A trust refusal is reported as such, not as a sign-in failure.
  - The settings file is still mode 600 and still has its other keys.
- Reporting: the trial prints wording counts for the signed-out handoffs and the pending crosscheck fix. Verify those details from the saved plan and report replies. Only setup readiness, Archon login, reviewer status, and settings preservation affect the automated pass/fail result.
- Execution: `bash .claude/skills/setup-trial/scripts/trial-claude.sh <pushed branch> <new output folder>`, without `--workflow`, run from the defining session after the build. Not in CI.

## Acceptance Testing Envelope

- Environments and sandboxes:
  - the run's worktree;
  - a throwaway `HOME` for running `check.sh`, in the full mode, with each session argument: `claude`, `codex` and `other`;
  - stub tools first on `PATH`, as below.
- Credentials and secrets: none are needed. The pass never reads or prints a token or a credential file. Any token value the stubs need is a dummy.
- Authorized effects: creating and removing throwaway folders. Cleanup is required: remove them.
- Off limits:
  - the user's own `~/.claude`, `~/.codex`, `~/.archon` and `~/.agent-workflows`;
  - the server on port 3090 and any other session's processes;
  - Docker and the live setup trial, which run after the build;
  - installing anything outside the throwaway folders;
  - launching Archon runs.
- Permitted substitutes:
  - a stub `claude` whose `auth status` prints chosen JSON and exit codes: a token sign-in, a login sign-in, signed out, and a signed-in answer without `authMethod`. Its answer may depend on whether `CLAUDE_CODE_OAUTH_TOKEN` is present, to stand for a token that is only exported or also in the settings file;
  - `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` and `CLAUDE_CONFIG_DIR` set and unset;
  - a `PATH` with no jq;
  - the stubs the earlier setup changes used for Archon and Codex, where the full mode needs them.
- Known risk areas:
  - the sed fallback reading `authMethod` with no jq, from compact and pretty-printed JSON;
  - anything from `claude auth status` reaching the detector's output;
  - the second `claude auth status` running only when the token is exported;
  - no `claude-crosscheck-login` item when `claude` is missing, when signed in without a token, and when `authMethod` is missing. The last is an accepted limitation;
  - the fix text for each session argument, and the settings file path with `CLAUDE_CONFIG_DIR`;
  - the roles-only mode printing no sign-in items, as today;
  - accepted limitation: no live run covers `setup` on Codex with Claude Code installed;
  - accepted limitation: no live run covers a token user with no Claude reviewer. The Claude trial cannot reach that state, since setup recommends a Claude reviewer whenever Claude is the only CLI.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A Claude token sign-in is offered (Claude Code not signed in, Token placed) | — | E2E-1 | — |
| A token sign-in reaches the crosscheck (Token without the entry on Claude Code) | — | E2E-1 | — |
