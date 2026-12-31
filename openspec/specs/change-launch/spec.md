# change-launch Specification

## Purpose
TBD - created by archiving change align-pack-with-archon. Update Purpose after archive.

## Requirements

### Requirement: Every run starts on the change's item
The `implement-on-archon` skill in `human-workflows/archon/` SHALL start each run with the change name as its Archon item, and with `--no-queue`, so that Archon refuses the start instead of queuing it while the item is held.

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
The skill SHALL NOT look for a committed change before it launches a maintenance run. It SHALL start the run from the remote copy of the branch its pull request targets, or from the branch the person names.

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

### Requirement: A checkout the person points to is used
When the person points the `implement-on-archon` skill in `human-workflows/archon/` at a checkout of agent-workflows, the skill SHALL launch the pack from that checkout's `factory-workflows/archon` folder, as it is on disk apart from files git ignores. When that checkout has no pack folder, the skill SHALL stop and say so, and SHALL NOT launch from any other source.

#### Scenario: A worktree with a pack fix
- **WHEN** the person points the skill at a worktree of agent-workflows that holds an uncommitted pack fix
- **THEN** the run uses that worktree's pack, the fix included

#### Scenario: A folder without the pack
- **WHEN** the person points the skill at a folder that has no `factory-workflows/archon` pack folder
- **THEN** the skill names the folder, says it holds no pack, and launches nothing

### Requirement: Development in agent-workflows itself uses its own pack
When the person points at no checkout and the project the skill works in holds the pack folder `factory-workflows/archon`, as agent-workflows and its forks do, the skill SHALL launch the pack from that project, as it is on disk apart from files git ignores, on its current branch, with uncommitted edits.

#### Scenario: A change to agent-workflows on a branch
- **WHEN** the person implements a change from a checkout of agent-workflows that is on a branch with edits to the pack
- **THEN** the run uses that branch's pack with the edits, even when the pack is also installed

### Requirement: End users get the installed pack
When neither rule above applies and the pack is installed from `Codagent-AI/agent-workflows/factory-workflows/archon`, with the owner in any case, the skill SHALL launch the installed entry workflow by the name Archon lists for it, with `workflow run` and no source folder. An install from any other location SHALL NOT be used.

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

### Requirement: A run that will wait has a server
When a launch's settings make the run wait at a review page, the `implement-on-archon` skill SHALL make sure `archon serve` is running by using the `serve` skill before it launches. When `serve` cannot get a server running, the skill SHALL launch nothing and SHALL say why. When the run will not wait, the skill SHALL NOT use `serve`.

#### Scenario: Run will wait
- **WHEN** the person launches a run that will wait at a review page and no server is running
- **THEN** the skill uses `serve` to start one and then launches the run

#### Scenario: No server can be started
- **WHEN** the run will wait and `serve` cannot get a server running
- **THEN** the skill launches nothing and says why

#### Scenario: Run will not wait
- **WHEN** the person launches a run that will not wait at a review page
- **THEN** the skill does not use `serve` and starts no server

### Requirement: Unbound roles stop the launch
Before launching, the `implement-on-archon` skill SHALL check that the pack's four roles, `@implementor`, `@reviewer`, `@tester` and `@lead`, resolve through Archon's alias listing or the target repository's `.archon/config.yaml`. When a role does not resolve, it SHALL stop and name the role, with the command to bind it and a pointer to `codagent:setup`.

#### Scenario: Bound in the user's own preferences
- **WHEN** `@tester` is bound only in the user's own preferences and the other roles in the Archon home
- **THEN** the launch goes ahead

#### Scenario: Bound only in the target's config
- **WHEN** `@lead` is bound only in the target repository's `.archon/config.yaml`
- **THEN** the launch goes ahead

#### Scenario: A role is unbound
- **WHEN** `@reviewer` is bound nowhere
- **THEN** no run starts, and the skill names `@reviewer` with the command to bind it

### Requirement: A failed read of the bindings stops the launch
When Archon's alias listing fails, or cannot read the user's own preferences, and the target repository's `.archon/config.yaml` does not bind every role, the `implement-on-archon` skill SHALL stop and report the failure.

#### Scenario: The listing fails
- **WHEN** Archon's alias listing fails and the target's `.archon/config.yaml` binds no role
- **THEN** no run starts, and the skill reports the failure

#### Scenario: Preferences unreadable but the target binds every role
- **WHEN** Archon cannot read the user's own preferences and the target's `.archon/config.yaml` binds all four roles
- **THEN** the launch goes ahead

### Requirement: A given branch that exists is the only place checked
When the `implement-on-archon` skill in `human-workflows/archon/` is given an implementation branch for a change, and a local branch of that name exists, the skill SHALL look for the committed change only on that branch. It SHALL launch the run on that branch with no base, and SHALL stop and say so when the change is not committed there. When it is given a base too, it SHALL first ask whether to build on the existing branch or to use another name.

#### Scenario: Handoff after a define on main
- **WHEN** the skill is given the branch `add-dark-mode`, which exists, is not checked out, and holds the change, while the checkout is on `main`, which does not
- **THEN** the skill launches the run on `add-dark-mode` with no base

#### Scenario: The branch lacks the change
- **WHEN** the skill is given an existing branch that does not hold the change
- **THEN** the skill launches nothing and says the change is not committed on that branch

