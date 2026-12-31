# Spec Delta

## MODIFIED Requirements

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
