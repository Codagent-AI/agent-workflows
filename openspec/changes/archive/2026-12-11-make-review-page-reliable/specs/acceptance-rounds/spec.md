## ADDED Requirements

### Requirement: Each evidence entry states its outcome
For each screenshot and command evidence entry, the tester SHALL record an outcome: one or two plain sentences on what it did as a user and what came of it. When the behavior made something with its own web address, such as a ticket, a page, a pull request or a deployed resource, the tester SHALL record a labeled link to it. When the tester removed that thing afterwards, the outcome SHALL say so.

#### Scenario: Command that creates a ticket
- **WHEN** the tester files a ticket through the change's command as a user would, and the ticket is created
- **THEN** the entry's outcome says it filed a ticket and the ticket was created, and the entry links to the ticket with a label

#### Scenario: Thing removed afterwards
- **WHEN** the tester deploys a preview to check it and deletes the preview after the check
- **THEN** the entry links to the preview and its outcome says the preview was deleted after the check

#### Scenario: Screenshot outcome
- **WHEN** the tester takes a screenshot of the settings page after saving a new theme
- **THEN** the screenshot's outcome says what the tester did and that the page showed the new theme

### Requirement: A bad outcome or link is dropped on its own
An outcome that is empty or over 400 characters, and a link without a label, with an address that is not `http` or `https`, or with an address on the machine that ran the run, such as `localhost`, SHALL be dropped on its own. The entry SHALL stay on the page. Each dropped outcome or link SHALL be an evidence problem that the round's handoff receives to correct, and that the factory item for bad evidence lists when it is still there.

#### Scenario: Local address
- **WHEN** an entry's link points to `http://localhost:3000/tickets/7`
- **THEN** the page shows the entry without that link
- **AND** the round's handoff receives the problem

#### Scenario: One bad link of two
- **WHEN** an entry has one link to a pull request and one without a label
- **THEN** the page shows the entry with the pull request's link only

#### Scenario: Outcome too long
- **WHEN** an entry's outcome is 900 characters long
- **THEN** the page shows the entry with its title and command, without the outcome

## MODIFIED Requirements

### Requirement: The tester records command evidence
In each round, the tester SHALL record as command evidence, next to its screenshots, the commands it ran whose output shows a behavior it checked. The tester SHALL run each such command through the pack's recorder, which the workflow gives it, for the round's evidence folder, in its pass and in its handoff. The recorder SHALL run the command, save its full output in the round's evidence folder, and save beside it a record of the command, its exit status, the revision of the branch under test and a checksum of the output. The revision SHALL be the branch's wherever the command ran. The recorder MUST NOT overwrite an earlier output or record. Each entry SHALL give a title, its outcome, a verbatim excerpt of the output of at most 20 lines chosen to show the behavior, and the recorded output file, and MAY give labeled links. The command and the revision SHALL come from the record. Command evidence is optional: a round may record only screenshots, or neither.

#### Scenario: Command recorded
- **WHEN** the tester runs the verifier on a broken sample through the recorder in round 2 to check that it fails
- **THEN** round 2's evidence folder holds the full output and a record of the command, its non-zero exit status, the revision and the output's checksum
- **AND** round 2's command evidence has an entry with its title, its outcome, an excerpt of the output and that output file

#### Scenario: Command run in a scratch repository
- **WHEN** the tester records a command it runs inside a scratch repository under the artifacts folder
- **THEN** the record's revision is the head of the branch under test, not the scratch repository's

#### Scenario: Name already used
- **WHEN** the tester runs a command through the recorder under a name the round already has an output for
- **THEN** the recorder refuses and leaves the earlier output and record as they were

#### Scenario: No command evidence
- **WHEN** a round records screenshots and no command evidence
- **THEN** the run reports no evidence problem for it
