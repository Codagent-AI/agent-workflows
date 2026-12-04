# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Agents push and write the pull request files`
- TO: `### Requirement: Agents write the pull request files and the workflow pushes`

## MODIFIED Requirements

### Requirement: Agents write the pull request files and the workflow pushes
Agents SHALL commit and write the pull request's title and description to files, and SHALL NOT push. Before the pull request opens or updates, the workflow's push SHALL push the branch, under the same rules as every push the workflow makes: the branch of the same name with its upstream set, no push from the base branch, retries for transient errors, failures left to a person, and one repair, in the pull request step's session, for any other failure.

#### Scenario: Agent opens the draft
- **WHEN** `open-draft-pr` ends
- **THEN** `pr-title.txt` and `pr-body.md` hold the title and the description, and no agent has pushed, created or edited a pull request

#### Scenario: Implementor cannot push
- **WHEN** the implementor is blocked by a decision only a human can make
- **THEN** it reports `blocked` with the reason, and the publish step fails with `REPAIR_BLOCKED: <reason>`

#### Scenario: Branch made from the default branch
- **WHEN** the change's branch was created from `origin/main`, so its upstream is `main`
- **THEN** the first push goes to the branch of the same name and sets it as the upstream, and `main` is unchanged

#### Scenario: First push fails on a hook
- **WHEN** the first push fails because a pre-push hook fails
- **THEN** the pull request step's session repairs it once, and the run fails when the push still fails

#### Scenario: Expired credentials
- **WHEN** the first push is refused because the credentials expired
- **THEN** the run fails, saying to log in again and resume the run, and no agent runs

### Requirement: Each round's publish rewrites the generated description
Each round's publish SHALL rewrite the generated block of the pull request description with the implementor's change summary, the run's state line, and, when the review page is on, a list of every round's review page, oldest first, each new round added at the end. The change summary SHALL describe the change and its commits and SHALL NOT report test or validation results, which later steps make stale.

#### Scenario: Package is written
- **WHEN** round 2's page is written
- **THEN** the generated block holds the change summary, the state line, and links to the round 1 and round 2 pages in that order

#### Scenario: Page entries
- **WHEN** the reviewer sent feedback from round 1's page and round 2's page is written
- **THEN** round 1's entry says feedback was sent, and round 2's entry is marked as the current page

#### Scenario: Merge chosen
- **WHEN** the reviewer chooses Merge on a page and the merge succeeds
- **THEN** that page's entry says it was merged from that page

#### Scenario: Merge refused
- **WHEN** the reviewer chooses Merge on a page and the forge refuses it
- **THEN** the next publish's entry for that page says Merge was chosen and refused, with the reason

#### Scenario: Archon's address is unknown
- **WHEN** the run does not know Archon's address
- **THEN** each entry names its round and the run, and the description says to open the pages from Archon's UI or with the `implement-on-archon` skill

#### Scenario: Summary leaves out test results
- **WHEN** the implementor writes the change summary for the draft pull request
- **THEN** the summary describes the change and its commits, and no test results appear in the description

#### Scenario: Person added text
- **WHEN** the description has text outside the generated-body markers
- **THEN** that text stays as it was

#### Scenario: Page off
- **WHEN** `review_page` is off and the run publishes
- **THEN** the generated block holds the change summary and the state line, and no list of pages
