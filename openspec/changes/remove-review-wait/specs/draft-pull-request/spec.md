# Spec Delta

## ADDED Requirements

### Requirement: Forge access is checked before agents run
The first node after input validation SHALL check that a forge plugin serves the host of the branch's remote with every operation the pack uses, and that its credential resolves. The operations include `pr.threads`, `workitem.comments`, `pr.thread.reply` and `pr.thread.resolve`, and also `pr.merge` and `workitem.create` when the run publishes a review page. The node SHALL also read the account the credential acts as, and SHALL refuse a plugin that reports that account without a `type` field.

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
- **WHEN** the run publishes a review page and the forge plugin does not offer `pr.merge`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: Forge cannot file issues
- **WHEN** the run publishes a review page and the forge plugin does not offer `workitem.create`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: No review page
- **WHEN** a launch sets `review_page: false` or `stop_after: acceptance`, and the forge plugin does not offer `pr.merge` or `workitem.create`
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

## REMOVED Requirements

### Requirement: Forge access is checked before any agent spends
**Reason**: The requirement and its scenarios named the removed review wait. Its content moves to "Forge access is checked before agents run", with the wait taken out.
**Migration**: Read "Forge access is checked before agents run".
