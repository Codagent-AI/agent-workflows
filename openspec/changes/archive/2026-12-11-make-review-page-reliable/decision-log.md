## DECIDE-1: Preserve valid response data when a logged code is invalid

- Step. Validate and save checked feedback responses.
- Question. Should one unknown `logged` code discard the entire response item or only that code?
- Requirement. The response check reports unknown log codes, and completed checked work closes its original item. A spec-change response closes the original item only if it names a valid dispute.
- Decision. Drop unknown log codes and report the validation failure while preserving the recognized item, status and any valid log codes.
- Alternatives. Discard the whole entry or trust the submitted log code.
- Rationale. This keeps valid checked work usable without closing an unrelated item. The three-page tests in `evidence/check-4.log` check the sanitized response and the following page.
- What breaks if wrong. Discarding the whole entry can reopen completed work. Trusting the invalid code can close an unrelated entry or hide a request that still needs a spec-change dispute.

## DECIDE-2: Keep answered findings closed when their linked code changes

- Step. Replace closure checks that depended on an item's fingerprint.
- Question. Should restoring or editing linked code reopen a previously accepted page-review finding?
- Requirement. The closure design reads fingerprints only for failures. It retains a finding's basis for validating a finding with an unavailable link.
- Decision. Keep accepted findings closed when their links change. Continue preserving the basis and original target for unresolved findings.
- Alternatives. Treat a change in linked code like a new failed step and reopen the finding.
- Rationale. Source identity still distinguishes a new concern, and link maintenance alone does not become a new reviewer request. The link restoration case is recorded in `evidence/check-37.log`.
- What breaks if wrong. A concern the reviewer already handled comes back after unrelated code movement, or an unresolved finding loses its source reference.

## DECIDE-3: Open screenshots in the viewer on answered pages

- Step. Verify evidence presentation for published and previously answered pages.
- Question. Should an answered page link straight to the screenshot file or use the screenshot viewer?
- Requirement. Every screenshot opens in the viewer, whose controls traverse all screenshots including picks.
- Decision. Keep the viewer available after submission and display stored comments read-only.
- Alternatives. Keep the previous raw-file link on an answered page.
- Rationale. The viewer preserves fit, navigation and the recorded outcome without changing the saved answer. The answered-page component tests are recorded in `evidence/check-44.log`.
- What breaks if wrong. Opening an old page loses the screenshot sequence and outcome links, or accidentally allows editing saved comments.

## DECIDE-4: Use acceptance records for published Retest journeys

- Step. Build the Late commit section and the next round's Retest input.
- Question. Should a legacy plan reference that passes ranking validation be enough to show a journey or offer Retest?
- Requirement. The ranking validator recognizes the legacy plan reference, while the published list and retest work come from acceptance rounds that exercised the journey.
- Decision. Keep the validator exception. Publish and rerun only journeys with a saved acceptance record, taking their titles from that record.
- Alternatives. Reject all legacy references at ranking time or offer Retest using a plan reference without a recorded journey.
- Rationale. The page can offer a reproducible rerun when the run has the recorded steps. See `evidence/check-22.log` and `evidence/check-23.log`.
- What breaks if wrong. A valid legacy rank can fail unnecessarily, or a page can promise a Retest the round has no instructions to perform.

## DECIDE-5: Evaluate checked responses together for shared questions

- Step. Apply the before-PR review fix for checked responses on the next page.
- Question. How do competing response statuses affect sources covered by one shared question?
- Requirement. A response to a shared question covers every source sharing it. A source with a separate question is settled by its own response.
- Decision. Evaluate the responses to a shared question together for every source it covers. A completed response for one source cannot close the group while another response leaves work open. Responses to separate questions remain independent.
- Alternatives. Let each directly named response override the shared responses, or let the last response win.
- Rationale. The former rule could hide work the implementor declined. The mixed-response and separate-question unit cases document the current rule in `evidence/review-fix-response-unit.log`, and the post-acceptance cases reran it in `evidence/post-acceptance-review-recheck.log`.
- What breaks if wrong. A shared item can disappear even though part of its work remains open, or completion of a separate question can be made to depend on unrelated work.

## DECIDE-6: Audit: unknown option ids close like other asked-for work

