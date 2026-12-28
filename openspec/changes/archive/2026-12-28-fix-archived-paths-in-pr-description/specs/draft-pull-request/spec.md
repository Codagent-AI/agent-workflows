# Spec Delta

## ADDED Requirements

### Requirement: The description names the change folder where it is at the published head
When the published head has the change archived, every publish SHALL replace the change's old folder path in the change summary with the archived folder's path, for the folder itself and for any path inside it. This SHALL apply in inline code, plain text, link labels and link targets. The pull request description, the review page and the summary the page reviewer reads SHALL all have the replaced paths. When the head does not have the change archived, the paths SHALL stay as written.

#### Scenario: Folder in inline code
- **WHEN** the summary says `` `openspec/changes/demo/` `` and the published head has the change at `openspec/changes/archive/2026-12-28-demo/`
- **THEN** the description and the review page say `` `openspec/changes/archive/2026-12-28-demo/` ``

#### Scenario: File in plain text
- **WHEN** the summary names `openspec/changes/demo/design.md` in a sentence with no code formatting, and the change is archived at the published head
- **THEN** the description names the same file in the archived folder

#### Scenario: Folder at the end of a sentence
- **WHEN** a sentence in the summary ends with `openspec/changes/demo.` and the change is archived at the published head
- **THEN** the description names the archived folder and keeps the full stop

#### Scenario: Link to a file in the change
- **WHEN** a link's label and target both name `openspec/changes/demo/proposal.md`, and the change is archived at the published head
- **THEN** the label names the file in the archived folder, and the link opens that file at the published head

#### Scenario: Path with a leading dot or slash
- **WHEN** the summary names `./openspec/changes/demo/` or `/openspec/changes/demo/`, and the change is archived at the published head
- **THEN** the description names the archived folder with the same leading characters

#### Scenario: Link label that ends with a URL
- **WHEN** a link's label ends with a full URL, its target is `openspec/changes/demo/proposal.md`, and the change is archived at the published head
- **THEN** the label stays as written, and the link opens the archived file at the published head

#### Scenario: Archive was not committed
- **WHEN** the archive moved the folder in the worktree, its commit failed, and the run publishes a head that still has `openspec/changes/demo/`
- **THEN** the description keeps `openspec/changes/demo/`, and links to its files open them at the published head

#### Scenario: Draft before the archive
- **WHEN** the draft pull request opens before the change is archived
- **THEN** its description keeps `openspec/changes/demo/`

#### Scenario: Merged after the archive
- **WHEN** the run updates the description after the pull request merges
- **THEN** the description still names the archived folder

#### Scenario: Page reviewer reads the summary
- **WHEN** the page reviewer reads the summary before a page is published, and the change is archived at the head
- **THEN** the summary it reads names the archived folder

### Requirement: Other paths and URLs in the description stay as written
Replacing the change's old folder path SHALL NOT change a full URL, a path in another change's folder, a path that is already in the archive, or a longer path that only contains the old folder's path.

#### Scenario: Another change with a similar name
- **WHEN** the summary names `openspec/changes/demo-two/` and the run's change is `demo`
- **THEN** that path stays as written

#### Scenario: Full URL
- **WHEN** the summary has a full URL that contains `openspec/changes/demo/`, including one with a pair of parentheses before that path
- **THEN** the URL stays as written

#### Scenario: Path already in the archive
- **WHEN** the summary already names `openspec/changes/archive/2026-12-28-demo/`
- **THEN** that path stays as written, however many times the run publishes

#### Scenario: Longer path
- **WHEN** the summary names `examples/openspec/changes/demo/` or `../openspec/changes/demo/`
- **THEN** that path stays as written
