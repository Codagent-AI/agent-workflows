# Design

## Context

See `proposal.md` for the motivation. Paths below are relative to `factory-workflows/archon/`.

- `pr-body.md` in the run's artifacts folder holds the change summary. The implementor writes it before the draft pull request, and may rewrite it in a feedback round. Scripts never change it. Each publish reads it and derives the published text.
- `descriptionLinks` in `.shared/lib/review-links.ts` turns repository paths in Markdown links into URLs at the head commit. When a path is missing at the head, a private helper, `archivedPath`, maps it from the old change folder to the archived one.
- It has four callers. `publishPackage` and `publishWithoutPage` in `.shared/lib/publish-review.ts` and `merged` in `.shared/lib/review-round.ts` pass the run's current change folder. `draft-pr/scripts/publish-draft-pr.ts` passes an empty folder, because nothing is archived yet.
- `preparePageReview` in `.shared/lib/page-review.ts` puts `pr-body.md` into `review-page-data.json` for the page reviewer as it is, with repository paths and no URLs.
- `retainedChangeFolder` picks the current folder from the worktree. After a failed archive commit it returns the archived folder, while the head still has the old one. The run still publishes in that case.

## Goals / Non-Goals

**Goals:**

- One rule for moved change-folder paths, used by every reader of the summary.
- The rule follows the published head, not the worktree.

**Non-Goals:**

- Parsing Markdown. The rule works on text.
- Changing `pr-body.md` or what the implementor is told to write.

## Approach

Add one exported function to `.shared/lib/review-links.ts`, for example `archivedPaths(text, context)`. It needs only `folder`, `head` and `exec` from `LinkContext`.

1. It works out the old folder from the archived folder's path, `<root>/archive/<date>-<name>` to `<root>/<name>`, as `archivedPath` does now. If the folder is not an archived one, it returns the text unchanged. This covers the draft pull request and a run whose archive never moved the folder.
2. It asks git whether the head commit has the archived folder and lacks the old one. If not, it returns the text unchanged.
3. It replaces each match of the old folder path with the archived folder path and returns the text.

A match is the old folder path, and:

- a leading `./` or `/` is allowed and kept;
- it is not preceded by a character that makes it part of a longer path: a letter, digit, `_`, `-`, `.`, `/` or `~`;
- it is not followed by a letter, digit, `_` or `-`, or by a `.` that starts an extension. A full stop at the end of a sentence is allowed.

Full URLs are matched first in the same pass and returned unchanged. A URL starts with a scheme and `://`. It ends at white space, `<`, `>`, `]`, `|`, a quote, a backtick, or a parenthesis that is not part of a balanced pair inside the URL. So a link target is still seen when the link's label ends with a URL, or when the link follows another one. The rest of the path after the folder, such as `/proposal.md`, is not part of the match and stays as it is.

`descriptionLinks` calls the function first and then resolves links as it does now, without its own archive lookup. `archivedPath` is removed. `preparePageReview` calls the function on the summary and does not resolve links, as now.

Failure behavior: the function adds no failure path. A git command that fails counts as "not archived at the head", so the text stays as written.

## Decisions

**Rewrite when publishing, not in the archive step.** The archive step could edit `pr-body.md` once. But the implementor may rewrite that file in a later round, and a failed archive commit would leave the file naming a folder the head lacks. Deriving the text at each publish needs no state and gives the same result each time.

**Check the head, not the folder name.** Links resolve against the head today, so they work after a failed archive commit. Rewriting on the folder name alone would break them and make correct paths false.

**One replacement for text and links.** Keeping the link lookup beside a new text replacement would mean two rules for the same move. The replacement covers link targets, including the `./` and `/` forms the lookup accepts.

**Correct the page reviewer's copy.** The page reviewer checks the summary against the record and can file a factory problem for a false path. Without the correction it would keep reporting a path that the publish then fixes.

## Risks / Trade-offs

- [A sentence that names the old folder on purpose, such as one about the move, is changed too] → Accepted. It is rare, and the new path is a true one.
- [The head has both folders, for example because a later commit added files at the old path] → Paths stay as written. A link to a file that exists only in the archive then keeps only its label. The archive check already fails such a run.
- [A URL with unbalanced or nested parentheses before the old folder path can end too early, and the path in it is then changed] → Accepted. Full URLs that name the old folder are rare, and ones with such parentheses rarer.

## Migration Plan

None. The change takes effect on the next publish of any run that uses the new pack. Reverting the commit restores the old behavior.

## Crosscheck findings

The proposal's two reviewers raised the uncommitted archive, the page reviewer's copy, the edges of the match and the test file limit. The approach reviewers raised where a full URL ends and the leading `./` and `/` in the spec. All are applied. None was declined.
