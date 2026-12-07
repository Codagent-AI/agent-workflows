# change-launch Specification

## Purpose
TBD - created by archiving change align-pack-with-archon. Update Purpose after archive.

## Requirements

### Requirement: Every run starts on the change's item
The `implement-on-archon` skill in `human-workflows/archon/` SHALL start each run with the change name as its Archon item, and with `--no-wait`, so that Archon refuses the start instead of queuing it while the item is held.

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

### Requirement: The skill starts a maintenance run from an issue or text
The `implement-on-archon` skill in `human-workflows/archon/` SHALL start the maintenance workflow when given an issue URL, `#` followed by digits, or text that contains a space. It SHALL start the existing workflow when given a single word that names a committed change. It SHALL treat any other single word as a change name and report that no such change exists. It SHALL NOT read it as text.

#### Scenario: An issue URL
- **WHEN** the person gives the skill an issue URL
- **THEN** the skill starts a maintenance run with that URL as its target

#### Scenario: A change name
- **WHEN** the person gives a single word that names a committed change
- **THEN** the skill starts the existing workflow as before

#### Scenario: A single word that names no change
- **WHEN** the person gives a single word that names no committed change
- **THEN** the skill reports that no such change exists and starts nothing

#### Scenario: Text
- **WHEN** the person gives text such as `Upgrade Vite to 7`
- **THEN** the skill starts a maintenance run with that text as its target

### Requirement: A maintenance run starts on the issue's item
For a target that names an issue, the skill SHALL resolve the reference through the forge before it launches, and SHALL start the run with an item built from the issue's host, repository and number, so that `#N` and the issue's URL give the same item. The item SHALL be `<host>/<owner>/<repo>#<number>`, lowercased, with no fallback to the number alone.

#### Scenario: Number and URL give one item
- **WHEN** a run is open on issue 55 from `#55` and the person asks for the same issue by its URL
- **THEN** the skill launches nothing and names the open run

#### Scenario: The reference cannot be resolved
- **WHEN** the forge cannot resolve the issue's reference
- **THEN** the skill stops and reports the error and launches nothing

### Requirement: An issue's default branch is its own
When the person names no branch, the skill SHALL build the default branch from the issue's repository and number, so that issues of different repositories never share a branch and a relaunch of the same issue reuses its branch.

#### Scenario: Same number in two repositories
- **WHEN** issue 55 of one repository and issue 55 of another are launched from one checkout
- **THEN** the items differ and so do the default branches

#### Scenario: Same issue again
- **WHEN** the same issue is launched again after a stop
- **THEN** the default branch is the same as before

### Requirement: An issue's item is held like a change's item
The skill SHALL apply the rules for holding an item to an issue's item as it does to a change's item. An open run refuses the launch and is named, a finished run does not block, a launch held at the last moment is reported as held, and an unreadable item stops the launch.

#### Scenario: Open run refuses the launch
- **WHEN** a run on the issue is paused at its review page
- **THEN** the skill launches nothing and names the paused run and its state

#### Scenario: Earlier run finished
- **WHEN** the issue's only earlier run failed or was stopped by triage
- **THEN** the skill launches the new run

#### Scenario: The item cannot be read
- **WHEN** the issue's item's runs cannot be read
- **THEN** the skill stops and reports the error, and does not treat it as an item with no runs

### Requirement: A plain text run has no item
For a target that is plain text, the skill SHALL launch the run with no item and SHALL tell the person that the run is not held against another run on the same text.

#### Scenario: Text launched twice
- **WHEN** the person launches the same text twice without naming a branch
- **THEN** both runs start on different default branches and the skill said each time that nothing holds the text

### Requirement: A maintenance launch needs no committed change
The skill SHALL NOT look for a committed change before it launches a maintenance run. It SHALL start the run from the remote default branch, or from the branch the person names.

#### Scenario: No change folder in the repository
- **WHEN** the repository has no `openspec/changes/` folder
- **THEN** the skill still launches the maintenance run

### Requirement: A triage stop is reported as a stop
When a maintenance run ends because triage stopped, the skill SHALL give the person the whole stop reason, read from the run's saved result and not from a shortened summary, and SHALL say to edit the issue and launch again, or to change the text and launch again when the target was text. It SHALL NOT report the stop as a failed run, offer to resume it, or look for a pull request.

#### Scenario: Triage stops for missing information
- **WHEN** the run ends because triage needs the expected behavior
- **THEN** the skill reports that reason and says to edit the issue and launch again

### Requirement: A relaunch after a stop needs nothing from the person
When the person launches again on an issue whose last run ended at a triage stop, the skill SHALL start the run without asking the person to name a branch or to clean up the earlier run.

#### Scenario: Launch again after editing the issue
- **WHEN** the person edits the issue after a stop and asks the skill to implement it again
- **THEN** the skill launches a new run and asks for no branch name

### Requirement: The review page is found through the issue
For a target that named an issue, the skill SHALL follow the run to its review page and find the latest page through the issue's item, as it does through a change's item.

#### Scenario: Latest page of an issue
- **WHEN** the person asks for the review page of an issue whose run reached review
- **THEN** the skill gives the latest page of the newest run on the issue's item
