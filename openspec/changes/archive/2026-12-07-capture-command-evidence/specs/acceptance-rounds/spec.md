## MODIFIED Requirements

### Requirement: The tester records command evidence
In each round, the tester SHALL record as command evidence, next to its screenshots, the commands it ran whose output shows a behavior it checked. The tester SHALL run each such command through the pack's recorder, which the workflow gives it, for the round's evidence folder, in its pass and in its handoff. The recorder SHALL run the command, save its full output in the round's evidence folder, and save beside it a record of the command, its exit status, the revision of the branch under test and a checksum of the output. The revision SHALL be the branch's wherever the command ran. The recorder MUST NOT overwrite an earlier output or record. Each entry SHALL give a title, what it shows, a verbatim excerpt of the output of at most 20 lines chosen to show the behavior, and the recorded output file. The command and the revision SHALL come from the record. Command evidence is optional: a round may record only screenshots, or neither.

#### Scenario: Command recorded
- **WHEN** the tester runs the verifier on a broken sample through the recorder in round 2 to check that it fails
- **THEN** round 2's evidence folder holds the full output and a record of the command, its non-zero exit status, the revision and the output's checksum
- **AND** round 2's command evidence has an entry with its title, what it shows, an excerpt of the output and that output file

#### Scenario: Command run in a scratch repository
- **WHEN** the tester records a command it runs inside a scratch repository under the artifacts folder
- **THEN** the record's revision is the head of the branch under test, not the scratch repository's

#### Scenario: Name already used
- **WHEN** the tester runs a command through the recorder under a name the round already has an output for
- **THEN** the recorder refuses and leaves the earlier output and record as they were

#### Scenario: No command evidence
- **WHEN** a round records screenshots and no command evidence
- **THEN** the run reports no evidence problem for it

### Requirement: Bad command evidence is left off the page
An entry whose full output is missing, whose output has no record, whose output does not match its record's checksum, whose excerpt is not in that output, or whose excerpt is longer than 20 lines SHALL be left off the page and listed in the page's factory item for bad acceptance evidence, not as a failed step.

#### Scenario: Excerpt not in the output
- **WHEN** an entry's excerpt does not appear in its saved output
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Full output missing
- **WHEN** an entry's saved output is missing
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Excerpt too long
- **WHEN** an entry's excerpt is 25 lines
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Output typed by the tester
- **WHEN** an entry's output file was written without the recorder, so it has no record
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it as not recorded

#### Scenario: Output changed after it was recorded
- **WHEN** an entry's output file was edited after the recorder saved it
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it as changed after it was recorded

#### Scenario: Recorded entry shown
- **WHEN** an entry's output was recorded and is unchanged, and its excerpt is in it
- **THEN** the page shows the entry with the command from its record

### Requirement: The handoff corrects evidence the page would leave out
After the tester's pass in each acceptance round and each retest, the workflow SHALL read that round's screenshot, command and journey records as the review page does, and give the handoff each problem it finds with its file, or none. Before writing the handoff, the tester SHALL correct each listed record. It MUST correct a command's excerpt to match its saved output. For an output that has no record or no longer matches it, the tester SHALL run the command again through the recorder under a new name and point the entry at the new output, or remove the entry. It MUST NOT write or change a saved output or a record.

#### Scenario: Reworded excerpt
- **WHEN** a round's command entry quotes wording its saved output doesn't contain
- **THEN** the round's handoff receives that output's file and the problem
- **AND** the tester replaces the excerpt with a run of whole lines from the saved output

#### Scenario: Output not recorded
- **WHEN** a round's command entry points at an output the tester wrote without the recorder
- **THEN** the round's handoff receives that output's file and the problem
- **AND** the tester runs the command again through the recorder and points the entry at the new output, or removes the entry

#### Scenario: Another round's problem
- **WHEN** round 1 has a bad record and round 2 has none
- **THEN** round 2's handoff receives no problems

#### Scenario: Retest
- **WHEN** a feedback round retests journeys and the retest records a command entry with a bad excerpt
- **THEN** the retest's handoff receives that output's file and the problem
