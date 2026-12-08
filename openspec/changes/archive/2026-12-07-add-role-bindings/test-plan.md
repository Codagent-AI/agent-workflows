## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

The change is for the `codagent` plugin in `human-workflows/codagent/plugin`, with small changes to `implement-on-archon` in `human-workflows/archon/plugin` and to the docs. Tests cover code only. The skill, `role-recommendations`, the docs and `implement-on-archon` are static content, and no test reads them. The only new code is shell in `check.sh`, which has no test suite, and the repository adds no new suite for it. The acceptance pass covers it.

## Integration Tests

No new integration test is warranted. The detector's new code has no suite to join. Its boundaries are Archon's alias listing, Codex's model list and Archon's plugin list. The acceptance pass runs those against the real tools.

## End-to-End Tests

No new automated end-to-end test is warranted. A real setup needs package installs on a machine and a live agent, which is too costly and slow for a test that runs on every change.

Paul runs the live setup trial himself, after the build (his decision, December 7). Neither the run nor its acceptance pass runs it. If `.claude/skills/setup-trial/` is on `main` when the change is built, the change updates it so it is ready. If it is not, the change skips this. The updates:
- Each approve case replies to part 1 and then to part 2.
- **Claude Code trial, with only Claude Code installed:**
  - Approving part 1 changes nothing on the machine.
  - After part 2 is approved, `archon ai alias list --json` shows `@implementor` `sonnet` medium, `@reviewer` `sonnet` high, `@tester` `haiku` medium and `@lead` `opus` high, at install scope.
  - Part 2 has the same-vendor note.
- **Declining at part 2:** nothing changes, and no Archon `config.yaml` appears that was not there.
- **A rerun:** part 2 has no role bindings, and the report lists all four as kept.
- **Codex trial, with only Codex installed:** the bindings are the newest `sol`, `sol`, `luna` and `astra` models the container's Codex lists.
- **Both CLIs and Pi,** at the end of the Claude Code trial:
  - Install the Codex CLI with no login, put a stub `pi` on PATH, and unset the four bindings.
  - Part 2 recommends the mixed set and has the Pi note.
  - The user replies "I don't want Codex", and part 2 comes back with Claude Code for every role and the same-vendor note.
- **A failed write:** after a first setup, unset the four bindings and run setup again. Before approving part 2, make the Archon `config.yaml` read-only. The first binding write fails, no later binding is written, and the report names the role and is incomplete. Restore the file, and the next run binds the rest.
- **A role bound before approval:** after a first setup, unset the four bindings and run setup again. Before approving part 2, bind `@lead` by hand at user scope. After approval, `@lead` is skipped and reported as kept, and the other three are written.

## Acceptance Testing Envelope

- Environments and sandboxes:
  - this checkout and its worktrees;
  - a throwaway `HOME` and Archon home (`ARCHON_HOME`) for running `check.sh`, with the fork's real release binary installed into a throwaway folder (`install.sh` with `INSTALL_DIR`);
  - in that throwaway Archon home, `archon ai alias set` and `unset` at both scopes, and `archon provider add`, to make bound, user-scope, unbound and provider-not-added states, including a user-scope binding with no `config.yaml`;
  - `check.sh <cli> roles`, the roles-only mode, in the same homes;
  - the real `codex debug models --bundled` on this machine, which is offline and read-only;
  - the `implement-on-archon` launch check, without launching a run: against a throwaway repository with its own `.archon/config.yaml`, with a user-scope binding, with an unbound role, and with a listing that fails.
- Credentials and secrets: none are needed. The pass never reads or prints a credential file or token.
- Authorized effects: downloading the fork's release into throwaway folders. Cleanup is required: remove the throwaway folders.
- Off limits:
  - the user's own `~/.archon`, `~/.claude`, `~/.codex`, `~/.agent-workflows` and `~/.pi`;
  - the server on port 3090 and any other session's processes;
  - Docker and the live setup trial, which Paul runs after the build;
  - installing anything outside the throwaway folders;
  - launching Archon runs.
- Permitted substitutes: stub tools first on `PATH`:
  - a `codex` that prints a chosen model list, to cover version ordering, hidden models, a missing line, a failure and a timeout;
  - a `pi`;
  - an `archon` that reports a stock Archon, a current or old source build, or a plugin list that fails, or that prints the per-user prefs notice;
  - a `PATH` with neither jq nor Node.
- Known risk areas:
  - the path with no Archon `config.yaml`, which must not run Archon in the full check, since its alias listing creates the file, while the roles-only mode must still find a user-scope binding;
  - the order of the detector's checks, so a stock Archon is a blocker even with no `config.yaml`;
  - which providers count as added: upstream receipts, receipts from another version, source builds, and providers other than Claude, Codex and Pi;
  - the Codex model lines and `pi-cli` never making `setup` incomplete;
  - matching the per-user prefs notice;
  - version ordering (`6.2`, `6.1`, `6`, `5.6`) and hidden Codex models;
  - the detector with neither jq nor Node;
  - roles marked `unchecked` while Archon is installed in the same run;
  - source builds counting their providers as added;
  - `ARCHON_HOME` and Archon's Docker layout.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| The plan is shown in two parts, and approving part 1 changes nothing | — | Live trial (Paul, after the build) | — |
| The recommendation follows the installed CLIs, with one CLI or both | — | Live trial (Paul, after the build) | — |
| The user can change the recommendation before approving | — | Live trial (Paul, after the build) | — |
| Approved bindings are written, and a rerun keeps them | — | Live trial (Paul, after the build) | — |
| A failed write stops the bindings, and a role bound before approval is kept | — | Live trial (Paul, after the build) | — |
| Pi is offered when installed | — | Live trial (Paul, after the build) | — |
