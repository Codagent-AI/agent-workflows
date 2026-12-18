## DISPUTE-1: PR comment: preserve the sole choice after removing Retest

- Status: spec-change
- Source: CodeRabbit, `factory-workflows/archon/.shared/lib/review-package.ts` line 33, thread `PRRT_kwDOVpnmKM7GTEBA`.
- Request: When removing Retest leaves only Follow-up, preserve Follow-up by adding a companion choice.
- Approved behavior: The archived design's “Ranking: rank, then place” section explicitly drops a question left with fewer than two options. When no valid question remains, placement supplies the standard question.
- Reason for declining: Adding a companion changes that approved fallback and requires a product decision about what choice to offer. The implementation follows the current design.
