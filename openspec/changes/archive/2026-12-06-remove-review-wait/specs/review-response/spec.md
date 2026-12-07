# Spec Delta

## ADDED Requirements

### Requirement: The run waits after publishing the review page
When the run publishes a review page, it SHALL pause after publishing the review package, at a wait that the review page, the Archon CLI or the Archon UI can answer. The wait MUST have no time limit, and the run keeps its worktree while it waits.

#### Scenario: Page published
- **WHEN** the run publishes its package with a review page
- **THEN** the run pauses until the reviewer sends feedback or merges

#### Scenario: No page
- **WHEN** a launch sets `review_page: false` or `stop_after: acceptance`
- **THEN** the run publishes no page and ends without waiting

## REMOVED Requirements

### Requirement: The run waits for the reviewer
**Reason**: The requirement and its scenarios named the removed review wait. Its content moves to "The run waits after publishing the review page", with the wait taken out.
**Migration**: Read "The run waits after publishing the review page".
