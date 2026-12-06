# Spec Delta

## Purpose

Defines the `codagent` plugin and its `setup` skill: how one install brings a new user's machine to the point where a change can be defined, implemented and reviewed, with one approval and no step-by-step prompts.

## ADDED Requirements

### Requirement: One plugin installs the others on Claude Code
The `codagent` plugin in `human-workflows/codagent/plugin` SHALL list `define-openspec-change` and `codagent-archon` as dependencies in its Claude Code manifest, so installing it installs both.

#### Scenario: Install on Claude Code
- **WHEN** a user installs `codagent` from the marketplace on Claude Code
- **THEN** `define-openspec-change` and `codagent-archon` are installed with it

### Requirement: Setup installs the other plugins on Codex
On Codex, which has no plugin dependencies, the `setup` skill SHALL install `define-openspec-change` and `codagent-archon` when they are missing, as part of the approved plan, and SHALL tell the user to start a new Codex session.

#### Scenario: Plugins missing on Codex
- **WHEN** `setup` runs on Codex and either plugin is not installed
- **THEN** both are in the plan, are installed after approval, and the report says to start a new session

<!-- deferred-to-design: how the setup skill is invoked on Codex, since the define plugin's `setup` skill already answers to `$setup`. -->

### Requirement: Setup reads before it changes
The `setup` skill SHALL make only read-only checks until the user approves the plan.

#### Scenario: Checks only
- **WHEN** `setup` starts
- **THEN** it installs nothing and writes nothing until the user approves the plan

### Requirement: The plan is shown once
The skill SHALL show one plan of everything to install or configure, and SHALL take one approval of the whole plan. It SHALL NOT ask about items one by one, and SHALL offer no way to leave an item out.

#### Scenario: One approval
- **WHEN** the plan is shown and the user approves it
- **THEN** every item in the plan is carried out with no further question

#### Scenario: Declined
- **WHEN** the user declines the plan
- **THEN** nothing is installed or written

### Requirement: Each item shows its state
The plan SHALL name each item's state: missing, outdated, incompatible, or waiting for a sign-in. An item that is present and compatible SHALL NOT be in the plan.

#### Scenario: Mixed machine
- **WHEN** `jq` is missing, `acpx` is below 0.23, and `git` is current
- **THEN** the plan lists `jq` as missing and `acpx` as outdated, and does not list `git`

### Requirement: Minimum versions are checked
The skill SHALL treat Node below 22, `openspec` below 1.17, `acpx` below 0.23, a GitHub forge plugin below 0.15, and an Archon below the minimum version the plugin names as outdated, and SHALL put each upgrade in the plan.

#### Scenario: Old acpx
- **WHEN** `acpx` 0.20 is installed
- **THEN** the plan upgrades it

### Requirement: Archon must be the fork
The skill SHALL treat an Archon that is not the Codagent fork, and an Archon built from source, as a blocker, report it, and SHALL NOT replace it or install a binary beside it.

#### Scenario: Stock Archon
- **WHEN** the installed `archon` is the upstream build
- **THEN** the report names it as a blocker and `setup` is incomplete

#### Scenario: Source build
- **WHEN** the installed `archon` is a build from source and is below the minimum version
- **THEN** the report names it as a blocker, tells the user to update their checkout, and no binary is installed

### Requirement: The retired plugin of the same name is flagged
The skill SHALL report an installed `codagent@agent-skills` plugin as incompatible, SHALL put the command to remove it in the plan, and SHALL NOT remove it. `setup` SHALL stay incomplete until it is gone.

#### Scenario: Old plugin present
- **WHEN** `codagent@agent-skills` is installed
- **THEN** the plan lists it as incompatible with the removal command, and the report is incomplete

### Requirement: Installs stop at the first failure
The skill SHALL stop at the first failed install, and SHALL report what was done and what is left. A re-run SHALL continue from there.

#### Scenario: A failed install
- **WHEN** an install fails
- **THEN** no later install runs, and the report names the failure, what was installed, and what remains

### Requirement: System tools come from the machine's package manager
The skill SHALL install `git`, `jq`, `cloc` and Node through the package manager the machine has, and Node only when that package manager can supply Node 22 or later. When there is no package manager, when it cannot supply a required version, or when an install needs `sudo` (global installs of `openspec` and `acpx` included), the plan SHALL show the exact command for the user to run, and `setup` SHALL stay incomplete until the tool is present.

#### Scenario: No package manager
- **WHEN** `jq` is missing and no package manager is found
- **THEN** the plan gives the command to run, and the report is incomplete