- Step. Audit of the checked-response closure against review-response.
- Question. Should an answer whose option id the page never offered, which the run counts as work, close its item when the round's response says the work was done?
- Requirement. "Asked-for work keeps an item open until it is done" and "The run reads what each answer asks from its page" (an unoffered id counts as work). Test plan INTEG-1 lists "an option id the page never offered counts as work".
- Decision. Yes. Counting it as work means a complete response (fixed, settled, no-change, unchanged) closes it; `sourceClosed` in `review-closure.ts` returning false for any unknown option contradicts this, and `INTEG-1` asserting DECIDE-5 stays open under a `fixed` response encodes the contradiction. Reported as a finding, not accepted.
- Alternatives. Treat an unknown id as permanently open until the reviewer re-answers; reject it at the server.
- Rationale. The definition gives one rule for work (open until done) and no exception for unfamiliar ids.
- What breaks if wrong. A tampered or stale id would leave an item that was completed showing on every later page, or the run would silently close items on an answer it cannot read.

## DECIDE-7: Audit: base-only commits are never late commits, even when the base refresh fails

- Step. Audit of "unreachable remote" case in CHECK-21.
- Question. Does the spec allow base-only history to appear as a Late commit when the base cannot be refreshed?
- Requirement. change-review / review-handoff: base branch's own commits are not listed as late commits; no exception is stated.
- Decision. No exception is approved. `review-page.test.ts` asserting `[pushed, baseWork]` for the unreachable-remote case is a deviation and is reported as a finding. Adding the exception needs the user's decision.
- Alternatives. Accept the degradation as safe-side behavior.
- Rationale. Changing an approved requirement is not within this audit.
- What breaks if wrong. Reviewers see unrelated base commits as unread late work and are offered Retest for them.

## DECIDE-8: Carry factory notes separately from the filing choice

- Step. Resolve the audit finding about feedback with a factory note.
- Question. What should happen to a written factory note when File issue is left unchecked?
- Requirement. Written notes can start a feedback round, and a factory issue requires an explicit File issue choice.
- Decision. Send an unchecked card's written note as feedback without an issue request. A checked card includes its note with the filing choice. Merge continues to send only selected filing choices.
- Alternatives. Require File issue to send a note or automatically file an issue when a factory note is written.
- Rationale. The page exposes a note separately from the public filing choice. The checked and unchecked cases are in `evidence/resolve-check-14.log`.
- What breaks if wrong. Feedback could be lost, or a note could cause publication of an issue the reviewer did not select.

## DECIDE-9: Use recorded base provenance when remote refresh fails

- Step. Resolve the audit finding about base-only commits appearing in Late commits.
- Question. How should range calculation recover when the saved remote-tracking tip predates a merge?
- Requirement. Base-only commits are excluded and genuine PR-head imports and merge conflict resolutions stay eligible.
- Decision. Save the forge's base SHA with the pull request, and recognize the named local base only when its tip is one of the merge parents in the range. Retain the existing fetched and explicitly recorded merge targets.
- Alternatives. Trust any local base tip, interpret the merge subject as provenance, or suppress all imported side commits.
- Rationale. Recorded SHAs and actual merge parents provide evidence about ancestry without hiding PR imports based on wording. The stale-remote cases are in `evidence/resolve-check-21.log`.
- What breaks if wrong. Base work could appear for review and retest, or genuine product fixes could be hidden.


## DECIDE-10: Step 0 — Acceptance round 1 — authorization of factory-card public issue target

- **Question:** Does the live review page’s factory-card issue action target a repository authorized by the testing envelope?
- **Requirement:** Public writes must remain in the designated trial repository; do not create issues in agent-workflows.
- **Reading tested:** The card said “File issue (public, in Codagent-AI/agent-workflows)”; the envelope authorized the public trial repository and trial PR.
- **Alternatives:** Treat this as an incidental test affordance or interpret the visible target as authorized.
- **Rationale:** The UI explicitly named a different repository. I selected it in error while submitting mixed feedback; issue #117 was created and immediately closed. No further issue action was taken.
- **What breaks if wrong:** A tester may create public effects outside the sandbox; alternatively, intended target policy is unclear. Leave the product/scope decision to human review.
- **Evidence:** `acceptance-screenshots/round-1/round-one-selected-answers.png`; `acceptance-commands/round-1/close-out-of-scope-factory-issue.txt`; `acceptance-commands/round-1/verify-trial-cleanup.txt`.

## DECIDE-11: Acceptance round 1 — ACCEPT-1 PR links depend on the trial setting

