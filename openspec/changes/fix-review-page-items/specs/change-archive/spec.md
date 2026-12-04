# Spec Delta

## ADDED Requirements

### Requirement: The archive keeps relative links working
When the archive moves the change folder, the script SHALL rewrite each relative Markdown link in the moved folder's `.md` files whose target is outside the folder, so it reaches the same path, anchor included, from the new location. It MUST NOT change links inside the folder, full URLs, links starting with `/`, or code. The rewrite SHALL land in the archive commit, and only once per change.

#### Scenario: Link to a pack file
- **WHEN** `design.md` links to `../../../factory-workflows/archon/README.md#L40` and the change is archived
- **THEN** the archived `design.md` links to `../../../../factory-workflows/archon/README.md#L40`

#### Scenario: Links left alone
- **WHEN** a document links to `./design.md`, to a full URL and to `/docs/roles.md`, and quotes a relative link inside a code block
- **THEN** none of them changes

#### Scenario: Broken link
- **WHEN** a link's target did not exist before the archive
- **THEN** it is rewritten for the new depth like any other link, and the archive does not fail

#### Scenario: Resumed after the archive
- **WHEN** a resumed run finds the change already archived
- **THEN** the links are not rewritten a second time

### Requirement: A failed link rewrite does not stop the archive
When rewriting the links fails, the script SHALL leave the archived documents' links as they were, and the archive, its commit and the commit's check SHALL go on. The review package SHALL show a factory item saying the links were not rewritten and why.

#### Scenario: Rewrite fails
- **WHEN** the link rewrite fails on a document it cannot read
- **THEN** the archive is committed with the links as they were
- **AND** the page has a factory item saying the links were not rewritten and why
