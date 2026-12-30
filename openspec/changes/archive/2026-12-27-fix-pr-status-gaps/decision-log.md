## DECIDE-1: Keep the test plan's explicit CI live-test exception

- **Step** — Implement the checklist and completion prompt changes.
- **Question** — When may the first implementation leave a live test to CI?
- **Requirement** — The change-implementation spec explicitly permits a live test assigned to CI. The design's replacement sentence lists the local time-limit and post-implementation cases.
- **Decision** — State the explicit live-test case in the evidence instructions as well. A row still names the test and its CI coverage and records `not verified`.
- **Alternatives** — List only the two cases in the design's replacement sentence or interpret any CI job as permission to skip a quick local test.
- **Rationale** — This aligns the evidence instructions with the approved spec and judge rules while preserving the required local run for quick tests.
- **If wrong** — The implementor could run a live test the plan assigned to CI or incorrectly defer a required local check.
- **Evidence** — `evidence/check-2-inspection.md` and `evidence/check-4-inspection.md`.

## DECIDE-2: Invalidate CI before atomically replacing the handled review record

- **Step** — Implement the post-push save and retry path.
- **Question** — How should final-head reuse behave if the run stops partway through recording a decision?
- **Requirement** — The handled review persists through later cycles and rounds. Saving it twice has no effect. A handled review invalidates the prior report even when the head stays the same.
- **Decision** — Mark the report stale before writing the handled record. Write the record beside its destination and rename it into place once complete.
- **Alternatives** — Save then invalidate the report, or rewrite the record in place.
- **Rationale** — This preserves the prior valid record if the replacement is interrupted. Marking stale first closes the gap in which the record says handled while finalize reuses the old feedback report.
- **If wrong** — The workflow could discard previously handled reviews or fail finalize by reusing stale feedback after a successful no-commit fix.
- **Evidence** — `evidence/check-14-tests.log` and `evidence/check-17-tests.log`.

## DECIDE-3: Use the exact body digest for a review without a forge ID

- **Step** — Implement review classification and persistence.
- **Question** — What identifies two ID-less reviews when the forge gives them identical bodies?
- **Requirement** — The design requires the body digest as the fallback ID and a match on both ID and exact body digest.
- **Decision** — Use the exact body digest as specified. ID-less reviews with different bodies have separate IDs. Identical bodies without forge IDs share a decision key.
- **Alternatives** — Add author, timestamp, forge-list position, or a generated suffix to the fallback ID.
- **Rationale** — The approved fallback remains stable across reads. Metadata or ordering would change the key and can cause a handled review to reappear.
- **If wrong** — Separate ID-less reviews with identical text would need separate decisions, which the body-only key cannot distinguish.
- **Evidence** — `evidence/check-6-tests.log` and `evidence/check-17-tests.log`.

## DECIDE-4: Exercise the review posting guards in the existing fixture runner

- **Step** — Resolve the audit finding for CHECK-16.
- **Question** — Where should the post-push guard assertions run so they can be read, rerun, and kept in CI?
- **Requirement** — A failed push or blocked fixer must save no handled reviews. Both cases need repeatable evidence.
- **Decision** — Assert the posting node's state in the existing fixture runner for the successful push, blocked fixer, and failed push repair. Run those assertions with the normal fixtures, and expose the same assertions as a targeted runner option.
- **Alternatives** — Keep the one-off trace script or add an extra guard to the posting function for unit tests.
- **Rationale** — The workflow owns these guards. The dry-run trace exercises the actual conditions with the existing fixture inputs.
- **If wrong** — The test could miss an unintended posting step on a blocked or failed cycle and permit incorrect handling of a review.
- **Evidence** — `evidence/check-16-audit-tests.log`.

## DECIDE-5: Finalize's cycle gate when CI is pending and a comment review is actionable

- **Step** — Acceptance, round 1.
- **Question** — When the bounded wait expires with a running check and an unhandled submitted comment review, does the current cycle start a fixer or skip it and wait again?
- **Requirement** — The finalization spec describes both a fixer for actionable feedback and no fix when the wait ends with pending checks. The design preserves status precedence and says a comment review does not end polling early.
- **Reading tested** — Keep existing comments-before-pending status precedence after the wait expires. The fixture produced `comments` with `build` pending. The report was still unsettled for final-check reuse, independently of the gate decision.
- **Alternatives** — Start the fixer after the deadline when review feedback is available, or let pending checks defer the fixer to the next cycle.
- **Rationale** — The design and spec do not expressly resolve the mixed-input case. ACCEPT-1 concerns stale report reuse, which can be evaluated without resolving this policy.
- **If wrong** — The workflow could either spend a fix cycle before checks finish or defer actionable review work until another wait.
- **Evidence** — `acceptance-commands/round-1/finalize-lifecycle-verified.txt`, `pending-and-review` and `pending-only`.

## DECIDE-5: Check whether the saved CI snapshot is settled independently of its status

