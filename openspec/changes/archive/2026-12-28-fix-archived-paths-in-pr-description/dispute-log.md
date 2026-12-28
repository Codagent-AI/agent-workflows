## DISPUTE-1: PR comment: Preserve URLs with nested parentheses

- Author and location — coderabbitai, `factory-workflows/archon/.shared/lib/review-links.ts:62`, thread `PRRT_kwDOVpnmKM7JuYMR`.
- Request — Preserve the full URL when a nested parenthesized segment precedes the active change path, and add regression coverage.
- Reason — The observed rewrite is the exact case accepted in the approved design's “Risks / Trade-offs” section. Extending coverage to nested parentheses would change that approved behavior. No targeted design or spec edit was supplied.

## DISPUTE-2: PR comment: Use the checkout to identify an archive for legacy pages

- Author and location — coderabbitai[bot], review `6535280169`. The architecture finding supplied no file or line. The affected code is the merge description update in `factory-workflows/archon/.shared/lib/review-round.ts`.
- Request — When a legacy page has no saved folder and the reviewed commit has multiple same-name archives, use the checkout's sole archive to preserve the proposal link.
- Reason — Checking that a file exists at the reviewed commit verifies the link destination, but cannot establish that the checkout's sole archive was the one the page reviewed. The checkout can contain only the historical copy. The approved design follows the published head, and DECIDE-6 records the unique-match fallback for legacy records. Changing archive selection to depend on the checkout, or adding a recovery mechanism for pages already published, would change that decision or expand scope.

## DISPUTE-3: PR comment: Avoid repeated URL-scheme scans in long text runs

- Author and location — coderabbitai[bot], review `6535280169`, `factory-workflows/archon/.shared/lib/review-links.ts:89` and the URL alternative at line 62.
- Request — Avoid repeated scheme-prefix scans for very long runs of characters, using a scheme lookbehind as a possible fix.
- Reason — The report identifies a slowdown in synthetic runs of tens of thousands of characters and gives no case of a normal publication failing or timing out. The proposed lookbehind also changes which URL text is protected, including a scheme immediately following a digit. This change did not approve a new scheme boundary or a broader matcher rewrite for that input. The current matching behavior is retained.
