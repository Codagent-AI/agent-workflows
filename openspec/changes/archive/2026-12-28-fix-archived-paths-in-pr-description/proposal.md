# Proposal

## Why

A reader of a finished run's pull request should be able to follow every change-folder path in its description. Today some of those paths are false. This is a change to the Archon pack in `factory-workflows/archon/`, reported in https://github.com/Codagent-AI/agent-workflows/issues/170.

The draft pull request step writes the description while the change is in `openspec/changes/<name>/`. The archive step later moves that folder to `openspec/changes/archive/<date>-<name>/`. Each later publish starts again from the saved description and corrects moved paths, but only where the path is the target of a Markdown link. An earlier fix added that correction because the one broken path seen then was a link. Agents also write the folder or its files as inline code, in lists and in sentences, and those keep the old path. Several past pull requests from the pack name paths this way, for example ``OpenSpec change: `openspec/changes/add-greeting-config/` ``.

## What Changes

- When a run publishes the description and the published head has the change archived, the change's old folder path becomes the archived folder path. This covers the folder itself, with or without a trailing slash, and every path inside it. It applies in inline code, plain text, link labels and link targets.
- The review page's change summary, which uses the same text, gets the same correction. So does the copy of the summary that the page reviewer reads before the page is published.
- When the archive was not committed, the paths stay as written, because the head still has the old folder.
- Full URLs, paths of other changes, and paths already in the archive stay as written.
- Links still point to the file at the head commit, as they do now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `draft-pull-request`: the published description names the change folder and its files where they are at the published head, however the path is written. The current spec does not state how the description's paths are resolved.

## High-Level Approach

The correction stays where the link correction is, in `descriptionLinks` in `factory-workflows/archon/.shared/lib/review-links.ts`. Every publish after the archive already calls it with the change's current folder: each review page, the publish with the page off, and the update after a merge.

The replacement runs first, over the whole text, and link resolution then works as it does now. It takes the place of the separate archive lookup for links, so there is one rule for moved paths and not two.

It applies only when the head commit holds the archived folder and no longer holds the old one. The current folder's name is not enough: when the archive commit fails, the run still publishes, with the moved folder in the worktree and the old one at the head.

The match is on the whole folder path, with an optional leading `./` or `/` as links allow today. It skips full URLs entirely, and it does not match a longer path that ends in the same folders or another name that starts the same way, such as `openspec/changes/demo-two`.

`preparePageReview` in `factory-workflows/archon/.shared/lib/page-review.ts` gives the page reviewer the saved description without going through `descriptionLinks`. It uses the same replacement, so the reviewer does not report a path that publishing is about to correct.

Alternatives considered:

- **Tell the agent not to write change-folder paths.** The path is useful to a reader, and an instruction does not hold every time.
- **Have an agent rewrite the description after the archive.** This adds an agent step for a substitution a script can do exactly.
- **Archive before the draft pull request opens.** Acceptance rounds and their fixes work on the active change folder, so this would change the order of the whole run.

## Out of Scope

- Text a person added outside the generated block.
- Correcting pull requests that are already published.
- Paths to other files the run moves or deletes. Links to those already keep only their label.
- Turning inline code paths into links.
- Full URLs that name a branch and the old folder.

## Impact

- `factory-workflows/archon/.shared/lib/review-links.ts` and `page-review.ts`.
- Bun tests. `tests/finalize.test.ts`, which tests link resolution now, is at the 500-line limit, so new cases need a new file under `factory-workflows/archon/tests/`.
- No new node, setting or run artifact, and no change to a prompt. Nothing the eval harness reads changes.

## Assumptions

- A sentence that names the old folder on purpose, such as one about the move itself, is corrected too. This is rare, and the archived path is still a true path.
