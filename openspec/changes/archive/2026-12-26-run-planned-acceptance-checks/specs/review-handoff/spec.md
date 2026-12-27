# Spec Delta

## MODIFIED Requirements

### Requirement: The testing evidence is gathered for the ranking
The workflow SHALL gather the testing evidence for the ranking: each spec behavior's verdict and evidence from the checklist, what the acceptance tester exercised and did not, text equivalents of its screenshots, its command evidence, the human-only checks the test plan reserves for a person, the test plan's known risk areas, the checks it asks acceptance to make and the live checks its acceptance envelope authorizes, and each commit after the accepted head that no code review read. Screenshots and logs SHALL stay in the run's artifacts folder. The page MUST NOT show the testing evidence as a section, and CI results SHALL NOT be repeated.

#### Scenario: Commits follow acceptance
- **WHEN** commits that no code review read were made after the accepted head, which is the last acceptance round's `READY` revision, else its last tested revision, else the head when the pull request opened, as saved when the acceptance rounds end; a retest does not change it
- **THEN** the evidence lists them, each with its link and its size as `git diff --shortstat` reports it

#### Scenario: Reviewed commits follow acceptance
- **WHEN** the only commits after the accepted head are ones a code review read
- **THEN** the evidence lists no commits after acceptance

#### Scenario: Commits touch only the change folder
- **WHEN** a commit after the accepted head changes only files under `openspec/`, such as the logs, the archive or a recorded dispute
- **THEN** it is not listed as a commit after acceptance

#### Scenario: Base branch merged in
- **WHEN** a commit after the accepted head merges in the base branch
- **THEN** the evidence lists only its conflict resolutions, and does not list it when it resolved none
- **AND** the base branch's own commits are not listed

#### Scenario: Test plan reserves a check for a person
- **WHEN** the test plan has human-only checks
- **THEN** the evidence lists each one as left to the person

#### Scenario: Test plan names risk areas
- **WHEN** the test plan's acceptance envelope lists known risk areas, required checks and authorized live checks
- **THEN** the evidence lists each of them

#### Scenario: Command evidence
- **WHEN** the tester recorded command evidence in an acceptance round
- **THEN** the evidence lists each entry with its title, its outcome or else what it shows, its links, its command and its excerpt

#### Scenario: Evidence is not a section
- **WHEN** the page is written
- **THEN** it has no testing evidence section

### Requirement: A gap is a concern only by area
A feature that only tests checked SHALL be an item, not a list line, only when it falls in a known risk area of the test plan that acceptance never tried live, or in a check the test plan asks acceptance to make that is still open. A check the plan asks for that is still open, or was inconclusive, SHALL be an item even when no test covers it. A spec behavior that neither acceptance nor a test checked SHALL be an item too. A live check the envelope only allows SHALL NOT be an item because it did not run. Each such area or check SHALL be one Risk item, usually yellow, orange when the ranking agent recommends making the check, and never red. An item for a check with no checklist row SHALL still have a source and a link to the test plan, so that the page keeps it. A feature in a risk area that acceptance did try live SHALL go on the list.

#### Scenario: Risk area never tried live
- **WHEN** a known risk area is where OpenSpec's text conflicts with the step's process, and acceptance never ran an agent past the proposal step
- **THEN** one Risk item covers that area

#### Scenario: Risk area tried live
- **WHEN** acceptance ran a strict validation live, and one edge case of it only automated tests checked
- **THEN** the edge case is a line on the list, not an item

#### Scenario: Authorized live check not run
- **WHEN** the acceptance envelope allows three live runs, the plan asks for one check that needs a live run, and acceptance made that check and used no other run
- **THEN** no Risk item covers the unused runs

#### Scenario: Required check not made
- **WHEN** the test plan asks acceptance to have a separate agent session run the new skill, and no round did
- **THEN** one Risk item covers that check and says why it was not made

#### Scenario: Missed reading check has no checklist row
- **WHEN** the plan asks acceptance to compare several prompts, no checklist row covers that, and no round did it
- **THEN** one Risk item covers that check and links to the test plan

#### Scenario: Nobody checked a spec behavior
- **WHEN** a spec says a plain request makes an agent pick the skill, the plan allows no agent sessions, and no test covers it
- **THEN** one Risk item covers that behavior

#### Scenario: Required check was inconclusive
- **WHEN** the tester's records show that an agent check the plan asked for hid the skills it was checking
- **THEN** one Risk item covers that check
