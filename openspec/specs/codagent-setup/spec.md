# codagent-setup Specification

## Purpose
Defines the `codagent` plugin and its `setup` skill: how one install brings a new user's machine to the point where a change can be defined, implemented and reviewed, with separate installation and configuration plans, one approval for each part with changes, and no step-by-step prompts.

## Requirements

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

<!-- confirmed in acceptance: how Codex invokes the plugin's `setup` skill. The define plugin no longer has one. -->

### Requirement: Setup reads before it changes
The `setup` skill SHALL make only read-only checks until the user approves both parts of the plan. It SHALL run Archon's version check with `ARCHON_TELEMETRY_DISABLED=1`. An installed Archon refreshing its own install record while it runs is not a change by `setup`. Nor is Archon adding its own user record while `setup` reads the role bindings.

#### Scenario: Checks only
- **WHEN** `setup` starts
- **THEN** it installs nothing and writes nothing until the user approves both parts of the plan

#### Scenario: A stock Archon is checked
- **WHEN** the installed `archon` is a stock Archon with telemetry on
- **THEN** the check sends no usage event

#### Scenario: Reading the bindings is declined
- **WHEN** `setup` reads the role bindings and the user declines the plan
- **THEN** no Archon config file exists that did not exist before, and no binding has changed

### Requirement: The plan is shown in two parts
The skill SHALL show the plan in two parts. Part 1 SHALL hold every step of the plan except the configuration. Part 2 SHALL hold the configuration: the crosscheck reviewer list and the role bindings. The skill SHALL show part 2 only after the user approves part 1, and SHALL install or write nothing until the user approves both parts. After both approvals it SHALL carry out part 1 and then part 2 with no further question. When only one part has anything to do, the skill SHALL show that part alone and take one approval. It SHALL NOT ask about items one by one, and SHALL NOT offer to leave an item out.

#### Scenario: Both parts approved
- **WHEN** the user approves part 1 and then part 2
- **THEN** every item in part 1 is carried out, then every item in part 2, with no further question

#### Scenario: Part 1 approved
- **WHEN** the user approves part 1
- **THEN** nothing is installed or written yet, and part 2 is shown

#### Scenario: Declined
- **WHEN** the user declines part 1 or part 2
- **THEN** nothing is installed or written

#### Scenario: One approval
- **WHEN** every tool, provider and plugin is in place and only the role bindings are left
- **THEN** the skill shows only part 2, takes one approval, and carries it out with no further question

### Requirement: Each item shows its state
Each step of the plan SHALL show the item's state through what the step does: it installs a missing item, upgrades an outdated one, tells the user what to change for an incompatible one, or asks the user to sign in. An item that is present and compatible SHALL NOT be in the plan.

#### Scenario: Mixed machine
- **WHEN** `jq` is missing, `acpx` is below 0.23, and `git` is current
- **THEN** the plan installs `jq` and upgrades `acpx`, and does not list `git`

### Requirement: Minimum versions are checked
The skill SHALL treat Node below 22, `openspec` below 1.17, `acpx` below 0.23, a GitHub forge plugin below 0.15, and an Archon below the minimum version the plugin names (comparing only the three numbers for a source build, which reports no fork revision) as outdated, and SHALL put each upgrade in the plan.

#### Scenario: Old acpx
- **WHEN** `acpx` 0.20 is installed
- **THEN** the plan upgrades it

### Requirement: Archon must be the fork
The skill SHALL treat an Archon that is not the Codagent fork as a blocker, report it, and SHALL NOT replace it or install a binary beside it. It SHALL accept a fork built from source at or above the minimum version and report it as a source build. It SHALL treat a source build below the minimum as a blocker and tell the user to update their checkout. It SHALL NOT install a binary beside a source build.

#### Scenario: Stock Archon
- **WHEN** the installed `archon` is the upstream build
- **THEN** the report names it as a blocker and `setup` is incomplete

#### Scenario: Source build at the minimum
- **WHEN** the installed `archon` is the fork built from source, at or above the minimum version
- **THEN** Archon is not in the plan, the report says it is a source build, and no binary is installed

#### Scenario: Old source build
- **WHEN** the installed `archon` is the fork built from source and is below the minimum version
- **THEN** the report names it as a blocker, tells the user to update their checkout, and no binary is installed

### Requirement: Archon needs a release binary for the platform
When Archon is missing, or is a release binary below the minimum version, and the fork's release has no binary for the machine's platform and architecture, the skill SHALL report Archon as a blocker that names the platform, and SHALL NOT try to install it.

