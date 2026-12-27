# Spec Delta

## ADDED Requirements

### Requirement: Each round's page data is kept as a file
When the pack writes a round's page, it SHALL also save that page's data as a file in the run's artifacts folder. The file SHALL also hold the decisions the ranking left off the page, with the reasons, the code that an answer to each item must use, and the steps that keep Merge off the page. Answering the round MUST NOT change the file.

#### Scenario: Page published
- **WHEN** a run publishes round 1's page
- **THEN** the data file holds the same items, questions, options, round, head and merge state as the page

#### Scenario: Decision left off the page
- **WHEN** the ranking left a logged decision off the page
- **THEN** the data file names that decision and the reason

#### Scenario: Merge not offered
- **WHEN** the finalize step failed and the page does not offer Merge
- **THEN** the data file names finalize as the step that blocks it

#### Scenario: Answer codes
- **WHEN** an answer uses the codes in the data file
- **THEN** the run matches each choice to the same item as an answer sent from the page

#### Scenario: Round answered
- **WHEN** the reviewer answers round 1
- **THEN** round 1's data file is unchanged
