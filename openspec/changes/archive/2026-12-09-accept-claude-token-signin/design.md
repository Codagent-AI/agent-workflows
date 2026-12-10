# Design

## Context

See `proposal.md` for why. The requirements are in `specs/codagent-setup/spec.md`.

The setup skill lives in `human-workflows/codagent/plugin/skills/setup/`:

- `check.sh` is the detector. It makes read-only checks and prints one line per item, `item<TAB>state<TAB>detail`. It must work before jq or Node is installed, and it reports credential presence only (`human-workflows/codagent/AGENTS.md`). Its first argument is the CLI it runs on: `claude`, `codex` or `other`.
  - `report_providers` prints `claude-login` and `codex-login` in the full mode, from `claude auth status` and `codex login status`. Today `claude-login` is `ok 'signed in'` or `needs-signin 'claude auth login'`.
  - `json_string <key> <jq filter>` reads one string field from a CLI's JSON, with a sed fallback when jq is missing.
  - `reviewer-config` says whether `~/.agent-workflows/config.yaml` exists. The skill reads its crosscheck list itself.
- `SKILL.md` builds the plan from the facts, applies it and writes the report. Any `needs-signin` item makes the result incomplete.

How the token reaches each consumer, from probes in a fresh container (Claude Code 2.1.340, acpx 0.23.0, Codex 0.172.0):

- `claude auth status` prints JSON whatever the outcome, including `loggedIn` and `authMethod`. `authMethod` is `oauth_token` for a token and `none` when signed out. It exits 1 when signed out.
- Every `claude` process applies the `env` of Claude's user settings file itself, so a token there signs in `check.sh`'s `claude auth status` and Archon's Claude provider (`archon doctor` reports Claude usable with no token in the environment).
- Claude Code keeps `CLAUDE_CODE_OAUTH_TOKEN` from its Bash tool and its MCP servers, whether the token was exported or set in the settings file. It passes the settings file's other variables to both.
- acpx starts Claude with user settings left out unless `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` is `1`. With that entry in the settings file too, a crosscheck from a Claude Code session gets a Claude review.
- Codex passes its environment, token included, to its shell, so on Codex an exported token reaches `check.sh` and Archon. The define plugin's Codex MCP config (`.codex-mcp.json`) forwards only the variables it lists. It lists `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` and not the token. Codex does not read Claude's settings file.

So the crosscheck's Claude reviewer never gets an exported token. It signs in with a `claude auth login` sign-in, or with a token in the settings file when acpx is told to load user settings.

## Goals / Non-Goals

**Goals:**

- A token user gets a working sign-in for setup's check, the crosscheck and Archon in one handoff on Claude Code.
- `setup` names what is left when a token user's crosscheck cannot sign in, with the fix for the CLI it runs on.
- `check.sh` stays read-only, works without jq, and never reads or prints a token.

**Non-Goals:**

- `setup` writing or moving the token.
- Changing the define plugin, Archon, or Codex's sign-in.
- A test suite for `check.sh`. The project has none, and the repository rule is not to add new suites. The live setup trial verifies the change.

## Approach

```mermaid
flowchart TD
    A[claude auth status] -->|not signed in| N[claude-login needs-signin: both ways]
    A -->|signed in, not a token| L[claude-login ok]
    A -->|signed in with a token| T[claude-login ok, with a token]
    T --> E{token exported in setup's env?}
    E -->|no| S[settings file signs Claude in]
    E -->|yes| R[claude auth status without the variable]
    R -->|not signed in| X[claude-crosscheck-login needs-signin: put the token in the settings file, and set the variable if it is not 1]
    R -->|signed in, not a token| O[claude-crosscheck-login ok]
    R -->|signed in with a token| S
    S --> V{ACPX_CLAUDE_INCLUDE_USER_SETTINGS = 1?}
    V -->|yes| O
    V -->|no| Y[claude-crosscheck-login needs-signin: the fix for this CLI]
```

### The detector

In `report_providers`, the Claude branch captures the standard output of `claude auth status` in a variable instead of dropping it, and reads `authMethod` with `json_string`. Nothing it reads is printed.

- **`claude-login`**
  - Signed in with `authMethod` `oauth_token`: `ok 'signed in with a token'`.
  - Signed in otherwise: `ok 'signed in'`, as today.
  - Not signed in: `needs-signin`, with a detail that names both ways and the file, `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/settings.json`.
