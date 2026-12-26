# pack-installation Specification

## Purpose
Defines how the Codagent pack in `factory-workflows/archon/` is laid out as an Archon plugin, installed and updated by version, named once installed, and run from a clone of the repository.

## Requirements

### Requirement: The pack folder is a plugin root
The pack SHALL keep its files in `factory-workflows/archon/` as an Archon plugin root: `archon-plugin.json` at the root, each workflow in its own folder there, and `.pack/` and `.shared/` beside them. The folder SHALL hold no `.archon/workflows/codagent/` copy of the pack.

#### Scenario: The folder loads as one pack
- **WHEN** `archon validate workflows --workflow-source factory-workflows/archon` runs from the repository root
- **THEN** it loads every workflow of the pack as the pack `codagent`, with no load error

#### Scenario: No second copy
- **WHEN** the repository is checked out at any commit that includes this change
- **THEN** `factory-workflows/archon/` holds no `.archon/workflows/codagent/` folder

### Requirement: The manifest names the pack and its entrypoints
The manifest SHALL declare a workflow pack named `codagent`, with the owner `Codagent-AI` and exactly two entrypoints, `implement-change` and `implement-maintenance`. It SHALL declare no version.

#### Scenario: Installed names
- **WHEN** the pack is installed from `Codagent-AI/agent-workflows/factory-workflows/archon`
- **THEN** Archon lists its launchable workflows as `Codagent-AI/codagent:implement-change` and `Codagent-AI/codagent:implement-maintenance`, and no others

#### Scenario: No version in the manifest
- **WHEN** `archon validate workflows` checks the manifest
- **THEN** it reports no unknown key

### Requirement: Users install the pack by version
A user SHALL be able to install the pack with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<version>`, with no clone of the repository and nothing else to install for the pack.

#### Scenario: A change run from an install
- **WHEN** a user with no clone installs the pack at a tag and launches `Codagent-AI/codagent:implement-change` with `change_name`
- **THEN** the change workflow runs from the installed files

#### Scenario: A maintenance run from an install
- **WHEN** a user with no clone installs the pack at a tag and launches `Codagent-AI/codagent:implement-maintenance` with `target`
- **THEN** the maintenance workflow runs from the installed files

#### Scenario: Script steps need nothing installed
- **WHEN** an installed pack runs a script step
- **THEN** the script runs with no dependency installed beside the pack, because the pack's scripts import only Node built-ins and the pack's own modules

### Requirement: Only the entrypoints are launched from an install
When the pack is installed, only its two entrypoints SHALL be launchable. Every other workflow of the pack SHALL run only inside an entrypoint's run.

#### Scenario: A block launched on its own
- **WHEN** a user launches a block of the installed pack, such as its triage workflow, by itself
- **THEN** Archon refuses the launch

### Requirement: An install stays on its version until updated
An install SHALL run the files of the commit it was installed at. `archon plugin update Codagent-AI/agent-workflows/factory-workflows/archon@<tag>` SHALL move it to that tag. A run SHALL keep the files it started with.

#### Scenario: A newer release exists
- **WHEN** the pack was installed at `v0.1.0` and a later tag is published
- **THEN** new runs still use the `v0.1.0` files

#### Scenario: Updated to a tag
- **WHEN** the user runs `archon plugin update Codagent-AI/agent-workflows/factory-workflows/archon@v0.2.0`
- **THEN** runs started afterwards use the `v0.2.0` files, and a run already started keeps its own

### Requirement: A clone runs the pack as it is on disk
A launch that passes a clone's `factory-workflows/archon` folder to `archon workflow try --source` SHALL run the entry workflows as `codagent-implement-change` and `codagent-implement-maintenance`, from the files on disk, uncommitted edits included and files git ignores left out.

#### Scenario: A run from a clone on a branch
- **WHEN** a launch passes a clone's `factory-workflows/archon` to `workflow try --source` and names `codagent-implement-change`
- **THEN** the run uses that clone's files, edits included, at the moment it starts

#### Scenario: Installed and clone copies side by side
- **WHEN** the pack is installed and a launch also passes a clone's pack folder to `workflow try --source`
- **THEN** the run uses the clone's copy under the clone's names, and the install is unchanged
