# Spec Delta

## ADDED Requirements

### Requirement: The tester reads in full what its checks depend on
The tester SHALL read in full the change's approved artifacts and every document or diff a check made by reading covers. Text SHALL count as read only when it reached the tester. When a reply is cut short, the tester SHALL read the missing part before it relies on the text or reports the check as made. Search hits, selected lines and a saved copy SHALL NOT count as reading. Other output MAY be capped or cut.

#### Scenario: Reply is cut short
- **WHEN** the plan asks the tester to compare what fifteen files say, and the reply with their text is cut after the first part
- **THEN** the tester reads the rest of the files before it reports the check as made

#### Scenario: Diff is cut short
- **WHEN** the check compares a prompt with its version on the base branch, and the middle of the diff is cut
- **THEN** the tester reads the missing part of the diff before it says that no rule was lost

#### Scenario: Approved spec is cut
- **WHEN** the tester prints the change's specs together with the diff, and the cut falls inside a spec
- **THEN** the tester reads the missing part of the spec before it decides what to check

#### Scenario: Saved copy holds the full text
- **WHEN** a command's saved output holds the full text of a document, and only part of it reached the tester
- **THEN** the document does not count as read

#### Scenario: Only search hits were seen
- **WHEN** the check is that no rule was lost from a document, and the tester has only searched it for a few phrases
- **THEN** the tester does not report the check as made

#### Scenario: Long log
- **WHEN** a build prints a long log, and the tester only needs its last lines
- **THEN** the tester may cap the output

### Requirement: The log shows what a check made by reading covered
For a check made by reading, the exploration log SHALL say what the tester read and compared, and SHALL cite the file and line behind each finding.

#### Scenario: Prompts compared
- **WHEN** the tester compared what five prompts say about one rule and found that two disagree
- **THEN** the log names the five prompts, and cites the file and line of the two passages that disagree

#### Scenario: Nothing found
- **WHEN** the tester read both versions of a document in full and found no lost rule
- **THEN** the log names both versions, says that it read and compared them in full, and says that no lost rule was found

### Requirement: Reading is not recorded as command evidence
The tester SHALL NOT record the reading of documents or diffs as command evidence. A command whose output shows a behavior it checked SHALL still be recorded.

#### Scenario: Documents printed to be read
- **WHEN** the tester prints several prompts to compare them
- **THEN** it does not run that command through the recorder, and the round's command evidence has no entry for it

#### Scenario: Search shows a behavior
- **WHEN** a check runs the product's own search command, and its output shows the behavior being checked
- **THEN** the tester records that command as command evidence