- **`claude-crosscheck-login`**, a new item, printed only after a token sign-in:
  - When `CLAUDE_CODE_OAUTH_TOKEN` is present in the detector's environment, it runs `claude auth status` again in a subshell with the variable unset. Only presence is tested (`${CLAUDE_CODE_OAUTH_TOKEN+x}`), the way the GitHub check tests `GH_TOKEN`. On Claude Code the variable is never present, so the first answer is used.
  - Not signed in without the variable: `needs-signin`, "put the token under env in <file>", plus the variable's fix below when it is also missing.
  - Signed in without the variable, but not with a token: `ok`. A `claude auth login` sign-in serves the reviewer.
  - Signed in with a token from the settings file, and `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` is `1`: `ok`.
  - Otherwise `needs-signin`, with the fix for the session argument:
    - `claude`: add `"ACPX_CLAUDE_INCLUDE_USER_SETTINGS": "1"` under env in the file, then start a new session.
    - `codex`: export `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex, then start a new session.
    - `other`: both, one for each CLI.

The detector does not know whether the crosscheck has a Claude reviewer. It prints the item for every token sign-in, and the skill decides whether it counts.

### The skill

- **Plan and report, Claude sign-in.** When `claude-login` is `needs-signin`, the handoff gives:
  - `claude auth login`;
  - or a token from `claude setup-token`, as a settings snippet with a placeholder: both entries under `env`, in the file the detector named.
  - The steps: merge the entries into the existing file, set its mode to 600, keep the file out of any dotfile sync, then start a new session. To go back to `claude auth login`, remove the entries.
  - One line on why an exported token is not enough: Claude Code and the crosscheck's MCP server keep it from what they start.
  - The trade-off of the second entry: Claude reviewers then load the user's own Claude settings, such as plugins and hooks, which acpx leaves out by default.
  - On Codex, when the crosscheck has a Claude reviewer, the export of `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex, since Codex does not read the settings file.
- **Plan and report, crosscheck sign-in.** `claude-crosscheck-login` counts only when the crosscheck has a Claude reviewer. The skill ignores it otherwise.
  - In the plan, the item counts when the configured list or the reviewer list part 2 recommends has a Claude reviewer. A `needs-signin` goes in part 1's sign-in list with the detector's fix.
  - In the report, it counts when the reviewer list as it stands after applying, or the configured list after a decline, has a Claude reviewer. A `needs-signin` then makes the result incomplete.
  - When the fix puts the token in the settings file, the handoff gives the same steps as the Claude sign-in handoff: placeholder, merge, mode 600, no dotfile sync, new session, and why an exported token is not enough. When it sets the variable, in the file or by an export, it states the trade-off. Both fixes go in one handoff when both are needed.
- The requirements table's sign-in row mentions the token way.

### Other files

- `docs/setup.md` gets a section, "Sign in to Claude Code with a token". It shows the snippet with a placeholder and names the file. It says to set mode 600, keep the file out of dotfile sync and keep one copy of the token, not to paste the file when asking for help, to export the variable on Codex, and how to go back. It states the trade-off.
- **The setup trial, `.claude/skills/setup-trial/`:**
  - A new Claude case runs after the idempotent rerun, when Claude's sign-in is the only item left, so it can reach ready. The cases after it shift by one.
    - Before it, setup still lists the Claude Code sign-in, because the container's login is the env token, which Claude Code keeps from its commands. The idempotent rerun's reply should give both ways, with the placeholder and the file.
    - The script merges the entries into the container's existing `~/.claude/settings.json` with Node, keeping its other keys such as `enabledPlugins`. It reads the token from the container's environment, never prints it, and sets mode 600.
    - The case's `claude -p` sessions run with `CLAUDE_CODE_OAUTH_TOKEN` unset, so the token is only in the settings file.
    - **First run:** with only the token entry, setup should list the crosscheck sign-in, with the settings entry to add.
    - **Second run:** the script adds the second entry. Setup should report ready.
    - Then `env -u CLAUDE_CODE_OAUTH_TOKEN archon doctor` should find Claude usable.
    - **Crosscheck call:** the crosscheck refuses a folder Claude Code has not trusted, and `claude -p` records no trust. The script makes a small folder outside any repository and records its trust in `~/.claude.json` with Node, as a user accepting the trust dialog would. A `claude -p` session there calls the define plugin's crosscheck tool on a tiny read-only task. The Claude reviewer should succeed. The reply tells a trust refusal from a sign-in failure.
  - The workflow case stops writing `~/.archon/.env` and restarting the server, and keeps its `archon doctor` check.
  - The setup-trial skill follows: its "Before you start" note on the token, its case list, the trial workflow's first step and its report notes.

## Decisions

- **Ask Claude again without the exported variable, instead of reading the settings file.** It answers the real question, whether a process without the exported token signs in, and the detector reads no credential file. It costs one more `claude auth status`, only when a token is exported, which is outside Claude Code.
- **The detector reports, the skill decides.** Whether the crosscheck has a Claude reviewer depends on the plan, which only the skill knows. It already reads the crosscheck list, so the detector prints the fact for every token sign-in.
- **The fix depends on the CLI.** On Claude Code the settings file is the fix. Codex does not read it, so there it is an export in the shell that starts Codex.
- **A `claude auth login` sign-in needs neither entry.** It is stored in Claude's own config, which a reviewer reads without user settings. Token users opt in to acpx loading user settings; everyone else keeps acpx's default.

## Risks / Trade-offs

- **`authMethod` could change.** If a Claude Code release drops or renames it, the detector sees no token sign-in. It then prints no crosscheck item, and a token user's report says ready while the crosscheck fails. The trial would show it.
- **The token sits in plain text in the settings file.** The handoff and the docs say to set mode 600, keep the file out of dotfile sync and not paste it when asking for help. Claude Code keeps the file's mode when it rewrites it (probed).
- **User settings in reviews.** With the second entry, Claude reviewers load the user's plugins and hooks. The handoff and the docs state it.
- **The route depends on current behavior** of Claude Code, acpx and Archon. The trial's token case checks each consumer with the token only in the settings file.

## Migration

None. A user signed in with `claude auth login` sees no change. A token user who placed the token elsewhere is shown the handoff on the next run.
