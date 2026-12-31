# Spec Delta

## MODIFIED Requirements

### Requirement: The page review returns edits that a script applies
The page review SHALL return its fixes as a list of edits, each naming by its id the item it changes: remove an item, move it to another tier, change the fields it names among its title, summary, details, options and links while keeping the rest, add an item, or put back a decision the ranking left off. Edits MAY also change the key evidence picks and the "Not tried live" lines; an edit that names a "Not tried live" line and does not remove it SHALL change that line, keeping the part the edit does not give. A factory item added without a slug SHALL get one made from its title. A script SHALL apply the edits to the placed ranking, and the ranking's check and placing SHALL then run once more. The page SHALL NOT be reviewed again.

#### Scenario: Edits applied
- **WHEN** the page review returns an edit moving an item from orange to yellow and an edit changing another item's summary
- **THEN** the published page shows both changes

#### Scenario: Edit changes one field
- **WHEN** the page review returns an edit that changes only a Late commit item's summary
- **THEN** the published item shows the new summary and keeps its type, title, commit links, size and questions

#### Scenario: Decision left off by mistake
- **WHEN** the ranking left a decision off, saying the design settled it, and the design does not mention it
- **THEN** the page review puts the decision back in a tier, and it is no longer left off

#### Scenario: Check runs after the edits
- **WHEN** the edits leave a required item out
- **THEN** the placing puts it back in its tier

#### Scenario: Replacement of a "Not tried live" line
- **WHEN** the page review returns a replacement naming a "Not tried live" line, with corrected text
- **THEN** the published page shows the corrected line

#### Scenario: Correction gives one part of a "Not tried live" line
- **WHEN** the page review returns an edit that names a "Not tried live" line and gives only corrected tests, whichever action it uses to change the line
- **THEN** the published line has the corrected tests and keeps its feature, and no factory item reports the edit

#### Scenario: New "Not tried live" line lacks a part
- **WHEN** the page review returns an edit that adds a "Not tried live" line and gives only its tests
- **THEN** the line is not added, and a factory item names the edit

#### Scenario: Factory item added without a slug
- **WHEN** the page review adds a factory item with a title and no slug
- **THEN** the published page shows the factory item, with a source made from its title

#### Scenario: No edits
- **WHEN** the page review finds nothing to fix
- **THEN** the page is published as the ranking was placed
