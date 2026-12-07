# Spec Delta

## MODIFIED Requirements

### Requirement: Every other value is a pack setting
Every value other than `change_name` SHALL come from a pack setting with a default for an OpenSpec repository. A project's settings SHALL be read from `.archon/packs/Codagent-AI.codagent.yaml`, under `settings:`, for a run of the installed pack and for a run from a checkout alike.

#### Scenario: Project overrides a setting
- **WHEN** `.archon/packs/Codagent-AI.codagent.yaml` under `settings:` sets `acceptance_rounds: 5`
- **THEN** the run uses it, whether it runs the installed pack or a checkout's

#### Scenario: Only the old settings file
- **WHEN** the project has `.archon/packs/codagent.yaml` and no `.archon/packs/Codagent-AI.codagent.yaml`
- **THEN** the run does not read it, uses the defaults, and warns, naming both files

#### Scenario: Owner installed in lowercase
- **WHEN** the pack was installed as `codagent-ai/agent-workflows/factory-workflows/archon`
- **THEN** runs from either source on that machine read `.archon/packs/codagent-ai.codagent.yaml`, and on a case-sensitive file system a run that finds only `Codagent-AI.codagent.yaml` warns, naming both files

#### Scenario: One run overrides a setting
- **WHEN** a launch passes `--input <setting>=<value>`
- **THEN** the value reaches the workflows the run includes, because the including workflow passes each setting on

#### Scenario: Invalid review strategy
- **WHEN** `review_strategy` is neither `builtin` nor `none`
- **THEN** the run is refused before any node runs

#### Scenario: Invalid stop point
- **WHEN** `stop_after` is neither `finish` nor `acceptance`
- **THEN** the run is refused before any node runs

## ADDED Requirements

### Requirement: The installed entry workflows take the same inputs
The installed `implement-change` and `implement-maintenance` entry workflows SHALL take the same inputs, with the same rules, as `codagent-implement-change` and `codagent-implement-maintenance` from a checkout: a launch needs only `change_name` or `target`, and every input is validated before any other node.

#### Scenario: An installed change launch
- **WHEN** an end user launches `Codagent-AI/codagent:implement-change` with only `change_name`
- **THEN** the run starts, with every other value from the pack settings

#### Scenario: An installed maintenance launch with a rejected target
- **WHEN** an end user launches `Codagent-AI/codagent:implement-maintenance` with a `target` the intake rules reject
- **THEN** the run is refused before any other node, reporting every problem at once
