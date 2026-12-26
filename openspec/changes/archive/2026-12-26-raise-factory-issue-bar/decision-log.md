## DECIDE-1: Verify prompt-only scenarios by inspection

- Step. Implement and verify.
- Question. How should the automated failure-test instruction apply to behaviors implemented entirely as prompt wording?
- Requirement. The approved test plan and repository rules prohibit tests of static prompts. The fixed checklist prescribes inspection for those behaviors and automated tests for script paths.
- Decision. Inspect each prompt-only scenario against its callers and record the row-specific inspection. Exercise executable failure branches with targeted tests. No static-text test, live agent trial, or acceptance exercise was added.
- Alternatives. Assert on prompt text, or run agent acceptance against the new prompts.
- Rationale. Both alternatives conflict with the approved verification boundary. Individual prompt inspections are recorded in `evidence/CHECK-1-inspection.md` through `evidence/CHECK-17-inspection.md`, and the code losses and edits are exercised in `evidence/CHECK-26.log`.
- If wrong. The prompt rows would need different approved evidence, and an agent regression could escape inspection until the planned post-change observation.

## DECIDE-2: Preserve legacy plans without a numeric acceptance total

- Step. Implement acceptance retest gating.
- Question. How should the fix gate a retest when an older envelope has authorized effects but no numeric total?
- Requirement. Retest notes may contain only work the next round can run. The existing tester follows the envelope's authorized effects if it has no total and permits zero live runs if outside effects are forbidden.
- Decision. Use the same authorized-effects fallback in the fix as in the tester and use the recorded count when an explicit total exists.
- Alternatives. Treat an absent total as zero in the fix regardless of the envelope, or treat it as unlimited regardless of the authorized effects.
- Rationale. Keeping the two readers aligned preserves the approved envelope and prevents a retest note that the next round cannot honor. See `evidence/CHECK-10-inspection.md`.
- If wrong. A runnable older-plan retest could be omitted, or a forbidden retest could cause another empty round.

## DECIDE-3: Use the ranking’s required-item coverage when refusing removals

- Step. Implement page-edit removals.
- Question. When does another item or line cover a required record?
- Requirement. The script must refuse removal when nothing else covers the required item or live line. Existing ranking placement defines coverage by a representation that contains the required record’s sources. A live line can cover a list-tier record.
- Decision. Use complete record coverage, including permitted remaining ranked or Factory items and eligible live lines. Preserve the separate unconditional guards for failures and open disputes.
- Alternatives. Count an overlapping source as sufficient, or reject every edit that removes a required source even when it is represented elsewhere.
- Rationale. The existing checker would restore an uncovered record if only fragments survived. The adopted rule permits redundant edits without invalidating the required page. See `evidence/CHECK-24.log`.
- If wrong. A required item could be silently recreated or a legitimate removal could be refused.

## DECIDE-4: Accept the page review's wording for required items

- Step. Audit.
- Question. Does `review-page.md` satisfy the design when it says to correct required items and lines in place and preserve their coverage, without saying they cannot be removed?
- Requirement. Design section 6 says the page review is told that whatever else `review/required.json` lists cannot be removed, only corrected, so it does not send edits the script must skip.
- Decision. Accept the wording. It is not an audit finding.
- Alternatives. Require the prompt to state that those items and lines cannot be removed.
- Rationale. "Correct ... in place, preserving the required coverage" tells the agent not to drop a required record. The script still permits a removal when something else covers the record, so this wording matches it.
- If wrong. The page review may remove a required item, and the page would then carry a `factory:placed` item for the refused edit.

## DECIDE-5: Replaying the same page edits repeats refusal details

- Step. Acceptance exploration, round 1, exploration step 4.
- Question. If the same page-edit result is submitted again, should the placement item keep one copy of each refused edit or record both attempts?
- Requirement. The page item names edits the script skipped, but the approved artifacts do not define retry idempotency or whether repeated identical submissions count as one request or two.
- Reading tested. Repeating an identical `apply-page-edits` operation left one `factory:placed` item and appended duplicate lines for the same two refused removals. Evidence: `acceptance-commands/round-1/page-error-and-replay-retry.txt`.
- Alternatives. Keep one copy of each identical refusal across retries, or preserve one note for each actual attempt.
- Rationale. The recorded page data describes two executions, but duplicate lines can make one repeated request look like two distinct refused edits. The acceptance envelope permits local repetitions and supplies no retry policy.
- What breaks if wrong. A deduplicating interpretation can hide a repeated attempt; a per-attempt interpretation can add duplicate review noise after an automatic replay.
