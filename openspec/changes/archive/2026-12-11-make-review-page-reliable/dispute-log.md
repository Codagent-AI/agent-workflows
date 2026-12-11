## DISPUTE-1: PR comment: Requested finding closure without a review result

- Comment. coderabbitai on `factory-workflows/archon/tests/review-requested-fixes.test.ts`, lines 66 and 80, thread `PRRT_kwDOVpnmKM7DHagV`.
- Request. Keep a requested finding visible after the fixer reports completion when code review is off or when a review produces no result.
- Decision. Keep the approved fallback. Archived design §6 explicitly gives the checked response control in both cases. The approved INTEG-4 test plan also expects a completed item to close with code review off while a declined item remains visible.
- Why. Requiring review confirmation without a review result would change the approved behavior and could leave completed work permanently open with code review off. When a review produces a result, that result still governs the finding and unresolved work is handed off again.
