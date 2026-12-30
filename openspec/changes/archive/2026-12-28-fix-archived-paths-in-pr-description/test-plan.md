# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

Unit tests cover the match itself: inline code, plain text, labels, link targets, a leading `./` or `/`, sentence ends, similar names, longer paths, full URLs (in a link's label, beside a path, and with parentheses) and a second pass over corrected text. The integration tests cover the wiring to git and to each reader of the summary. No end-to-end test is planned, because no workflow node or branch changes.

Paths below are relative to `factory-workflows/archon/`. New cases go in an existing test file with room, or in a new `tests/<name>.test.ts` when none has. No test is removed or shortened to make room.

## Integration Tests

### INTEG-1: The published pull request body and review page name the archived folder
- Covers: "The description names the change folder where it is at the published head"
- Boundary: `publishPackage` and `publishWithoutPage`, a real temporary git repository, and the fake forge
- Setup: A committed archived change folder with the old folder gone. `pr-body.md` names the old folder in inline code and in a link.
- Action: Publish once with the review page on and once with it off.
- Assertions: The body sent to the forge has the archived folder in the inline code and a link to the archived file at the head commit. With the page on, the page's summary has the same. `pr-body.md` is unchanged.
- Execution: `bun test tests/`, locally and in CI

### INTEG-2: A failed archive commit keeps the paths the head has
- Covers: Scenario "Archive was not committed"
- Boundary: `retainedChangeFolder` on the worktree, `descriptionLinks` on the head commit
- Setup: A committed active change folder, moved to the archive in the worktree only.
- Action: Resolve the current folder from the worktree, then derive the description. Commit the move and derive it again.
- Assertions: Before the commit, the text names the old folder and its link opens the old path at the head. After the commit, both name the archived folder.
- Execution: `bun test tests/`, locally and in CI

### INTEG-3: The page reviewer reads the corrected summary
- Covers: Scenario "Page reviewer reads the summary"
- Boundary: `preparePageReview`, a real temporary git repository, and `review-page-data.json`
- Setup: A committed archived change folder and a `pr-body.md` that names the old folder.
- Action: Prepare the page review.
- Assertions: The summary in `review-page-data.json` names the archived folder, and repository links in it are not turned into URLs.
- Execution: `bun test tests/`, locally and in CI

### INTEG-4: The update after a merge keeps the archived folder
- Covers: Scenario "Merged after the archive"
- Boundary: The merged path in `review-round.ts`, a real temporary git repository, and the fake forge
- Setup: A published round whose head has the change archived, and a `pr-body.md` that names the old folder.
- Action: Start the next round after the pull request merged.
- Assertions: The body sent to the forge names the archived folder.
- Execution: `bun test tests/`, locally and in CI

## End-to-End Tests

None. The change is inside functions the workflow's scripts already call. The dry-run fixtures stub the publishing scripts, so a new fixture would not reach it.

## Acceptance Testing Envelope

- Environments and sandboxes: The local checkout. Temporary git repositories with the fake `archon` command from `tests/helpers.ts`.
- Credentials and secrets: None needed.
- Authorized effects: None outside temporary folders.
- Live runs: 0
- Required checks: None
- Off limits: Real pull requests and issues, the live trial repository, and running Archon servers or runs.
- Permitted substitutes: The fake forge in `tests/helpers.ts` in place of a real one.
- Known risk areas: The head and the worktree can disagree after a failed archive commit. Text beside the path, such as punctuation, brackets and backticks, decides whether it matches. A head that has both folders keeps the paths as written, which is an accepted limitation.

## Human-Only Testing

None.

What remains untested: a real run that archives a change and republishes a real pull request on GitHub. The tests stop at the body sent to the forge.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| The description names the change folder where it is at the published head | INTEG-1, INTEG-2, INTEG-3, INTEG-4 | — | — |
