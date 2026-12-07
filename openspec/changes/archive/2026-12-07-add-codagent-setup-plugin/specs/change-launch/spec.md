# Spec Delta

## ADDED Requirements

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
