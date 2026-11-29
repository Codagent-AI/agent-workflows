## MODIFIED Requirements

### Requirement: Forge access is checked before any agent spends
The first node after input validation SHALL check that a forge plugin serves the host of the branch's remote with every operation the pack uses, and that its credential resolves. The operations include `pr.threads`, `workitem.comments`, `pr.thread.reply` and `pr.thread.resolve`, and also `pr.merge` and `workitem.create` when the wait is on. The node SHALL also read the account the credential acts as, and SHALL refuse a plugin that reports that account without a `type` field.

#### Scenario: Plugin and credential are ready
- **WHEN** `archon forge check` reports a plugin and a credential for the remote's host, and the acting account carries a `type`
- **THEN** the node passes and prints the plugin, its version, the host and the credential source

#### Scenario: Remote has no usable host
- **WHEN** the branch's remote has no URL, or no host can be read from it
- **THEN** the run fails before any agent node runs

#### Scenario: CLI argv is missing
- **WHEN** `ARCHON_CLI_COMMAND` is not a JSON array of strings
- **THEN** the node fails naming the variable

#### Scenario: Forge cannot merge
- **WHEN** the wait is on and the forge plugin does not offer `pr.merge`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: Forge cannot file issues
- **WHEN** the wait is on and the forge plugin does not offer `workitem.create`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: Wait is off
- **WHEN** the wait is off and the forge plugin does not offer `pr.merge` or `workitem.create`
- **THEN** the check does not ask for them

#### Scenario: Forge cannot read or answer threads
- **WHEN** the forge plugin does not offer `pr.threads`, `workitem.comments`, `pr.thread.reply` or `pr.thread.resolve`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: Plugin too old to report the account type
- **WHEN** the acting account comes back without a `type` field
- **THEN** the run fails before any agent node runs, saying the forge plugin is too old to tell bots from people and to update it with `archon plugin update`

#### Scenario: Account kind unknown
- **WHEN** the acting account comes back with `type` set to null
- **THEN** the check passes

#### Scenario: Acting account cannot be read
- **WHEN** the forge refuses to read the acting account as `authorization`, as it does for a GitHub App token
- **THEN** the check passes without it

### Requirement: Forge calls go through the Archon forge CLI
Every pull request read and write, review threads and comments included, SHALL run as `archon forge <op> --data-file <file>`, with authored content only in the data file.

#### Scenario: Failed read
- **WHEN** the envelope has `ok: false`
- **THEN** the check fails with the operation and the error kind and message

#### Scenario: Write is refused or unverified
- **WHEN** a write's `mutation.outcome` is `refused`, `verification_failed` or `outcome_unknown`
- **THEN** the check fails with that outcome, and names anything the forge may have left behind

#### Scenario: Audit not persisted
- **WHEN** the CLI exits with status 2
- **THEN** the check fails saying the run audit was not persisted and to check the forge before retrying

#### Scenario: No envelope
- **WHEN** the CLI prints no JSON envelope
- **THEN** the check fails with the exit status and stderr

### Requirement: The CI report gives the tester evidence to judge
The wait SHALL write `ci/round-<n>.md` with the status, the pull request, the head, the failed checks' log tails, conflicting files, blocking reviews, comments and check lists. Each unresolved review thread in the report SHALL carry the thread's id.

#### Scenario: Failed check
- **WHEN** a check failed
- **THEN** the report holds the last 100 lines of its log, for at most the first ten failed checks

#### Scenario: Head moved
- **WHEN** local `HEAD` or the pull request head differs from the head the checks were read for
- **THEN** `head_moved` is true and the report says so

#### Scenario: Unresolved thread
- **WHEN** the report lists an unresolved review thread
- **THEN** it gives the thread's id with its file, line, author and comments

#### Scenario: Outdated thread
- **WHEN** an unresolved review thread is outdated
- **THEN** the report lists it with its file, marked outdated, and with no line

### Requirement: Unresolved threads and human comments are actionable feedback
The wait SHALL count unresolved threads and human conversation comments as actionable feedback, including those from the pull request's author. The run's own replies, which end with the line `<!-- codagent-reply -->`, SHALL NOT count as feedback. An author is a bot only when the forge gives the author's `type` as `bot`.

#### Scenario: Thread answered by the author
- **WHEN** the latest significant comment of an unresolved thread is from the pull request's author and does not end with the marker
- **THEN** the thread counts as feedback

#### Scenario: Author's top-level comment
- **WHEN** a top-level comment is from the pull request's author and does not end with the marker
- **THEN** it counts as feedback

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
- **THEN** it is judged as a person's comment and counts as feedback

## REMOVED Requirements

### Requirement: Comments are read with one GraphQL query
**Reason**: Comments are read through the forge, which reads every page, so the pack no longer runs its own `gh` GraphQL query or limits it to one page.
**Migration**: See "Comments are read through the forge".

## ADDED Requirements

### Requirement: Comments are read through the forge
The wait SHALL read review threads with `pr.threads` and conversation comments with `workitem.comments`, every page of each.

#### Scenario: More than one page
- **WHEN** the pull request has over 100 review threads or conversation comments
- **THEN** the wait reads all of them and judges them like any others
