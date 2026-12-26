# Spec Delta

## MODIFIED Requirements

### Requirement: The review rounds keep their files
The run SHALL keep in its artifacts folder `review-page-round-<n>.html` for each round's page, `review-page-round-<n>.json` for that page's data, `review-page.html` as the latest page at its fixed address, `review-answers-round-<n>.json` for each answer the run accepted, and `acceptance-journeys/round-<k>.json` for the journeys each acceptance round exercised, numbered from 1.

#### Scenario: Two rounds
- **WHEN** the reviewer sent feedback from round 1 and round 2's page is written
- **THEN** the folder holds `review-page-round-1.html`, `review-page-round-1.json`, `review-page-round-2.html`, `review-page-round-2.json`, `review-answers-round-1.json`, and `review-page.html` showing round 2

#### Scenario: First acceptance round
- **WHEN** the first acceptance round records its journeys
- **THEN** they are in `acceptance-journeys/round-1.json`