#### Scenario: No binary for the platform
- **WHEN** Archon is missing on a platform the fork's release has no binary for
- **THEN** the report names the platform, Archon is not installed, and `setup` is incomplete

### Requirement: The retired plugin of the same name is flagged
The skill SHALL report an installed `codagent@codagent` or `codagent@agent-skills` plugin as incompatible, SHALL put the command to remove it in the plan, and SHALL NOT remove it. `setup` SHALL stay incomplete until it is gone.

#### Scenario: Old plugin present
- **WHEN** `codagent@codagent` or `codagent@agent-skills` is installed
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

### Requirement: The crosscheck is explained in the plan
When the plan installs acpx or changes the crosscheck reviewer list, those steps SHALL explain the crosscheck in plain words, for a user who has never heard of it: what it is, that it reviews the spec before the user builds, that it is read-only, that it runs on another CLI when one is installed, and that it uses the user's own login. A change to the reviewer list SHALL be in part 2, in a section of its own that says what, why and how, and SHALL NOT be a step of part 1.

#### Scenario: Explanation shown
- **WHEN** the plan adds a reviewer
- **THEN** part 2's crosscheck section explains the crosscheck

#### Scenario: acpx and a reviewer
- **WHEN** the plan installs acpx and adds a reviewer
- **THEN** part 1 installs acpx and has no reviewer step, and part 2 has the crosscheck section

### Requirement: Reviewer entries are written by setup
The skill SHALL put in the plan one crosscheck reviewer entry for each installed CLI among `claude`, `codex` and `agy`, and SHALL write the approved entries in the format the define plugin reads. It SHALL keep any existing entry for a CLI and change only the crosscheck list.

#### Scenario: Two CLIs installed
- **WHEN** `claude` and `codex` are installed and no config exists
- **THEN** after approval the config holds one entry for each

#### Scenario: Existing entry
- **WHEN** the config already has an entry for `codex`
- **THEN** the plan shows it beside the recommendation and keeps it unless the user changes it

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
The skill SHALL end with a report. It SHALL say ready only when every tool is at a compatible version, Archon runs, the providers are added, the pack is installed, every sign-in is done, no server restart is left, and all four roles are bound to providers that are added. Otherwise it SHALL say incomplete and list what is left.

#### Scenario: Waiting on a sign-in
- **WHEN** every install succeeds but a provider is not signed in
- **THEN** the report is incomplete and names the sign-in

#### Scenario: A role is unbound
- **WHEN** everything else is ready and `@tester` has no binding
- **THEN** the report is incomplete and gives the command to bind `@tester`

#### Scenario: Codex's models unreadable
- **WHEN** everything else is ready, all four roles are bound, and Codex's model list cannot be read
- **THEN** the report says ready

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

### Requirement: Unbound roles are recommended in part 2
For each of the pack's four roles, `@implementor`, `@reviewer`, `@tester` and `@lead`, that has no binding, the skill SHALL put a recommended provider, model and effort in part 2 of the plan, in a role bindings section that says what, why and how. A role that is already bound SHALL NOT be in part 2.

#### Scenario: Nothing bound
- **WHEN** no role is bound and Claude Code and Codex are installed
- **THEN** part 2 binds all four roles, and the user approves them with part 2

#### Scenario: Some roles bound
- **WHEN** `@reviewer` and `@lead` are bound and the other two are not
- **THEN** part 2 binds only `@implementor` and `@tester`

#### Scenario: All roles bound
- **WHEN** all four roles are bound
- **THEN** part 2 has no role bindings section

### Requirement: The recommendation starts from a table
The skill SHALL start its recommendation from one table that ships with it. Each role has a size, a preferred CLI and an effort: `@implementor` balanced, Codex, medium; `@reviewer` balanced, Claude, high; `@tester` small, Codex, medium; `@lead` flagship, Claude, high. For Claude the sizes are `opus`, `sonnet` and `haiku`. For Codex each size is the newest listed model of the line the table names.

#### Scenario: Both CLIs installed
- **WHEN** Claude Code and Codex are installed, and the table names `astra`, `sol` and `luna` for Codex
- **THEN** part 2 recommends Codex's newest `sol` medium for `@implementor`, Claude `sonnet` high for `@reviewer`, Codex's newest `luna` medium for `@tester`, and Claude `opus` high for `@lead`

#### Scenario: Newest model of a line
- **WHEN** Codex lists `gpt-6.1-sol` and `gpt-6.2-sol`
- **THEN** the recommendation for a balanced Codex role is `gpt-6.2-sol`

