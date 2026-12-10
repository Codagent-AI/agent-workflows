# Spec Delta

## ADDED Requirements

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
