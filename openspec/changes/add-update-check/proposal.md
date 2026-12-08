# Proposal

## Why

This change is for the `codagent` plugin in `human-workflows/codagent/plugin/`. A user has no way to learn that a new Codagent release exists. When the plugins do update, the Archon pack and Archon stay at their old versions until the user happens to run `setup` again. The `0.1.0` release should tell users when to update, so they are not left on old versions without knowing it.

## What Changes

- The `codagent` plugin ships a session-start hook that both Claude Code and Codex run. The hook shows the user a notice in two cases:
  - A newer release exists. The hook reads the result of the last release check from disk. When the newest release tag there is newer than the installed plugin, the notice gives the update commands for the CLI in use, says to start a new session, then to run `setup`, and links the release notes.
  - `setup` is behind. The hook compares the plugin's version with what `setup` last recorded as ready. When this CLI's record or the record of the shared pack and Archon is missing or older than the plugin, the notice says to run `setup`. When the shared record is newer than this CLI's plugin, because another CLI set up a later release, the notice says to update this CLI's Codagent plugins first, so `setup` does not move the pack back.
- The hook never waits for the network. It reads only local files. When the release check is more than a day old, it starts a new check in the background, so a new release shows from the next session on. The check needs no login, and a failed check shows nothing.
- The notice is for the user, not the model. The hook stays quiet in sessions no person watches: crosscheck reviewers, Archon workers, `claude -p` and `codex exec`.
- One Codagent environment variable turns the hook off. Claude Code's switch for non-essential traffic turns off only the release check.
- `setup` records the version it set up, for its CLI and for the shared pack and Archon, after a check finds the machine ready. It writes this record even on a run that changes nothing else. This is the one write `setup` makes without an approved plan.
- On Codex, the README and docs install steps say to trust the Codagent hook when Codex asks at the first session. `setup`'s report tells a user who has not trusted it to do so with `/hooks`.

## Capabilities

### New Capabilities

- `update-check`: the `codagent` plugin's session-start check for a newer release and for a `setup` that is behind or ahead of the plugin, and the notice it shows.

### Modified Capabilities

- `codagent-setup`: `setup` records the version it set up, for its CLI and for the shared pack and Archon, when it finds the machine ready, as a write allowed without an approved plan. On Codex it tells the user to trust the plugin's hook.

## High-Level Approach

- One hook file, `human-workflows/codagent/plugin/hooks/hooks.json`, declares a session-start command that runs a shell script bundled in the plugin. Both CLIs discover a plugin's `hooks/hooks.json` by default, and both give the command the plugin's root and data folders. The same script serves both CLIs. It tells them apart by Codex's `PLUGIN_ROOT`, checked before `CLAUDE_PLUGIN_ROOT` because Codex sets both.
- The hook prints a message for the user, not context for the model. Claude Code shows a plugin's session-start message on screen (checked locally: "SessionStart:startup says: …"). Codex's docs say it shows the message as a warning.
- The release check reads the newest release tag with `git ls-remote --tags` against the public repository, so it needs no login and no API. It runs detached from the session, never prompts, and ignores the user's git URL rewrites, so it cannot ask for credentials. Its time and result are kept under `~/.agent-workflows/`, shared by both CLIs, so a machine asks the network at most once a day. It compares release tags, not commits, because the plugin's version changes only with a release.
- The hook decides a session is interactive from what each CLI sets. Claude Code sets `CLAUDE_CODE_ENTRYPOINT=cli` in an interactive session (checked locally). Crosscheck reviewers already carry `DEFINE_OPENSPEC_CHANGE_CHILD=1`. The design settles the Codex and Archon signals.
- The update path already exists, and the notice spells it out:
  - Claude Code: update the marketplace and all three plugins, because `codagent`'s dependencies carry no versions. Then restart or run `/reload-plugins`, then `setup`.
  - Codex: `codex plugin marketplace upgrade agent-workflows` moves the installed plugins (checked locally from `0.0.2` to `0.0.3`). Then a new session, then `$codagent:setup`.
  - After either, `setup` already installs the pack at the plugin's version and checks Archon against the plugin's minimum.
- `setup` writes its records to a small file under `~/.agent-workflows/`, next to the files it already keeps there. Detection stays read-only; the skill writes the record after the check reports ready.
- Codex runs a plugin's hooks only after the user trusts them, and asks at the start of a session. Whether an update asks again is not yet checked; the design checks it in the container trial with a signed-in Codex.

## Out of Scope

- Running `setup` or updating the pack and Archon by itself after a plugin update. A later release can build on this check.
- Turning on Claude Code's own plugin auto-update from `setup`. Users can turn it on themselves.
- Checking for new Archon releases. `setup` already holds Archon to the plugin's minimum version.
- Notices from the `define-openspec-change` and `codagent-archon` plugins when they are installed without `codagent`.
- Changing how the plugins are installed or which ref they track.
- A separate record for each Archon home. Only developers run more than one.

## Impact

- New files in `human-workflows/codagent/plugin/`: `hooks/hooks.json` and the check script.
- `human-workflows/codagent/plugin/skills/setup/SKILL.md` and, if needed, `check.sh`: write the records on a ready check, and tell Codex users to trust the hook.
- `README.md` and the docs: the Codex install steps include the trust prompt, and they say how the update notice works and how to turn it off.
- The hook makes at most one network request to GitHub a day from each machine that has the plugin and leaves the check on.
- Codex users must trust the hook once, and may be asked again after an update that changes the script.
