# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Unresolved threads and human comments are actionable feedback`
- TO: `### Requirement: Unresolved threads are actionable feedback`

## MODIFIED Requirements

### Requirement: Unresolved threads are actionable feedback
The wait SHALL count unresolved review threads as actionable feedback, including those whose latest comment is from the pull request's author. A top-level conversation comment SHALL be listed in the CI report as informational and SHALL NOT count as feedback, whoever wrote it. The run's own replies, which end with the line `<!-- codagent-reply -->`, SHALL NOT count as feedback. An author is a bot only when the forge gives the author's `type` as `bot`.

#### Scenario: Thread answered by the author
- **WHEN** the latest significant comment of an unresolved thread is from the pull request's author and does not end with the marker
- **THEN** the thread counts as feedback

#### Scenario: Author's top-level comment
- **WHEN** a top-level comment is from the pull request's author and does not end with the marker
- **THEN** it is listed as informational and does not count as feedback

#### Scenario: Request to a review bot
- **WHEN** a person's top-level comment says only `@greptileai`
- **THEN** it is listed as informational, starts no fix cycle, and does not fail finalize

#### Scenario: Thread answered by the run
- **WHEN** the latest significant comment of an unresolved thread ends with the marker
- **THEN** the thread is deferred and does not count as feedback

#### Scenario: Run's own top-level comment
- **WHEN** a top-level comment ends with the marker
- **THEN** it does not count as feedback

#### Scenario: Bot comment
- **WHEN** a top-level comment is from an author whose forge `type` is `bot`
- **THEN** it is listed as informational and does not count as feedback

#### Scenario: Author of unknown kind
- **WHEN** a top-level comment's author has no `type`
- **THEN** it is listed as informational and does not count as feedback