### Requirement: A missing CLI is replaced at the same size
A role whose preferred CLI is not installed SHALL use the other CLI at the same size. When part 2 binds a role and all four roles, kept and proposed together, use the same CLI, part 2 SHALL say that the same vendor builds, reviews and tests the work.

#### Scenario: Only Claude Code installed
- **WHEN** Claude Code is installed and Codex is not
- **THEN** part 2 recommends `sonnet` medium for `@implementor`, `sonnet` high for `@reviewer`, `haiku` medium for `@tester` and `opus` high for `@lead`, and says the same vendor builds, reviews and tests the work

#### Scenario: Only Codex installed
- **WHEN** Codex is installed and Claude Code is not
- **THEN** part 2 recommends Codex's newest `sol` medium for `@implementor`, `sol` high for `@reviewer`, `luna` medium for `@tester` and `astra` high for `@lead`, and says the same vendor builds, reviews and tests the work

### Requirement: The user can change the recommendation before approving
Before the user approves part 2, the skill SHALL take changes to the role bindings in the user's own words, such as not using one of the CLIs, another model or effort for a role, or Pi for a role. It SHALL show part 2 again with the changes and ask again. It SHALL bind a role to a model the user names. When a changed binding needs a provider that is not added, part 2 SHALL add the provider before binding the role.

#### Scenario: Not using Codex
- **WHEN** Claude Code and Codex are installed and the user says they don't want to use Codex
- **THEN** part 2 is shown again with Claude `sonnet` medium for `@implementor`, `sonnet` high for `@reviewer`, `haiku` medium for `@tester` and `opus` high for `@lead`, and says the same vendor builds, reviews and tests the work

#### Scenario: A named model
- **WHEN** the user asks for `@implementor` on Claude `opus`
- **THEN** part 2 is shown again with that binding and the other roles unchanged

#### Scenario: A role on Pi
- **WHEN** Pi is installed, Archon's Pi provider is not added, and the user asks for `@tester` on a Pi model they name
- **THEN** part 2 adds Archon's Pi provider and binds `@tester` to that model

### Requirement: A role with no recommendation is left for the user
When the skill cannot pick a model for an unbound role, because Codex lists no model of the line the table names or because neither Claude Code nor Codex is installed, `setup` SHALL NOT bind that role. It SHALL say it could not pick a model and give the command to bind it by hand: in part 2 when it finds this while planning, or in the report when it finds it just before writing. `setup` SHALL stay incomplete while the role is unbound.

#### Scenario: Codex line renamed
- **WHEN** only Codex is installed and it lists no model of the line the table names for `@tester`
- **THEN** part 2 does not bind `@tester`, says no model could be picked for it and gives the command to bind it, and the report is incomplete

#### Scenario: Neither CLI installed
- **WHEN** neither Claude Code nor Codex is installed
- **THEN** part 2 binds no role and gives each role's bind command, and the report is incomplete

#### Scenario: Line missing after install
- **WHEN** part 2 named Codex's `luna` line for `@tester` before jq was installed, and after jq is installed Codex lists no `luna` model
- **THEN** `@tester` is not bound, the other approved roles are, and the report gives the command to bind `@tester`

### Requirement: Existing bindings are found without changing anything
Before approval the skill SHALL find the role bindings in both the Archon home and the user's own preferences. When `~/.archon/config.yaml` does not exist, no role counts as bound in the plan, and `setup` SHALL NOT run Archon before approval to find out. When the bindings cannot be read, or the user's own preferences cannot be read, they SHALL count as unknown: `setup` SHALL write no binding, say why, and stay incomplete.

#### Scenario: No Archon config
- **WHEN** `~/.archon/config.yaml` does not exist
- **THEN** every role is recommended in part 2, and Archon is not run before approval to read the bindings

#### Scenario: Bound in the user's own preferences
- **WHEN** `@tester` is bound only in the user's own preferences
- **THEN** `@tester` counts as bound and is not in part 2

#### Scenario: Preferences unreadable
- **WHEN** Archon reads the Archon home's bindings but warns that it could not read the user's own preferences
- **THEN** no binding is written, the report says the bindings could not be read, and `setup` is incomplete

### Requirement: Codex's models are read without a refresh
The skill SHALL read the models the installed Codex offers without a network refresh, without a Codex login, and without changing Codex's files. When neither jq nor Node is installed at planning time, part 2 SHALL name the Codex line for each role, and `setup` SHALL pick the model after installing them.

#### Scenario: Not signed in to Codex
- **WHEN** Codex is installed and not signed in
- **THEN** part 2 still recommends Codex models

#### Scenario: No jq or Node yet
- **WHEN** Codex is installed and neither jq nor Node is
- **THEN** part 2 names Codex's `sol` line for `@implementor`, and after jq or Node is installed the binding written is the newest `sol` model Codex lists

