# Spec Delta

## MODIFIED Requirements

### Requirement: Sign-ins are handed to the user
The skill SHALL NOT run a sign-in and SHALL NOT require `gh`. For each provider `setup` adds, for a GitHub credential (`GH_TOKEN`, `GITHUB_TOKEN` or a `gh` login), and for `git` push access to `origin` when run inside a repository, it SHALL list in the plan and the report the exact commands, or the settings entries where a sign-in is a file edit, and SHALL check on the next run. It SHALL NOT check repository state otherwise.

#### Scenario: No GitHub credential
- **WHEN** none of `GH_TOKEN`, `GITHUB_TOKEN` and a `gh` login is set
- **THEN** the plan lists the credential as waiting for a sign-in and `setup` is incomplete

#### Scenario: No gh
- **WHEN** `gh` is not installed and `GH_TOKEN` is set
- **THEN** the credential is satisfied and `gh` is not in the plan

#### Scenario: Outside a repository
- **WHEN** `setup` runs outside a git repository
- **THEN** no push access check is made

## ADDED Requirements

### Requirement: A Claude token sign-in is offered
When Claude Code is not signed in, the plan and the report SHALL give two ways: `claude auth login`, and for a token from `claude setup-token`, two entries under `env` in Claude's user settings file: `CLAUDE_CODE_OAUTH_TOKEN` with a placeholder value, and `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` set to `1`. They SHALL say why an exported token is not enough and what the second entry changes.

#### Scenario: Claude Code not signed in
- **WHEN** `setup`'s check finds Claude Code not signed in
- **THEN** the plan and the report list `claude auth login` and the two settings entries, show the token only as a placeholder, and say to merge the entries into the existing file, set its mode to 600, keep it out of any dotfile sync and start a new session

#### Scenario: Another config directory
- **WHEN** `CLAUDE_CONFIG_DIR` is set and Claude Code is not signed in
- **THEN** the handoff names `$CLAUDE_CONFIG_DIR/settings.json` as the file

#### Scenario: Not signed in on Codex
- **WHEN** `setup` runs on Codex, Claude Code is not signed in and the crosscheck has a Claude reviewer, configured or planned
- **THEN** the handoff also says to export `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex

#### Scenario: Token placed
- **WHEN** the user has put both entries in the settings file and runs `setup` again in a new Claude Code session
- **THEN** the Claude sign-in is done and no crosscheck sign-in is left

### Requirement: A token sign-in reaches the crosscheck
When Claude Code is signed in with a token and the crosscheck has a Claude reviewer, configured or planned, `setup` SHALL list the crosscheck's Claude sign-in as left to do, with the fix for its CLI, and the report SHALL say incomplete, unless the reviewer can sign in: by `claude auth login`, or by a token in Claude's user settings file with `ACPX_CLAUDE_INCLUDE_USER_SETTINGS` set to `1` in `setup`'s environment. An exported token does not reach it.

#### Scenario: Token without the entry on Claude Code
- **WHEN** `setup` runs on Claude Code, Claude Code is signed in with a token, a Claude reviewer is configured and the variable is not set
- **THEN** the report is incomplete, gives the settings entry to add and says what it changes

#### Scenario: Token without the variable on Codex
- **WHEN** `setup` runs on Codex, Claude Code is signed in with a token, a Claude reviewer is configured and the variable is not set
- **THEN** the report is incomplete, says to export `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex and says what it changes

#### Scenario: Token only exported on Codex
- **WHEN** `setup` runs on Codex, a Claude reviewer is configured, the variable is not set, and Claude Code is signed in only by a token exported in the shell
- **THEN** the report is incomplete and, in one handoff, says to put the token under `env` in Claude's user settings file, with the same steps as the Claude sign-in handoff, and to export the variable

#### Scenario: No Claude reviewer
- **WHEN** Claude Code is signed in with a token, the variable is not set, and the crosscheck has no Claude reviewer configured or planned
- **THEN** no crosscheck sign-in is listed

#### Scenario: Signed in with a login
- **WHEN** Claude Code is signed in with `claude auth login` and the variable is not set
- **THEN** no crosscheck sign-in is listed
