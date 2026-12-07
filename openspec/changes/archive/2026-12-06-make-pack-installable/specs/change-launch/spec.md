# Spec Delta

## ADDED Requirements

### Requirement: A checkout the person points to is used
When the person points the `implement-on-archon` skill in `human-workflows/archon/` at a checkout of agent-workflows, the skill SHALL launch the pack from that checkout's `factory-workflows/archon` folder, as it is on disk. When that checkout has no pack folder, the skill SHALL stop and say so, and SHALL NOT launch from any other source.

#### Scenario: A worktree with a pack fix
- **WHEN** the person points the skill at a worktree of agent-workflows that holds an uncommitted pack fix
- **THEN** the run uses that worktree's pack, the fix included

#### Scenario: A folder without the pack
- **WHEN** the person points the skill at a folder that has no `factory-workflows/archon` pack folder
- **THEN** the skill names the folder, says it holds no pack, and launches nothing

### Requirement: Development in agent-workflows itself uses its own pack
When the person points at no checkout and the project the skill works in holds the pack folder `factory-workflows/archon`, as agent-workflows and its forks do, the skill SHALL launch the pack from that project, as it is on disk, on its current branch, with uncommitted edits.

#### Scenario: A change to agent-workflows on a branch
- **WHEN** the person implements a change from a checkout of agent-workflows that is on a branch with edits to the pack
- **THEN** the run uses that branch's pack with the edits, even when the pack is also installed

### Requirement: End users get the installed pack
When neither rule above applies and the pack is installed from `Codagent-AI/agent-workflows/factory-workflows/archon`, with the owner in any case, the skill SHALL launch the installed entry workflow by the name Archon lists for it, with no `--workflow-source`. An install from any other location SHALL NOT be used.

#### Scenario: An end user's project
- **WHEN** an end user with the pack installed launches a committed change in their own project
- **THEN** the skill starts `Codagent-AI/codagent:implement-change` on the change's item, with the same inputs and checks as a launch from a checkout

#### Scenario: Owner installed in lowercase
- **WHEN** the pack was installed as `codagent-ai/agent-workflows/factory-workflows/archon`
- **THEN** the skill launches `codagent-ai/codagent:implement-change`, the name Archon lists

#### Scenario: Installed from a fork
- **WHEN** the only installed copy came from another owner's repository
- **THEN** the skill does not use it

### Requirement: A failed or broken install list stops the launch
When the skill reaches the installed-pack rule and Archon's list of installed plugins cannot be read, or lists the pack's install from `Codagent-AI/agent-workflows/factory-workflows/archon`, in any case, as unavailable or unreadable, the skill SHALL launch nothing and SHALL report the error or the broken entry. It SHALL NOT go on to a later rule.

#### Scenario: The list fails
- **WHEN** the command that lists installed plugins fails
- **THEN** the skill reports its error and starts no run

#### Scenario: A broken install
- **WHEN** the list shows the pack's install as unreadable, and an `agent-workflows` folder with the pack is beside the project
- **THEN** the skill names the broken install, gives Archon's note on fixing it, and starts no run

### Requirement: Development in other projects finds the source beside the project
When none of the rules above applies, the skill SHALL look for an `agent-workflows` folder beside the project's main checkout. When that folder holds the pack, the skill SHALL launch the pack from it, as it is on disk, with no question to the person.

#### Scenario: A project beside agent-workflows
- **WHEN** the project's main checkout is `~/codagent/and-scene`, the pack is not installed, and `~/codagent/agent-workflows` holds the pack
- **THEN** the run uses the pack in `~/codagent/agent-workflows`, on its current branch, with its edits

#### Scenario: Launched from a worktree of the project
- **WHEN** the skill works in a worktree of the project that lives somewhere else
- **THEN** it looks beside the project's main checkout, not beside the worktree

#### Scenario: Installed and beside the project
- **WHEN** the pack is installed and an `agent-workflows` folder with the pack is beside the project
- **THEN** the skill launches the installed pack

### Requirement: No pack found stops the launch
When no rule above finds a pack, the skill SHALL launch nothing. It SHALL give the command that installs the pack at the release that matches the codagent-archon plugin's own version, point to `codagent:setup`, and say that a checkout can be named or placed beside the project.

#### Scenario: An end user without the pack
- **WHEN** an end user launches a change in a project with no pack installed and no `agent-workflows` folder beside it
- **THEN** the skill shows `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<version>`, with the plugin's version, mentions `codagent:setup`, and starts no run

### Requirement: The launch report names the pack it used
The skill's launch report SHALL say which pack the run uses. For the installed pack it SHALL give the release tag, or the commit when the pack was installed without a tag. For a checkout it SHALL give the folder, the branch, the commit, and whether it has uncommitted edits.

#### Scenario: Launched from the installed pack
- **WHEN** a run starts from the pack installed at `v0.1.0`
- **THEN** the launch report says the installed pack at `v0.1.0`

#### Scenario: Launched from a checkout with edits
- **WHEN** a run starts from a checkout on a branch with uncommitted edits
- **THEN** the launch report gives the folder, the branch, the commit, and that it has edits
