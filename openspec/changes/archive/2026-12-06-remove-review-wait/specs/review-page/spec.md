# Spec Delta

## ADDED Requirements

### Requirement: When the page cannot send an answer
When the page cannot send an answer, it SHALL say why, send nothing and keep the reviewer's answers on the page. When it cannot reach the run's wait at all, it SHALL offer the answers as text to copy, with the Archon command that sends them.

#### Scenario: Run not waiting for this page
- **WHEN** the reviewer sends from a page whose round the run is no longer waiting on
- **THEN** the page says the run is not waiting for this page and sends nothing
- **AND** the reviewer's answers stay on the page

#### Scenario: Archon cannot be reached
- **WHEN** the page cannot reach the run's wait, for example because it was opened as a file
- **THEN** the page says it cannot send from here
- **AND** offers the answers as text to copy, with the Archon command that sends them to the run's wait
- **AND** the command names the wait when the page has read it, and otherwise looks it up first

## REMOVED Requirements

### Requirement: When the page cannot send
**Reason**: The requirement and its scenarios named the removed review wait. Its content moves to "When the page cannot send an answer", with the wait taken out.
**Migration**: Read "When the page cannot send an answer".
