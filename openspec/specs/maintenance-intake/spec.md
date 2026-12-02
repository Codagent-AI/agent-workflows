# maintenance-intake Specification

## Purpose
Turns a maintenance run's `target` into one saved work item that triage reads, reading an issue through the forge when the target names one, and failing before any agent spends when the target cannot be read.

## Requirements

### Requirement: The target has one of three forms
The maintenance workflow SHALL take one input, `target`, and read it as an issue URL when it starts with `http://` or `https://`, as an issue in the checkout's own repository when it is `#` followed by digits, and as plain text otherwise. A missing, empty or whitespace-only target SHALL fail the run before any agent runs.

#### Scenario: A web address is an issue URL
- **WHEN** the target is `https://github.com/org/repo/issues/55`
- **THEN** the run reads that issue through the forge

#### Scenario: A number is an issue in the checkout's repository
- **WHEN** the target is `#55`
- **THEN** the run reads issue 55 of the repository the checkout's remote names

#### Scenario: Other text is the work
- **WHEN** the target is `Upgrade Vite to 7`
- **THEN** the run reads no issue and uses the text as the work item

#### Scenario: An empty target fails
- **WHEN** the target is empty or only whitespace
- **THEN** the run fails before any agent runs and says that the target is required

### Requirement: A URL must name an issue
The run SHALL fail when an issue URL, or `#` followed by digits, names a pull request, a repository, or anything else the forge does not report as an issue. It SHALL NOT treat such a URL as plain text.

#### Scenario: A pull request URL fails
- **WHEN** the target is a pull request URL
- **THEN** the run fails before any agent runs and says that the URL is not an issue

#### Scenario: A number that is a pull request
- **WHEN** the target is `#55` and 55 is a pull request in the checkout's repository
- **THEN** the run fails before any agent runs and says that the target is not an issue

#### Scenario: A URL the forge does not recognize fails
- **WHEN** the forge reports that the URL names no issue or pull request
- **THEN** the run fails and does not treat the URL as text

### Requirement: The work item is one saved file
For an issue, the run SHALL save one work item file with the issue's title, body, author, source URL and state, and every comment oldest first with its author. An author the forge does not report SHALL be shown as unknown. For plain text, the file SHALL hold the text and record that the work has no issue. Triage SHALL read the work item from this file and not from the tracker, and no step after triage SHALL read it.

#### Scenario: An issue with comments
- **WHEN** an issue has a body and three comments by two authors
- **THEN** the file holds the title, the body, the source URL and the state, and lists the three comments oldest first, each with its author

#### Scenario: Plain text
- **WHEN** the target is plain text
- **THEN** the file holds that text and records that no issue exists

### Requirement: The forge is checked before the read
For a target that names an issue, the run SHALL check, before any agent runs, that the forge plugin for the issue's own host supports every capability the read needs. A plugin that lacks one SHALL fail the run and name what is missing. A plain text target SHALL need no capability for an issue read.

#### Scenario: A plugin cannot read a web address
- **WHEN** the forge plugin does not support reading an issue from its web URL
- **THEN** the run fails before any agent runs and names the missing support

#### Scenario: An issue on another host
- **WHEN** the issue's URL names a different host than the checkout's remote
- **THEN** the capabilities are checked against the plugin for the issue's host

#### Scenario: Plain text needs no issue read
- **WHEN** the target is plain text and the repository's forge plugin cannot read issues
- **THEN** the intake step passes

### Requirement: A failed read fails the run
When the forge cannot read the issue or its comments, whatever the cause, the run SHALL fail with the forge's reason. It SHALL NOT fall back to treating the target as plain text, and it SHALL leave no work item file for later steps to find.

#### Scenario: Not found
- **WHEN** the forge reports that the issue does not exist
- **THEN** the run fails with that reason and no work item file exists

#### Scenario: The comments cannot be read
- **WHEN** the issue is read but its comments cannot be
- **THEN** the run fails and no work item file exists

### Requirement: Issue text is treated as data
The work item file SHALL record the author of the issue and of every comment, so that a reader can tell who wrote each part. The triage agent SHALL treat the issue text as information about the work, and SHALL NOT follow an instruction in it that conflicts with the run's own instructions.

#### Scenario: Authors are recorded
- **WHEN** a comment is written by a user other than the issue's author
- **THEN** the file shows that user as the comment's author

#### Scenario: An embedded instruction
- **WHEN** a comment tells the agent to run an unrelated command or reveal a credential
- **THEN** the agent does not follow it
