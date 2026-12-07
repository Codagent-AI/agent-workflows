# Spec Delta

## ADDED Requirements

### Requirement: The review page address comes from a running server
Before the `implement-on-archon` skill gives a review page's address, or watches a run again in a later session, it SHALL use the `serve` skill to make sure a server is running, and SHALL give the page's address from the server `serve` reports.

#### Scenario: Page published
- **WHEN** a run publishes its page and no server is running
- **THEN** the skill uses `serve` to start one and gives the page's address from that server

#### Scenario: Watch picked up in a new session
- **WHEN** the person asks the skill in a new session to watch a run that waits at its page and no server is running
- **THEN** the skill uses `serve` first, then gives the page's address and watches the run

### Requirement: Stopping a server is left to the person
The `implement-on-archon` skill SHALL NOT stop an `archon serve` server. It MAY use `serve` to reuse or start one.

#### Scenario: Another session's server
- **WHEN** a server started by another session is running
- **THEN** the skill reuses it and does not stop it

## MODIFIED Requirements

### Requirement: An answer that nothing continues is reported
When the pause has been answered and the run has not started again within 10 minutes, the skill SHALL use the `serve` skill to get a server running and SHALL keep watching, giving the run a further 10 minutes to continue. When `serve` cannot get a server running, or the run has still not continued after that time, the skill SHALL tell the person once that something has to continue the run, naming `archon serve` and `archon workflow wake`, and SHALL keep watching.

#### Scenario: No server running
- **WHEN** the person answers from Archon's CLI and nothing continues the run for 10 minutes
- **THEN** the skill uses `serve` to start a server and keeps watching

#### Scenario: A server cannot be started
- **WHEN** nothing continues the run for 10 minutes and `serve` cannot get a server running
- **THEN** the skill says the run needs `archon serve` or `archon workflow wake` to continue

#### Scenario: A server runs and the run still does not continue
- **WHEN** a server is running and the run has not continued 10 minutes after the skill used `serve`
- **THEN** the skill says so once, names `archon workflow wake`, and keeps watching without repeating it
