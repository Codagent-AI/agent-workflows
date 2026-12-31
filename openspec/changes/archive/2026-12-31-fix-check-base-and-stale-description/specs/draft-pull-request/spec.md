# Spec Delta

## ADDED Requirements

### Requirement: The change summary leaves out what the run settles later
The change summary SHALL NOT list a check that a later step of the run is to make. It SHALL NOT give a measured figure, such as a size or a time, unless the approved definition sets it as a target or the person asks for it. It MAY list what a person has to do before merging that no step of the run does. This SHALL hold for the first summary and for one a feedback round updates.

#### Scenario: Trial given to acceptance
- **WHEN** the test plan has acceptance make a trial before the merge, and the implementor writes the first summary
- **THEN** the summary does not list the trial as something to do before merging

#### Scenario: Size measured during implementation
- **WHEN** the implementor measured a download of about 290 KB, and the definition sets no size
- **THEN** the summary does not give the size

#### Scenario: Target set by the definition
- **WHEN** the approved definition says the download stays under 500 KB
- **THEN** the summary may name the 500 KB limit

#### Scenario: Step only a person can do
- **WHEN** a secret has to be added to the repository's settings before the merge, and no step of the run can add it
- **THEN** the summary may list it under what to do before merging

#### Scenario: Person asks for a figure
- **WHEN** the person asks on the review page for the measured size in the description
- **THEN** the feedback round's summary gives it
