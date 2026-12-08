# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The plan is shown once`
- TO: `### Requirement: The plan is shown in two parts`

## MODIFIED Requirements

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

### Requirement: The crosscheck is explained in the plan
When the plan installs acpx or changes the crosscheck reviewer list, those steps SHALL explain the crosscheck in plain words, for a user who has never heard of it: what it is, that it reviews the spec before the user builds, that it is read-only, that it runs on another CLI when one is installed, and that it uses the user's own login. A change to the reviewer list SHALL be in part 2, in a section of its own that says what, why and how, and SHALL NOT be a step of part 1.

#### Scenario: Explanation shown
- **WHEN** the plan adds a reviewer
- **THEN** part 2's crosscheck section explains the crosscheck

#### Scenario: acpx and a reviewer
- **WHEN** the plan installs acpx and adds a reviewer
- **THEN** part 1 installs acpx and has no reviewer step, and part 2 has the crosscheck section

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

## ADDED Requirements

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
