# Spec Delta

## MODIFIED Requirements

### Requirement: The latest page can be found
The `implement-on-archon` skill in `human-workflows/archon/` SHALL give the person the review page's address when the run waits, and SHALL, given a change name or a pull request, find the run and give its latest page's address. Given a change name, the skill SHALL look first in the runs of the change's Archon item. It SHALL scan recent runs, matching the change input or the pull request recorded in `pull-request.json`, when it is given a pull request or when no run on the item has a review page. A failed read of the item SHALL be reported, not treated as an item with no runs.

#### Scenario: Run waits
- **WHEN** a run the skill started publishes its package and waits
- **THEN** the skill gives the person the latest page's address

#### Scenario: Lookup by change or pull request
- **WHEN** the person asks the skill for the review page of a change name or a pull request
- **THEN** the skill finds that change's run and gives its latest page's address

#### Scenario: Lookup through the change's item
- **WHEN** the person asks for a change's review page and runs on the change's item have review pages
- **THEN** the skill gives the latest page of the newest of those runs

#### Scenario: Run on no item
- **WHEN** the person asks for a change's review page and the change's only run with a page belongs to no item, such as a run started before this change or by an evaluation
- **THEN** the skill finds it by scanning recent runs and gives its latest page's address

#### Scenario: Item cannot be read
- **WHEN** reading the change's item fails
- **THEN** the skill reports the error and does not scan recent runs in its place

### Requirement: The skill follows the run through review
After it gives a review page's address, the `implement-on-archon` skill SHALL keep watching the run in the background, with a script that uses no model time, until the run ends.

#### Scenario: Watch after the page
- **WHEN** the skill gives the person a review page's address
- **THEN** it keeps watching the run without the person asking
