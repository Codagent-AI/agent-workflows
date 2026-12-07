# archon-serve Specification

## Purpose
Defines the `serve` skill in the `codagent-archon` plugin, which makes sure Archon's server is running so the review page works and answered runs continue.

## Requirements

### Requirement: The skill reports a running server
The `serve` skill SHALL report whether `archon serve` is running and, when it is, the address it actually answers on.

#### Scenario: Server running
- **WHEN** the skill runs and a server answers
- **THEN** it reports the server is running and gives its address

### Requirement: A healthy server is reused
The skill SHALL reuse a healthy server that serves the user's Archon home, whoever started it, and SHALL NOT start another beside it. A server that answers for another Archon home, or an answer that does not come from Archon, SHALL NOT count as a running server.

#### Scenario: Started elsewhere
- **WHEN** a server started by another session is running
- **THEN** the skill reports it and starts none

#### Scenario: Another home's server
- **WHEN** a server answers on the port but serves a different Archon home
- **THEN** the skill does not reuse it, and says what it found

### Requirement: A missing server is started detached
When no server answers, the skill SHALL start `archon serve` detached, wait until it answers, and give the address. The server SHALL stay up after the session that started it ends. The skill SHALL pass no host setting of its own.

#### Scenario: No server
- **WHEN** the skill runs and nothing answers
- **THEN** it starts one, waits until it answers, and gives the address

#### Scenario: Session ends
- **WHEN** the session that started the server ends
- **THEN** the server keeps running

### Requirement: A failed start is reported once
When the server does not answer in time, the skill SHALL report the failure and what to try, and SHALL NOT retry.

#### Scenario: Start fails
- **WHEN** the started server never answers
- **THEN** the skill reports the failure once and stops

### Requirement: Stop runs only on request
The skill SHALL stop the running server only when the user asks. It SHALL name any active or paused runs first, and SHALL stop only after the user confirms. It SHALL stop only the Archon server process of the user's Archon home.

#### Scenario: Runs are waiting
- **WHEN** the user asks to stop the server and a run is paused
- **THEN** the skill names the run and stops the server only after the user confirms

#### Scenario: Nothing running
- **WHEN** the user asks to stop and no server is running
- **THEN** the skill says so and does nothing
