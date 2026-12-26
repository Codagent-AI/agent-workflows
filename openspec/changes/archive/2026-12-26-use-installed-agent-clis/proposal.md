# Proposal

## Why

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`.

A crosscheck should review with the same Claude Code or Codex the user has installed, so that a CLI update brings its new models to the crosscheck too. An alias such as `opus` should not mean an older model there because an older CLI ran it. Today it does. acpx starts Claude and Codex through adapter packages, and each adapter runs a copy of the CLI bundled with it. That copy changes only when the adapter does, so it falls behind the installed CLI without any sign.

On one machine, checked on December 23, 2026 with acpx 0.23.0, the CLI's own session records showed:

| Reviewer | Bundled CLI | Installed CLI | Model `opus` ran |
|---|---|---|---|
| Claude, as today | 2.1.309 | 2.1.357 | Opus 5.5 |
| Claude, told to use the installed CLI | not used | 2.1.357 | Opus 5.6 |
| Codex, as today | 0.156.1 | 0.172.0 | |
| Codex, told to use the installed CLI | not used | 0.172.0 | |

Updating acpx does not help, because an adapter that is already installed is kept. Updating the adapter helps only until the next CLI release.

## What Changes

- A Claude reviewer runs the `claude` that is on the user's `PATH`, and a Codex reviewer runs the `codex` that is on it. The bundled copies are no longer used for these two.
- When the user has already named a CLI for the adapter, with `CLAUDE_CODE_EXECUTABLE` or `CODEX_PATH`, that choice is kept, and the reviewer counts as available even when its CLI is not on `PATH`. A blank value counts as not set. This also holds when Codex leads, which passes the plugin only the variables it lists.
- Each Claude and Codex reviewer's private log records which CLI file it was told to run.
- The docs say which CLI a reviewer uses, and that updating the CLI is what brings new models. They also say what to do when the CLI and the adapter do not work together: update the CLI when it is too old for the adapter, and update the adapter when it is too old for the CLI.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `crosscheck-review`: Claude and Codex reviewers run the installed CLI, a user's own override wins and makes the reviewer available, and the log names the CLI file.
- `plugin-packaging`: Codex also passes the two override variables to the plugin's server.

## High-Level Approach

- Both adapters read a variable that names the CLI to run: `CLAUDE_CODE_EXECUTABLE` for Claude and `CODEX_PATH` for Codex. The current READMEs of both document it, and the older adapters tested above already honor it. The plugin already builds each reviewer's environment, so it sets the variable there. acpx passes its environment on to the adapter. acpx stays, and its command line does not change.
- The plugin already looks for `claude` and `codex` on `PATH` to decide whether a reviewer is available. One lookup now gives the CLI file, the user's override first and `PATH` second, and availability, launch and log all use it. It runs once per crosscheck, so a CLI update takes effect at the next one.
- A path found on `PATH` is made absolute, because the reviewer runs in another folder, but links are not followed. Version managers put links to one shared program on `PATH`, and that program needs the name it was called by.
- An override is passed on unchecked. If it is wrong, that reviewer fails and says so, instead of being skipped.
- A user can already replace the `claude` or `codex` agent command in acpx's own config. That still works, and then the user's command decides which CLI runs. The plugin sets the variable all the same.
- agy needs no change: the plugin already starts the installed `agy` directly.
- There is no fallback to the bundled copy. If the installed CLI and the adapter do not work together, the reviewer fails with the adapter's message. A silent fallback would bring back the problem this change removes.

## Out of Scope

- Removing or replacing acpx, or raising the acpx version the plugin needs.
- Installing or updating the adapters.
- Passing on Claude's own model settings, such as `ANTHROPIC_DEFAULT_OPUS_MODEL`, when Codex leads. They can also change what an alias means, but not because of an old CLI.
- Other agents that acpx starts by name, such as `gemini`.
- New settings in `~/.agent-workflows/config.yaml`, and pinned model versions.
- The Archon pack, which already runs the installed CLIs.

## Impact

- Code: `human-workflows/openspec/server/src/`, its tests, and the rebuilt `human-workflows/openspec/plugin/server.mjs`.
- Packaging: `human-workflows/openspec/plugin/.codex-mcp.json`.
- Docs: `docs/crosschecks.md` and `docs/troubleshooting.md`.
- Risk: a reviewer now depends on the installed CLI and the adapter working together. The newest Claude adapter needs Claude Code 2.1.327 or later. Adapters may still need an update now and then for compatibility, but not for new models.
