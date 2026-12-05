## DISPUTE-1: PR comment: Page-off forge preflight

- **File and location** — `factory-workflows/archon/.archon/workflows/codagent/.shared/scripts/check-forge.ts`, summarized in the informational PR comment without a line number.
- **Author** — coderabbitai[bot].
- **Request** — Skip merge and issue operation checks for runs launched with the review page off.
- **Reason** — The archived design’s review-page setting explicitly retains the existing forge preflight. With review wait enabled, it asks for the merge and issue operations. Changing that would change launch requirements for both workflows, so the current behavior stays in scope for the approved design.
