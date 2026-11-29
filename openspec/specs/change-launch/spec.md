# change-launch Specification

## Purpose
TBD - created by archiving change align-pack-with-archon. Update Purpose after archive.

## Requirements

### Requirement: Every run starts on the change's item
The `implement-change` skill in `human-workflows/archon/` SHALL start each run with the change name as its Archon item, and with `--no-wait`, so that Archon refuses the start instead of queuing it while the item is held.

#### Scenario: Launch
- **WHEN** the skill launches a run for a change
- **THEN** the run belongs to the item named after the change, and `archon workflow runs --item <change-name>` lists it

### Requirement: An open run on the change refuses the launch
Before it launches, the skill SHALL read the item's runs. When any run on the item is pending, running or paused, whatever its workflow is named, the skill SHALL launch nothing, and SHALL tell the person which run holds the change and its state. The skill SHALL NOT end, answer or resume that run itself.

#### Scenario: Run waits at its review page
- **WHEN** the change's run is paused at its review page and the person asks the skill to implement the change again
- **THEN** the skill launches nothing and names the paused run and its state

#### Scenario: Open run under another workflow name
- **WHEN** an open run on the item was started under a different name for the implement workflow
- **THEN** the skill launches nothing and names that run

### Requirement: A run that finished does not block
A completed, failed or cancelled run on the item SHALL NOT stop a new launch.

#### Scenario: Earlier run failed
- **WHEN** the change's only run on the item failed
- **THEN** the skill launches the new run

### Requirement: A launch held at the last moment is reported as held
When the launch is refused, or its run comes back cancelled, because another run of the workflow holds the item, the skill SHALL name the holding run, SHALL NOT report the launch as a failed run, and SHALL NOT start waiting on it.

#### Scenario: Two launches at once
- **WHEN** another run takes the item between the skill's read and its launch
- **THEN** the skill reports that the change is held by that run

### Requirement: A failed read of the change's runs stops the launch
When the item's runs cannot be read, the skill SHALL stop and report the error, and SHALL NOT treat the failure as an item with no runs. A repository that Archon has not registered yet, and an item that no run has named yet, SHALL count as having no runs.

#### Scenario: First run in a repository
- **WHEN** Archon has not yet registered the repository
- **THEN** the skill registers the repository and launches the run

#### Scenario: First run on a change
- **WHEN** no run has named the change's item yet
- **THEN** the skill launches the run

#### Scenario: File store
- **WHEN** Archon uses the file store, where items cannot be read
- **THEN** the skill stops and says the plugin needs Archon's database store

### Requirement: The run uses the current config
A run the skill starts SHALL read the role bindings as they are at launch, not the config of the item's earlier runs.

#### Scenario: Bindings changed since the last run
- **WHEN** the person changed a role binding after the change's last run
- **THEN** the new run uses the changed binding
