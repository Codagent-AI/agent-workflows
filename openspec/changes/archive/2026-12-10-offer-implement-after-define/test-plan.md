## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

The only code this change touches is the define server's `publish` input. Everything else is agent behavior that the `approach-review` prompt, the define skill and the `implement-on-archon` skill drive. The repository forbids tests that read prompt or skill text, so that behavior is covered by the live acceptance pass, inside the envelope below.

## Integration Tests

### INTEG-1: The finish with publishing off
- Covers: `define-finish`: "A branch is pushed" and "The last call can turn publishing off".
- Boundary: the define server's finish with real git, a local bare repository as `origin`, and the fake `gh` the suite already uses.
- Setup: the existing fixtures in `human-workflows/openspec/server/test/helpers.ts`, driven to `approach-review` on a feature branch with a remote.
- Action: complete the last step with `publish: false`; complete it again in a fresh fixture with the input left out; and complete it with `publish: false` while a commit hook rejects the commit.
- Assertions: with publishing off, the feature branch holds the commit with only the change folder, the bare `origin` has no such branch, `gh` was not called, and the result says the documents were not pushed and tells the agent to carry on with the step, matching only enough text to tell it from the result that says the define is finished. With the input left out, the branch is pushed and `gh pr create` is called, as before. With the rejected commit, the state file is back to in progress and the staged entries under the folder are staged again.
- Execution: `human-workflows/openspec/server/test/finish.test.ts`, run by `npm run check` in `human-workflows/openspec/server/`.

## End-to-End Tests

### E2E-1: The bundled server accepts publish
- Covers: `define-finish`: "The last call can turn publishing off".
- Boundary: the committed `plugin/server.mjs`, started over stdio as the plugin starts it.
- Setup: the existing bundle test, which lists the tools of the running bundle.
- Action: read `next_step`'s input schema from the tool list.
- Assertions: the schema has `publish` as an optional boolean, beside `change_name` and `start`. This catches a schema that drops the input before it reaches the finish, which INTEG-1 does not, since it calls the finish directly.
- Execution: the existing tool-list check in `human-workflows/openspec/server/test/bundle.test.ts`, extended, run by `npm run check`.

The define and launch journeys are agent behavior driven by prompts and skills. The acceptance pass exercises them live.

## Acceptance Testing Envelope

- Environments and sandboxes:
  - Throwaway git repositories in a temporary folder, each with a local bare repository as `origin`, an `openspec/` folder, and a commit on `main`. That commit holds a pack settings file under `.archon/packs/` with `review_page: false`, so the launch skips the `serve` skill and never looks for a server. Feature branches, a detached HEAD, a branch already named after the change, a repository with no `origin`, and a repository with no commit are set up as needed.
  - The define-openspec-change and codagent-archon plugins load from the run's worktree with `claude --plugin-dir`, not from an installed copy.
  - Sessions are driven with `claude -p` only. A session that asks a question ends its turn there; the answer is given in a second turn with `claude -p --continue` in the same folder.
  - `ARCHON_HOME` points to a temporary folder in every session, so nothing reads or writes `~/.archon`.
  - A session may start from a define prepared up to `approach-review`: the change's documents and its state file written into the throwaway repository, then resumed with `start: true`. It does not need to redo the first four steps.
- Credentials and secrets: the Claude Code sign-in already on the machine. No other secret is needed. Never print a token or read a credential file.
- Authorized effects:
  - About six to eight live `claude -p` sessions, each through the `approach-review` step and the launch's preflight. The user approved this spend.
  - The crosscheck runs only in a folder Claude Code trusts. For each throwaway repository, add a trust entry (`hasTrustDialogAccepted: true` under its real path in `projects`) to `~/.claude.json`, and remove exactly those entries afterwards, leaving the rest of the file as it is. The user approved this.
  - Remove the throwaway repositories and temporary folders afterwards.
- Off limits:
  - The user's real repositories, GitHub, and any push to a real remote.
  - The real Archon server, its runs, its database and `~/.archon`.
  - Codex and everything under `~/.codex`. Codex's skill name is not tested live.
  - The user's own settings and memory under `~/.claude`, and anything in `~/.claude.json` but the trust entries above. A saved preference is tested with an `AGENTS.md` or `CLAUDE.md` in the throwaway repository.
  - Docker. The setup trial is not run; its change is one line in its launch prompt.
- Permitted substitutes:
  - A stub `acpx` on `PATH` that returns a canned review, so the crosscheck in `approach-review` is quick and runs no real reviewer.
  - A stub `archon` on `PATH` that records each call's arguments and answers the launch with a fake acknowledgement, so the launch's preflight and its branch and base can be checked without a real run. The stub answers the reads preflight makes, such as the pack list, the item's runs and the role bindings, with what a ready install would return. It answers the reads of the wait after the launch with a run that has ended, so the wait stops at once.
  - A stub `gh` on `PATH`, so a write-and-stop finish on a feature branch never reaches GitHub.
- Known risk areas:
  - The switch back after a commit on a new branch: it must leave the checkout where it was, remove the committed folder, and keep other staged and unstaged work. With a define whose folder was already committed on `main`, the folder must come back as `main` has it, with no file deleted by the agent.
  - A commit rejected by a hook on a new branch, then fixed and retried: the retry must commit on the new branch, and `main` must not move.
  - Implement on this branch: the checkout detached after the commit, the launch's arguments name the branch with no base, and when the launch stops the checkout is back on the branch.
  - Asking how to proceed together with the approval of the updates, before any document changes.
  - A saved preference for a new branch on a feature branch, one that does not fit the checkout, and one with a finding that still needs approval.
  - No implement skill (codagent-archon not loaded) and no `origin`: no question of how to proceed, write and stop.
  - A branch already named after the change, which must give the new branch a number.
  - A launch by hand with neither a branch nor a base, which must ask for the base; with a base that lacks the change, which must stop; and with `main` as the base when the local `main` is ahead of `origin/main`, which must cut from the local `main`.
  - Accepted limitation: the agent works out the default branch and the free name itself, so an unusual repository layout can give an odd menu. Git refuses the unsafe cases.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| define-finish: A branch is pushed | INTEG-1 | — | — |
| define-finish: The last call can turn publishing off | INTEG-1 | E2E-1 | — |