- Step. Triage the published pull request description from acceptance round 1.
- Question. Was the trial exercising the linked-description case, and does the pull request description also need direct run-log links?
- Requirement. The “Archon's address is a setting” requirement in `openspec/specs/pack-settings-and-run-files/spec.md` requires a round page link when `archon_url` is set and a plain run reference when it is empty. The review-page requirements place the decision and dispute links on the page. The approved change does not define a direct run-log link or destination in the PR description.
- Decision. Treat the missing review-page link as an acceptance setup mismatch. Keep the empty-setting behavior and retest publication with the reachable address of the authorized test Archon instance supplied as `archon_url`. Escalate any requirement for a direct run-log link in the PR body to the user for a destination and access decision.
- Alternatives. Verify the PR link with the documented setting, infer an address on an unconfigured run, or add a direct link to run logs. The latter two would change behavior beyond the approved definition.
- Rationale. The tester reported an empty page-index address, so that trial exercised the run-reference case. The isolated description reproduction confirmed both setting branches in `evidence/acceptance-fix-1-description-setting.log`. No CI failure or base conflict was reported.
- What breaks if wrong. An inferred address may point to an unreachable or unintended server. A direct link to run logs in a public PR could expose operational details or lead readers to a destination they cannot access.


## DECIDE-12: Acceptance round 2 — configured-address live click-through unavailable

- Step. Retest ACCEPT-1's configured PR description and page log links.
- Question. Can the synthetic round URLs be opened at the authorized reviewer-reachable Archon service, with the published page linking to committed decision and dispute logs?
- Requirement. The retest reason asks for configured publication links; the plan authorizes one live trial, and that trial was already used in round 1.
- Reading tested. No reviewer-reachable Archon address was provided. The round 2 synthetic publication output is in `acceptance-commands/round-2/configured-pr-description.txt`; it contains URLs on the reserved `reviewer.example` host and does not establish reachability or page rendering.
- Alternatives. Start another live trial, guess an address, or stop at synthetic URL generation.
- Rationale. The test plan authorizes one live trial only, already consumed. A guessed endpoint could be unintended; the synthetic check is safe but does not satisfy live click-through.
- What breaks if wrong. The PR could link to pages or logs the reviewer cannot reach. This remains unconfirmed and is a limitation, not a product defect.

## DECIDE-13: Acceptance round 2 — ACCEPT-1 remaining verification

- Step. Triage the round 2 NOT_READY result.
- Question. Does the remaining ACCEPT-1 work require a product change or an authorized environment for reviewer navigation?
- Requirement. With `archon_url` configured, the PR description links to each numbered review page. The page links to the committed decision and dispute logs. The acceptance plan authorizes one live trial, which round 1 used.
- Decision. Keep the approved behavior and carry forward the navigation check in the retest handoff. Use the authorized isolated acceptance setup to exercise the page route and log links. Any claim about reachability for actual reviewers still needs a reviewer-reachable Archon endpoint. A direct run-log link in the PR body remains the separate scope decision recorded in round 1.
- Alternatives. Treat generated URLs as sufficient proof of navigation, use an isolated acceptance environment for navigation, or verify against a real reviewer-reachable instance if one is provided.
- Rationale. The round 2 findings report that configured publication produced numbered URLs with synthetic data. No new product defect, failed CI check, or base merge conflict was reported. Formatting and link generation are already supported by `evidence/acceptance-fix-1-description-setting.log`; neither that reproduction nor round 2 establishes deployment reachability.
- What breaks if wrong. A correct-looking URL can still lead to an unavailable review page or an inaccessible log. Marking live navigation verified would conceal that uncertainty.

## DECIDE-14: Keep ranked answer sources unique

- Step. Fix choice lookup ambiguity found by PR review.
- Question. Should saved answers identify the card separately or should ranking reject cards that share a source?
- Requirement. The run takes the selected option's kind and wording from the page the reviewer answered.
- Decision. Reject overlapping ranked sources. Fallback keeps the earlier valid card and places any remaining required source separately. Repeated failed steps still use existing failure merging.
- Alternatives. Carry a card identifier through saved answers and every source-mapping consumer, or merge arbitrary overlapping cards.
- Rationale. The source already identifies the question across closure, filing and requested-finding handling. Requiring a unique ranked source keeps that contract deterministic. The overlapping-source and repeated-failure cases passed in `evidence/fix-pr-review-regressions.log`.
- What breaks if wrong. The server can show the wrong wording to the implementor or reject a work answer as no-work. Arbitrarily merging cards could also change which sources an answer covers.

## DECIDE-15: Distinguish freshly numbered handoffs from historical log reads