### Requirement: Approved bindings are written with Archon's command
After the providers are added, the skill SHALL write each approved binding with Archon's alias command, in the Archon home, one at a time, and SHALL stop at the first failed write. Just before writing, it SHALL read the bindings again with Archon, even when `~/.archon/config.yaml` does not exist, and skip any role that is now bound.

#### Scenario: Archon installed in the same run
- **WHEN** Archon is missing at planning time and the user approves both parts of the plan
- **THEN** the bindings are written after Archon and its providers are installed, and the report lists them

#### Scenario: Bound between plan and write
- **WHEN** the user binds `@lead` after the plan is shown and before `setup` writes
- **THEN** `setup` skips `@lead` and writes the other approved bindings

#### Scenario: Bound in the user's own preferences with no config file
- **WHEN** `@lead` is bound only in the user's own preferences and `~/.archon/config.yaml` does not exist
- **THEN** part 2 recommends `@lead`, `setup` skips it just before writing, and the report lists it as kept

#### Scenario: A write fails
- **WHEN** writing the binding for `@reviewer` fails
- **THEN** no later binding is written, the report names `@reviewer` with its command, and `setup` is incomplete

### Requirement: Bindings wait for what they need
The skill SHALL write no binding when, after part 1 runs, Archon cannot be used, the bindings cannot be read, or an approved role still cannot be checked because a tool was left for the user to install. The report SHALL list the bindings as deferred. When Archon is a blocker that `setup` does not fix, part 2 SHALL bind no role.

#### Scenario: Archon deferred
- **WHEN** Archon's install is deferred because `curl` is missing
- **THEN** no binding is written and the report lists the bindings as deferred with Archon

#### Scenario: jq left for the user
- **WHEN** neither jq nor Node is installed, and installing jq is a command the user has not yet run
- **THEN** no binding is written and the report lists the bindings as deferred

#### Scenario: Stock Archon
- **WHEN** the installed `archon` is a stock Archon
- **THEN** part 2 binds no role, no binding is written, and the report names the blocker

### Requirement: Kept bindings are left as they are
The skill SHALL NOT change a role's existing binding, including its model and effort, and SHALL NOT check that its model is still offered. When a kept binding names one of Archon's maintained providers, Claude, Codex or Pi, and that provider is not added, the report SHALL flag it with the command to add the provider, and `setup` SHALL stay incomplete until it is added. Other providers SHALL NOT be checked.

#### Scenario: Custom binding kept
- **WHEN** the user has bound `@tester` to a model the recommendation would not pick
- **THEN** the binding is unchanged after `setup` runs

#### Scenario: Provider not added
- **WHEN** `@tester` is bound to Pi and Archon's Pi provider is not added
- **THEN** the report flags `@tester` with the command to add the Pi provider, and `setup` is incomplete

### Requirement: The report lists the bindings and how to change them
The report SHALL list all four roles' bindings, each with its provider, model and effort and whether `setup` wrote or kept it, and SHALL give the command to change a binding at the scope that decides it. When part 2 binds a role, it SHALL say the bindings are a recommendation the user can change now or later, and SHALL give the same command.

#### Scenario: Report after writing
- **WHEN** `setup` writes two bindings and keeps two
- **THEN** the report lists all four, marks which were written and which were kept, and gives the command to change one

#### Scenario: Role decided by the user's own preferences
- **WHEN** `@lead` is bound in the user's own preferences
- **THEN** the command given for changing `@lead` changes the user's own preferences

#### Scenario: Plan with nothing to bind
- **WHEN** all four roles are bound and the plan has other steps
- **THEN** the plan does not mention changing bindings

### Requirement: Pi is offered when installed
When the `pi` CLI is on PATH, the report SHALL say that any role can be bound to Pi and give the command to bind a role to it. On a release binary it SHALL also give the command to add Archon's Pi provider first. A source build supplies the provider itself. Part 2 SHALL say the same when it binds a role. Pi SHALL NOT be part of the recommendation.

#### Scenario: Pi installed
- **WHEN** `pi` is on PATH and part 2 binds roles
- **THEN** part 2 and the report mention Pi with its commands, and no role is recommended on Pi

#### Scenario: Pi with a source build
- **WHEN** `pi` is on PATH and Archon is a source build
- **THEN** the Pi note gives the command to bind a role and no command to add the Pi provider

#### Scenario: Pi not installed
- **WHEN** `pi` is not on PATH
- **THEN** neither the plan nor the report offers Pi, though the report still flags a kept binding that uses it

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