- **Step** — Resolve round-one acceptance finding ACCEPT-1.
- **Question** — Can finalize reuse a saved report whose summary status reflects feedback but whose merge state is still unknown?
- **Requirement** — Final-head verification reuses only a settled report for the current head. Status precedence still lets actionable comments take precedence over pending CI in the reported status.
- **Decision** — Require both an empty pending-check list and a known merge state for reuse, in addition to the existing head, status, and staleness conditions.
- **Alternatives** — Check only pending check units, or reorder the reported statuses.
- **Rationale** — An unknown merge state is another condition that normally produces pending status and can be masked by feedback. Testing both data fields keeps the existing status precedence and verifies settlement at the point that needs it.
- **If wrong** — A completed build or resolved merge state could be ignored while the same-head final check reused a snapshot from an earlier cycle. A conservative refresh may take another bounded wait when the merge state stays unknown.
- **Evidence** — `evidence/accept-1-reproduction.log` reproduces the stale reuse. `evidence/accept-1-20.log` shows the cache regression and the stubbed flow from running build to refreshed finalize result passing.

## DECIDE-6: Treat only the latest handled body as current for each review ID

- **Step** — Finalize PR review.
- **Question** — Is a restored older body handled after the fixer decided on a newer body of that review?
- **Requirement** — A body edited after it is handled becomes feedback again, and unchanged handled reviews stay filtered.
- **Decision** — Key the record by review ID and keep its latest handled digest. When reading an earlier record with repeated IDs, use the last stored entry. Keep the existing ID fallback and exact-body digest.
- **Alternatives** — Keep historical body fingerprints active or discard earlier records when they contain duplicates.
- **Rationale** — Restoring earlier text is an edit relative to the last handled body. Existing records appended newly handled fingerprints, so the last entry preserves that decision.
- **If wrong** — A reviewer restoring earlier text could unknowingly leave the review hidden, or a previously decided review could resurface if the older record were discarded.
- **Evidence** — `evidence/fix-pr-17.log` and `evidence/fix-pr-14.log`.

## DECIDE-7: Evaluate CI deferral per check in a completion row

- **Step** — Finalize PR review.
- **Question** — Does a qualifying CI-covered check exempt other checks in the same row?
- **Requirement** — The approved skipped-local-check scenario still requires an eligible local run. The approved live-test-allowance spec keeps zero-run and unavailable-setup checks unverified with a reason.
- **Decision** — Clarify the judge prompt and the living requirement to apply deferral per check, with the existing live-test limits and setup rules. Keep the archived definition intact.
- **Alternatives** — Exempt whole rows or require every unrun check regardless of its allowance.
- **Rationale** — A row can contain both an eligible unit test and a CI-owned live test. The live test's status cannot account for the separate unit test, and an exhausted allowance cannot be treated as permission to run live.
- **If wrong** — The judge could complete before eligible local checks pass, or repeatedly ask for a live run the implementor cannot make.
- **Evidence** — `evidence/fix-pr-check-3-inspection.md`, `evidence/fix-pr-check-4-inspection.md`, and `evidence/fix-pr-openspec.log`.

## DECIDE-8: Make inspection explicit in the checklist planning requirement

- **Step** — Address review round 2.
- **Question** — Does naming what will be checked by reading require a new verification method?
- **Requirement** — The living spec already permits verification by reading a prompt. The planning guide already permits inspection of code or files. Planned rows still cannot ask for a result from PR CI before the pull request opens.
- **Decision** — Clarify the living requirement and matching guide sentence to name inspection alongside tests and commands.
- **Alternatives** — Retain the conflicting wording or treat inspection as newly authorized.
- **Rationale** — The clarification reconciles the planning sentence with the existing approved behavior.
- **If wrong** — An inspection could be credited for a behavior that needs an execution check. The guide still requires choosing a check capable of proving the behavior.
- **Evidence** — `evidence/feedback-round-2-check-1-inspection.md`, `evidence/feedback-round-2-check-2-inspection.md`, and `evidence/feedback-round-2-openspec.log`.

## DECIDE-9: Spell out the existing CI live-test exception in the skipped-test scenario

- **Step** — Finalize PR review.
- **Question** — Does the skipped-local-test scenario include a locally runnable test explicitly assigned to run live in CI?
- **Requirement** — The completion requirement allows deferral for a live test assigned to CI with named coverage. Other eligible local checks are still required.
- **Decision** — Clarify the skipped-local-test scenario to exclude tests assigned to run live in CI. The governing requirement still controls whether CI coverage was named.
- **Alternatives** — Retain the overlapping scenario or remove the existing CI live-test exception.
- **Rationale** — The exception is already approved and implemented in the judge prompt. The scenario now illustrates the existing rule.
- **If wrong** — The judge could ask for a local run of an eligible CI-owned live test or wrongly defer a different local test in the same row.
- **Evidence** — `evidence/fix-pr-ci-deferral-scenario-inspection.md` and `evidence/fix-pr-ci-deferral-spec-validation.log`.