#### Scenario: Package manager too old
- **WHEN** Node is missing and the package manager offers only Node below 22
- **THEN** the plan gives a command that installs Node 22 or later, and the report is incomplete until it is run

### Requirement: Sign-ins are handed to the user
The skill SHALL NOT run a sign-in and SHALL NOT require `gh`. For each provider `setup` adds, for a GitHub credential (`GH_TOKEN`, `GITHUB_TOKEN` or a `gh` login), and for `git` push access to `origin` when run inside a repository, it SHALL list the exact commands and SHALL check on the next run. It SHALL NOT check repository state otherwise.

#### Scenario: No GitHub credential
- **WHEN** none of `GH_TOKEN`, `GITHUB_TOKEN` and a `gh` login is set
- **THEN** the plan lists the credential as waiting for a sign-in and `setup` is incomplete

#### Scenario: No gh
- **WHEN** `gh` is not installed and `GH_TOKEN` is set
- **THEN** the credential is satisfied and `gh` is not in the plan

#### Scenario: Outside a repository
- **WHEN** `setup` runs outside a git repository
- **THEN** no push access check is made

### Requirement: The crosscheck is explained in the plan
The plan SHALL explain the crosscheck in a few plain sentences, for a user who has never heard of it: what it is, that it is read-only, that it runs on another CLI when one is installed, and that it uses the user's own login.

#### Scenario: Explanation shown
- **WHEN** the plan is shown
- **THEN** the same message contains the explanation

### Requirement: Reviewer entries are written by setup
The skill SHALL put in the plan one crosscheck reviewer entry for each installed CLI among `claude`, `codex` and `agy`, and SHALL write the approved entries in the format the define plugin reads. It SHALL keep any existing entry for a CLI and change only the crosscheck list.

#### Scenario: Two CLIs installed
- **WHEN** `claude` and `codex` are installed and no config exists
- **THEN** after approval the config holds one entry for each

#### Scenario: Existing entry
- **WHEN** the config already has an entry for `codex`
- **THEN** the plan shows it beside the recommendation and keeps it unless the user changes it

### Requirement: The telemetry question is in the plan
The plan SHALL ask whether to turn off Archon's anonymous usage events, with the default on. An opt-out SHALL be written to `~/.archon/.env` as `ARCHON_TELEMETRY_DISABLED=1`. Staying on SHALL write nothing.

#### Scenario: Opt out
- **WHEN** the user approves the plan with telemetry off
- **THEN** `~/.archon/.env` holds `ARCHON_TELEMETRY_DISABLED=1`

#### Scenario: A choice exists
- **WHEN** `ARCHON_TELEMETRY_DISABLED` or `DO_NOT_TRACK` is set, or `~/.archon/.env` holds a choice
- **THEN** the question is not asked and the choice is not changed

### Requirement: The archon-cli skill is installed at user scope
The skill SHALL install Archon's `archon-cli` skill for the user, so it is available from any directory, and SHALL NOT write into a repository's working tree.

#### Scenario: Outside a repository
- **WHEN** `setup` runs from the home directory
- **THEN** the `archon-cli` skill is installed and no repository is touched

### Requirement: The pack is installed by version
The skill SHALL install the pack at the version that matches the installed plugins, with Archon's own installer.

#### Scenario: Pack missing
- **WHEN** the pack is not installed
- **THEN** the plan includes it at the matching version

### Requirement: The report says ready or incomplete
The skill SHALL end with a report. It SHALL say ready only when every tool is at a compatible version, Archon runs, the providers are added, the pack is installed, every sign-in is done, and no server restart is left. Otherwise it SHALL say incomplete and list what is left.

#### Scenario: Waiting on a sign-in
- **WHEN** every install succeeds but a provider is not signed in
- **THEN** the report is incomplete and names the sign-in

### Requirement: An Archon upgrade carries its dependents
When `setup` installs or upgrades Archon, it SHALL add every provider again in the same plan, because an installed provider must match the CLI version. When a server was already running, the report SHALL list restarting it as left for the person, and SHALL NOT stop it.

#### Scenario: Upgrade with a server running
- **WHEN** `setup` upgrades Archon and a server is running
- **THEN** the providers are added again and the report lists the server restart as left to do

### Requirement: Secrets are never read or shown
The skill SHALL NOT read or print credential files or tokens.

#### Scenario: A token is set
- **WHEN** `GH_TOKEN` is set
- **THEN** the report says a credential is present and does not show its value
