## DECIDE-1: Implement — when post-edit placement runs

The review-handoff requirement calls for the ranking’s check and placing to run once more after edits. The approved design changes the live-line replacement and keeps the existing review flow.

I kept the existing single post-edit validation and placement pass, which invokes corrective placement when validation identifies a gap. I considered forcing placement for every valid edit batch. The existing pass already restores required items when needed, and forcing it on valid rankings would extend the approved code change and could alter valid rankings.

This reading rests on `check-16-inspection.md` and the ordered-edit and no-edit cases in `page-review-targeted.log`. If unconditional re-placement were intended, valid edited rankings would skip that extra normalization pass.

## DECIDE-2: Audit — is "explicitly" an acceptable reading of "on purpose"

Question: the implemented prompts let a comparison keep another branch when the approved definition makes it "explicitly". The specs, proposal and design say "on purpose". Are these the same rule?

Requirement: `change-implementation`, "Checks that compare with a branch use the target branch": "A check that the approved definition makes about another branch on purpose SHALL stay as defined." Design, "Target branch": a planned row that names another branch "without such a purpose" is run against the target branch.

Decision: no. Report it as a finding. The prompts should say "on purpose", as the definition does.

Alternatives: accept "explicitly" as a synonym.

Rationale: a test plan that copies "compare with `main`" from the repository's general instructions names `main` explicitly but not on purpose. Define does not know the run's target branch (proposal, "Out of Scope"), so this case can happen, and under "explicitly" the run compares with `main`, which is the #182 failure.

If wrong: an agent judging purpose could move a comparison that the definition did mean for another branch onto the target branch.

## DECIDE-3: Audit — does the missing-base stop need a test in this repository

Question: CHECK-3 includes a run with no resolved base stopping before implementation, and is verified by inspection only.

Requirement: proposal, "Assumptions"; design, "Risks / Trade-offs"; the audit rule that a described failure case needs a test.

Decision: no finding. The stop is Archon's handling of `$BASE_BRANCH`, not code this change adds. The test plan limits new tests to the page edit. Archon's source (`packages/workflows/src/workflow-variables.ts`, the `BASE_BRANCH` variable) was read and throws with guidance on setting a base.

Alternatives: require a pack test that runs a workflow with no base branch.

Rationale: such a test would test the engine, outside the approved coverage.

If wrong: an Archon change that stopped failing on an empty base would not be caught here, and a run would go on with a blank branch name in its prompts.

## DECIDE-4: Acceptance round 1 — when a valid edit batch must rerun placement

- Question. Does “the ranking's check and placing SHALL then run once more” require invoking full placement for a valid nonempty batch?
- Requirement. `specs/review-handoff/spec.md:6,20–22` requires the extra check and placement and illustrates recovery when a required item is absent. The approved design describes the field fallback and leaves the existing placement path in place.
- Reading tested. The current flow always checks a nonempty batch and calls corrective placement when the check fails. I observed an absent required item restored after edits and inspected the conditional at `.shared/lib/page-review.ts:125–130`. See `acceptance-commands/round-1/page-required-ranked.txt` and `page-mixed.txt` in that command directory.
- Alternatives. Require an unconditional full placement pass for valid edits too, or accept validation with conditional placement when correction is needed.
- Rationale. The testable missing-item scenario passed. The pre-existing placement condition is unchanged, and the more literal reading of “placing” would require extra normalization that the design does not call out. The intended reading remains for human review.
- If the existing reading is wrong, valid edited rankings skip any normalization available only through full placement. An unconditional pass could also normalize or change valid edits.

## DECIDE-5: Acceptance round 1 — initial browser preview startup

- Question. Why did the first browser session close before the local page loaded?
- Requirement. Capture and verify the rendered review lines at twice pixel density.
- Reading tested. The cause is unconfirmed. `acceptance-commands/round-1/page-browser.txt` reports “Protocol error (Target.setDiscoverTargets): Target closed” and “status: stopped”. Its adjacent record shows chrome-devtools-axi using the local MCP executable, a named session, a scratch profile path and a synthetic `file:` URL. No page observation came from that attempt.
- Alternatives and rationale. Browser/profile startup or CLI flags are plausible. There was no app output and no retained browser diagnostic identifying which. The second named session used an isolated profile and simpler launch flags, opened the page offline, reported device pixel ratio 2 and then stopped. See `acceptance-commands/round-1/page-browser-local.txt`.
- If this ruling is wrong, the initial command still gives no product evidence. The local retry supplies the required visual observation independently.
