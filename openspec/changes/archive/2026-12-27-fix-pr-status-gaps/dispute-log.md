## DISPUTE-1: PR comment: Later comment after a request for changes

Status: spec-change

- **Source** — coderabbitai, `factory-workflows/archon/.shared/lib/ci-reviews.ts:49`, thread `PRRT_kwDOVpnmKM7JY__X`.
- **Request** — Keep a request for changes blocking when the same reviewer later submits a comment-only review. Continue listing the comment body separately.
- **Approved requirement** — The proposal excludes changes to how requested-changes reviews block, and the design keeps the existing `blockingReviews` reduction.
- **Disposition** — The current reduction does replace the earlier review. Skipping comment-only reviews in that reduction would change when both acceptance and finalization report a blocker. That policy change needs approval.
- **Spec edit:** In `openspec/specs/draft-pull-request/spec.md`, add a scenario after “Latest review per reviewer” stating that a later comment-only review does not supersede the reviewer's earlier request for changes. A later approval or dismissal still supersedes it.

## DISPUTE-2: PR comment: Planned test exceeds local limits without CI coverage

Status: spec-change

- **Source** — coderabbitai, `openspec/specs/change-implementation/spec.md:412`, thread `PRRT_kwDOVpnmKM7JY__Z`.
- **Request** — Give a separate outcome for a planned test that cannot run within local limits and has no CI job. Specify whether the completion judge can still return `complete`.
- **Approved requirement** — The planned-test scenario requires named CI coverage, and the judge's deferral rule applies only to checks with that coverage. The definition gives no separate completion outcome for this case.
- **Disposition** — The gap is real. A decision is needed on whether implementation may complete with an explicit verification gap or whether completion requires a runnable check or CI coverage. The completion policy is unchanged pending that decision.
