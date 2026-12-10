# Proposal

## Why

A user who signs in to Claude Code with a token from `claude setup-token`, exported as `CLAUDE_CODE_OAUTH_TOKEN`, is told by `codagent:setup` to run `claude auth login`, though the token works. Claude Code keeps that variable from the commands and MCP servers it starts, so setup's own check, the crosscheck's Claude reviewer and an Archon started from the session cannot sign in with it. On Codex, an exported token reaches setup's check and Archon, but not the crosscheck: the define plugin's Codex MCP config forwards only the variables it lists, and the token is not one of them. Token users are common on servers and in containers, and the 0.1.0 release should not send them in a loop.

## What Changes

This change is for the codagent plugin, `human-workflows/codagent/plugin/`, with its docs and the setup trial.

- When the Claude Code sign-in is missing, the `setup` skill's plan and report give two ways to sign in:
  - `claude auth login`;
  - for a token from `claude setup-token`, two entries under `env` in Claude's user settings file: `CLAUDE_CODE_OAUTH_TOKEN`, shown with a placeholder for the value, and `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` set to `1`. The file is `$CLAUDE_CONFIG_DIR/settings.json` when that variable is set, else `~/.claude/settings.json`. The user merges the entries into the existing file, sets its mode to 600, keeps it out of any dotfile sync and starts a new session. To go back to `claude auth login`, they remove the entries.
  - It says in one line why an exported token is not enough, and states the trade-off of the second entry: Claude reviewers in the crosscheck then load the user's own Claude settings, such as plugins and hooks, which acpx leaves out by default.
- When Claude Code is signed in with a token but the crosscheck's Claude reviewer cannot use it, `setup` lists the crosscheck's Claude sign-in as left to do, with the fix. The reviewer cannot use it when the second entry is missing, or when the token is only exported. On Codex, the second entry's fix is to export `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex, since Codex does not read Claude's settings, and the plan says so with the handoff.
- `setup` never writes, reads or shows the token. Its check reads only `claude auth status`, which reports whether Claude is signed in and whether with a token, whether the token variable is present, and the second variable.
- `docs/setup.md` gets a short section on signing in to Claude Code with a token.
- The setup trial (`.claude/skills/setup-trial/`) gains a token case in its Claude trial. Before the token is placed, it checks that the plan gives both ways. With the token only in the settings file, it then checks that setup's check, Archon's own sign-in check and a real crosscheck call from the session all sign in, and that `setup` can reach ready. The trial workflow uses the settings file instead of `~/.archon/.env`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `codagent-setup`: the requirement "Sign-ins are handed to the user" changes so a handoff can be a settings-file edit as well as a command, in both the plan and the report. It gains scenarios for a Claude Code token user, with and without the crosscheck entry. "Secrets are never read or shown" is unchanged.

## High-Level Approach

The fix is mostly guidance. Every `claude` process reads its user settings file itself and applies the variables under `env`. A token there signs in setup's `check.sh` and the Claude runs of an Archon started from the session: Archon's Claude provider loads user settings. acpx starts Claude without user settings unless `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` is `1`, and Claude Code passes that variable on to the MCP servers it starts, so a second entry signs in the crosscheck's Claude reviewer. A probe in a fresh container confirmed each of these, and that Claude Code keeps the token out of its commands and MCP servers even when it comes from the settings file.

Key decisions:

- **Settings file, not `~/.archon/.env`.** A token in Archon's env file reaches only Archon. The crosscheck would still fail, and setup could see it only by reading a credential file, which the spec forbids.
- **The user places the token.** `setup` hands sign-ins to the user, as it does today. It does not write or move a secret.
- **The user turns on user settings for acpx.** The define plugin could turn it on itself for token users, but that adds machinery to a second plugin. The guidance keeps acpx's default for everyone who signs in with `claude auth login`.
- **One small check.** `check.sh` already asks `claude auth status`. It adds the sign-in method from the same answer and the variable, so setup can name the missing entry. When the token is exported, it asks again without it, to learn whether the settings file signs Claude in.
- **The trial proves the route.** It depends on how current Claude Code, acpx and Archon behave, so the Claude trial checks each consumer with the token only in the settings file.

Risks: the token sits in plain text in a file some people sync with their dotfiles or paste when asking for help, so the plan and the docs say to keep it private and set mode 600. The route depends on each `claude` process loading user settings and on acpx's opt-in. A release of Claude Code or acpx that changes either would break it; the trial would show it.

## Out of Scope

- `setup` writing, moving or reading the token.
- Reading `~/.archon/.env`.
- Changing the define plugin's crosscheck.
- API keys: Claude Code already passes `ANTHROPIC_API_KEY` to what it starts.
- Codex's own sign-in.
- Any change to Archon.

## Impact

- `human-workflows/codagent/plugin/skills/setup/SKILL.md`: the Claude Code sign-in step and the report.
- `human-workflows/codagent/plugin/skills/setup/check.sh`: the sign-in method and the crosscheck sign-in. It has no tests, and the repository adds no new suites; the setup trial verifies it.
- `openspec/specs/codagent-setup/spec.md`: the sign-in requirement, through this change's delta.
- `docs/setup.md`: the token section.
- `.claude/skills/setup-trial/`: the token case in the Claude trial, the workflow case's token placement, and its report notes.