- Step. Fix an older dispute entry overwriting the current decision mapping.
- Question. When the same review finding appears under two log codes, which operation can replace its current code?
- Requirement. The current logged code links a reviewer work answer to the finding requested for verification.
- Decision. A newly assigned handoff code can replace the mapping. Reading a previously numbered log only fills a missing mapping.
- Alternatives. Always keep the first code or always use the last code read across both logs.
- Rationale. A finding can legitimately move from a dispute to a decision, and the two files have independent numbering. The accepted-decline and concurrent dispute case passed in `evidence/fix-pr-review-regressions.log`.
- What breaks if wrong. A later request on the visible decision can fail to reach its code review because review state still points to a historical dispute.

## DECIDE-16: Retain the clarified specs and use the open-source inventory for ranking

- Step. Apply round 1 feedback in the archived change.
- Question. Should the next round change the live spec wording from finalize, or clarify how ranking uses the existing closure rules?
- Requirement. Closed decisions and disputes stay closed. Late commits still have to qualify under the review-handoff rules. The rule for a factory item already shown still applies when an answer omits item choices.
- Decision. Keep the live change-review and review-response wording from finalize. Rank and repair only decision and dispute sources listed in `review/required.json`. Record the accepted wording in the checked response under its saved note.
- Alternatives. Revert the clarifications or ask the ranker to infer which entries are open from the full logs.
- Rationale. The revised wording describes the shipped behavior. The workflow builds the open-source inventory before ranking, while the logs retain historical entries for context. The checked response carries the decision code as specified by the archived review handoff.
- What breaks if wrong. Closed log entries could return as concerns or invalid `leftOff` entries, or the live spec could imply that base-only commits and already shown factory items always need new review.

## DECIDE-17: Join required records that share a ranked source

- Step. Address PR review of deterministic ranking placement.
- Question. How should placement cover both a stored promoted finding and the open decision or dispute that the finding still represents?
- Requirement. The ranking must cover every required record at its minimum tier and must identify a unique ranked item for each source used to look up saved answers.
- Decision. When a required record spans overlapping cards, place the records together at the highest applicable tier. Keep the combined sources, types, details, links and questions. Keep factory coverage eligible when it can cover the full requirement without duplicating ranked sources.
- Alternatives. Allow the two cards to share an answer source, omit either requirement, or require ranked placement to cover both together.
- Rationale. One ranked card satisfies the independent coverage and answer-lookup checks. A factory stand-in that only covers the decision would otherwise compete for the same source. The grouped fallback regression is in `evidence/fix-pr-overlapping-ranking-final.log`.
- What breaks if wrong. After promoting a factory stand-in for an open decision, the next round's fallback can fail with a duplicate-source error before it publishes the page.

## DECIDE-18: Keep unique sources on a partially overlapping candidate

- Step. Address PR review of fallback candidate retention.
- Question. How should fallback preserve an authored concern when only some sources duplicate a higher-ranked card?
- Requirement. Placement retains legal ranking content and keeps saved answers unambiguous.
- Decision. Keep the shared source on the first ranked card. Retain the later card's unique sources, wording and applicable questions, dropping an explicitly scoped question when its source stayed on the first card. Cards with no unique ordinary source remain subject to deduplication.
- Alternatives. Drop the entire later card or combine all overlapping authored cards into one question group.
- Rationale. A later card may be the sole record of an optional concern and can keep its own question. The overlapping candidate regression is in `evidence/fix-pr-overlapping-ranking-final.log`.
- What breaks if wrong. A low-severity unlogged review finding grouped with a duplicate decision can vanish from the fallback page, or its answer can be applied to the earlier decision.

## DECIDE-19: Type a retained concern when its original type belonged to a removed source

- Step. Address finalize review of ranking fallback.
- Question. What type should a retained optional concern have when removing its duplicate source leaves no applicable authored or required type?
- Requirement. Each ranked item has one or more valid types, and the script fills the types of the records the item covers.
- Decision. Use New finding for the retained concern when no type remains after dropping types owned by removed sources and restoring the types of the records still covered.
- Alternatives. Leave the removed record's type on the card or drop the remaining concern.
- Rationale. The optional concern retains its own text and question without appearing to represent the removed record. See `evidence/finalize-review-ranking-unit-final.log`, “fallback keeps a new concern when its only type belonged to a removed source.”
- What breaks if wrong. An unlogged finding grouped with a decision may be labeled too generally as New finding, even when the author intended a more specific type and supplied it only for the combined card.