#### Scenario: A base given too
- **WHEN** the skill is given the existing branch `add-dark-mode` and the base `feature/x`
- **THEN** the skill asks whether to build on `add-dark-mode` or use another name, and launches nothing until the person answers

### Requirement: A given base is the only place checked
When the run will cut a new branch for a change and the skill is given a base, the skill SHALL look for the committed change only on that base, SHALL cut the new branch from it, and SHALL stop and say so when the change is not committed there. When the base is the default branch, the skill SHALL use whichever of the local branch and `origin`'s copy contains the other, and SHALL ask which to use when they have diverged.

#### Scenario: New branch off a feature branch
- **WHEN** the skill is given the new branch `add-dark-mode` and the base `feature/x`, which holds the change
- **THEN** the run's branch is cut from `feature/x`

#### Scenario: The base lacks the change
- **WHEN** the given base does not hold the change, even though the default branch does
- **THEN** the skill launches nothing and says the change is not committed on that base

#### Scenario: The local default branch is ahead
- **WHEN** the base is `main`, the local `main` has an unpushed commit with newer documents for the change, and `origin/main` has an older copy
- **THEN** the run's branch is cut from the local `main`

#### Scenario: The local default branch is behind
- **WHEN** the base is `main`, and `origin/main` has the change from a merge that the local `main` has not pulled
- **THEN** the run's branch is cut from `origin/main`

### Requirement: The pull request target is passed to the run
The skill SHALL pass the pull request target to Archon with `--base` whenever the person names or chooses one. When the run will cut a new branch from a base other than the default branch and the person named no target, the skill SHALL ask whether the pull request targets the base or the default branch, and SHALL launch nothing until the person answers. Before it launches with a target, the skill SHALL check that `origin` has the target branch, and SHALL launch nothing and say so when it does not. The launch report SHALL name the target when the skill passed one.

#### Scenario: New branch off an integration branch
- **WHEN** the skill is given the new branch `add-dark-mode` and the base `integration`, which holds the change, and no target
- **THEN** the skill asks whether the pull request targets `integration` or the default branch before it launches

#### Scenario: Target chosen
- **WHEN** the person answers that the pull request targets `integration`
- **THEN** the skill launches with `--from integration --base integration`, and the launch report names `integration` as the target

#### Scenario: New branch off the default branch
- **WHEN** the base is the default branch and the person named no target
- **THEN** the skill does not ask for a target and launches without `--base`

#### Scenario: Target not on origin
- **WHEN** the person chooses the local branch `feature/x` as the target and `origin` has no `feature/x`
- **THEN** the skill launches nothing and says the target is not on `origin`

### Requirement: A reused branch gets a pull request target
When the run reuses an existing branch, the skill SHALL look up the branch's open pull request. With one, the skill SHALL pass that pull request's base with `--base`, SHALL report that the pull request keeps its base, and SHALL ask before launching when the person named a different target. With none and no target named, the skill SHALL ask which branch the pull request targets and launch nothing until the person answers, except that a relaunch after a triage stop SHALL take the base the stopped run recorded, when it recorded one, and ask nothing.

#### Scenario: Implement on this branch
- **WHEN** a define hands off on `feature/x` with implement on this branch, `feature/x` has no open pull request, and no target was named
- **THEN** the skill asks which branch the pull request targets before it launches

#### Scenario: Branch with an open pull request
- **WHEN** the reused branch has an open pull request against `main` and no target was named
- **THEN** the skill launches with `--base main`, and the launch report says the pull request keeps `main`

#### Scenario: Open pull request against another branch
- **WHEN** the reused branch has an open pull request against `integration`, the default branch is `main`, and no target was named
- **THEN** the skill launches with `--base integration`, and the run's base branch is `integration`

#### Scenario: Relaunch after a triage stop
- **WHEN** the person launches an issue again after a triage stop, names no target, the branch has no open pull request, and the stopped run recorded the base `integration`
- **THEN** the skill launches with `--base integration` and asks nothing

### Requirement: A missing base is asked for
When the run will cut a new branch for a change and no base is given, the skill SHALL ask the person which branch to start from, and SHALL look for the committed change only on the branch they name. It SHALL NOT search other branches for the change.

#### Scenario: No base given
- **WHEN** the person asks the skill to implement a change and gives no branch and no base
- **THEN** the skill asks which branch to start from before it launches, and checks only that branch

### Requirement: An existing branch named after the change is not used without asking
When no implementation branch is given and a branch named after the change already exists, the skill SHALL ask whether to build on that branch or to use another name, before it asks for a base. Building on it SHALL follow the rule for a given branch that exists. When only `origin` has a branch of that name, the skill SHALL ask for another name.

#### Scenario: A branch left by an earlier run
- **WHEN** an earlier run left the branch `add-dark-mode` and the person asks the skill to implement `add-dark-mode` again, giving no branch
- **THEN** the skill asks whether to build on `add-dark-mode` or use another name, and launches nothing until the person answers

### Requirement: Other runs do not hold up a launch
The `implement-on-archon` skill SHALL launch without checking for, or asking about, runs that hold other items.

#### Scenario: Another run at work
- **WHEN** a run on another change is working or waiting on the same machine
- **THEN** the skill launches without a question about it
