## DECIDE-1: Implement the skip count in the Markdown renderer

- Step: Implement `report-skipped-ci-checks`.
- Question: Where should the pack distinguish skipped checks from other green checks?
- Requirement: Show the count and a separate section using the forge's `skipped` detail. Preserve the structured result and the wait and finalize verdicts.
- Decision: Partition the renderer's entries by exact `detail === 'skipped'`. Render the skipped section after Passing Checks and keep the existing check-line format. Append the count for any verdict when the skipped section is populated.
- Alternatives: Reclassify checks in the wait, infer skips from job names, or add the count only to passed reports.
- Rationale: The renderer sees the native result through `detail` and has all the information needed for the report. The approved design preserves the wait's green classification and calls for the count regardless of the verdict. See `evidence/CHECK-1-before.log` for the original missing count, `evidence/CHECK-5.log` for the wait and finalize regression test, and `evidence/CHECK-6.log` for the report and structured output paths.
- What breaks if this is wrong: A changed classification can delay the wait or block finalize. A name-based or verdict-specific filter can miscount real skips or hide them from the report.

## DECIDE-2: Record the full-pack verification limit after audit

- Step: Resolve the CHECK-7 audit finding.
- Question: Which evidence supports CHECK-7 on the final renderer?
- Requirement: CHECK-7 calls for the full Bun suite, fixtures and lint. The audit follow-up authorizes one targeted run and excludes a whole-suite rerun.
- Decision: Run the renderer, CI wait, thread-posting and finalize test files on 813cb81 and leave CHECK-7 as `not verified` for the full-pack check.
- Alternatives: Keep the row verified using the earlier aggregate results, or rerun both full layers.
- Rationale: `evidence/CHECK-7-tier-2.log` predates the renderer refactor. `evidence/CHECK-7-audit-targeted.log` covers the affected code and the finalize fixer path on the final renderer. It does not cover the full-pack requirement.
- What breaks if this is wrong: An inaccurate verified status could conceal a regression in the parts of the pack outside the targeted run.
