# Spec Delta

## ADDED Requirements

### Requirement: A bad response entry is mended or set aside
An entry whose item is the text of the answer's note, or its start, and whose status is valid SHALL become the note's entry when no other entry answers the note. Any other entry with an unknown item or status SHALL be set aside: it settles nothing, is kept in a copy of the implementor's file, and is named in the check's problems. A log code that does not exist SHALL be dropped from its entry and named. Valid entries SHALL count as before.

#### Scenario: Note text used as the item
- **WHEN** the answer had a note, and the implementor's entry for it gives the note's text as its item
- **THEN** the entry counts as the note's entry, and the check passes

#### Scenario: Entries that name page item IDs
- **WHEN** the implementor's entries name page item IDs such as `orange-1` instead of the items' sources
- **THEN** those entries settle nothing and are kept in a copy of the file, the check names each one, and the answered items show again on the next page

#### Scenario: Page item ID while the note is unanswered
- **WHEN** the answer had a note that no entry answers, and an entry names the page item `orange-1`
- **THEN** that entry is set aside and named, and the note stays unanswered

#### Scenario: One bad entry among good ones
- **WHEN** two entries are valid and a third names an unknown status
- **THEN** the two valid entries count, and the third is set aside and named

#### Scenario: Log code that does not exist
- **WHEN** an entry names the dispute `DISPUTE-99`, which no log has
- **THEN** the entry counts without that code, and the check names the code
