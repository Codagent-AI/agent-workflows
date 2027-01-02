## DECIDE-1: Implementation verification for instruction-only changes

- Step: Implement the approved acceptance evidence change.
- Question: How should the general request for executable failure-mode tests apply when all changed behavior is agent instruction text?
- Requirement: The approved test plan specifies no new automated tests, repository instructions prohibit testing static content, and the implementation step reserves acceptance replays for the independent tester.
- Decision: Use the checklist's planned file inspections for the instruction scenarios and run the existing automated pack checks. No approved requirement changes.
- Alternatives: Add prompt-content assertions or run acceptance replays during implementation.
- Rationale: Content assertions violate the repository rule and cannot show how an agent follows the instructions. Acceptance replays belong to the later acceptance step. The inspected scope is recorded in `CHECK-12-inspection.md`.
- If wrong: Instruction-following failures could remain undiscovered until independent acceptance. The inspection evidence establishes what the instructions require.

## DECIDE-2: Audit: is implicit wording enough to make a seen answer an accepted reason

- Step: Audit of the implementation of tighten-acceptance-evidence.
- Question: The tester prompt says a check with a seen answer is "neither impediments nor findings on their own", but never calls it an accepted reason or says it does not hold back readiness. Does that meet the requirement?
- Requirement: "A check whose answer was seen first counts as not made" and "An unexplained open check keeps an ordinary round from being ready"; design, `acceptance-test.md`, Required checks row.
- Decision: No. Reported as a finding: the passage should name a seen answer as an accepted reason and keep the statement that neither case holds back readiness.
- Alternatives: Accept the wording and rely on the tester to infer it from "open for an accepted reason above".
- Rationale: The design says the seen answer joins the accepted reasons in the passages that list them. The readiness rule depends on that list, and the edit also removed the earlier "does not hold back readiness on its own".
- If wrong: One or two sentences are added that the tester did not need.

## DECIDE-3: Audit: rules removed or left unscoped by the instruction edits

- Step: Audit of the implementation of tighten-acceptance-evidence.
- Question: Are the dropped "in full" for the test plan, the dropped guidance on wrong predictions, and the unscoped "Open full step output only for steps that failed or fell back" acceptable?
- Requirement: "The tester reads in full what its checks depend on"; "Problems inside a trial's own run are recorded"; checklist CHECK-12 (earlier rules are preserved); design, Goals and the `acceptance-test.md` table.
- Decision: No. The test plan stays a full read. The guidance that a wrong prediction means one of the model or the system is wrong stays, with its examples of specifics. The limit on step output applies only to the look for problems inside a run, after any check that runs a workflow, and does not stop a check from reading a passing step.
- Alternatives: Treat the removals as approved tightening of a long prompt, and read "only" as scoped by its paragraph.
- Rationale: No approved document asks for these removals. The spec says "After a check runs a workflow", and the design limits the full-output rule to the problem review.
- If wrong: The prompt keeps a few more words than needed.

## DECIDE-4: Review finding REVIEW-1, before the pull request: Fixed unaided check can reach READY without a retest

- Question: Must this finding be fixed before the change is accepted? (factory-workflows/archon/.shared/commands/acceptance-test.md:146, medium quality)
- Requirement: the quality review instructions.
- Step: before the pull request review handoff.
- Decision: Declined to fix: The approved spec makes early exposure an accepted reason for an unmade unaided check in any ordinary round, including a round that retests a fix. The log and handoff must disclose the missing verification, and any defect still known to remain blocks readiness. Making the unverified retest itself block readiness would add an exception the approved spec does not contain. The reviewer accepted it.
- Alternatives: fix or leave the finding open.
- What breaks if wrong: Precondition: an unaided required check fails in one round, the fix step changes the product, and the next ordinary round must retest it. Trace: later rounds are told to start from the earlier exploration logs and findings (line 134). These hold the comparison with the real result, including expected versus observed in the finding. Lines 108-109 then make the tester count the retest as not made because it saw the answer first. Lines 146-148 treat that as an accepted reason that does not hold back readiness, and lines 150-151 and acceptance-handoff.md allow READY. Failure: a fix for a known defect can reach human acceptance as READY without being re-verified. The new exception does not distinguish this from a check that never found anything.
- Rationale: suggested fix: Limit the exception to checks with no outstanding failure, for example: "An unaided check whose answer was seen first is an accepted reason only when no earlier round recorded a finding from it and no later change requires it to be made again. Otherwise make it in a clean session where the plan authorizes one (see agent-checks.md), or leave the round not ready and record what a person must verify." Apply the same condition in the readiness rule in acceptance-handoff.md.; fixer declined: The approved spec makes early exposure an accepted reason for an unmade unaided check in any ordinary round, including a round that retests a fix. The log and handoff must disclose the missing verification, and any defect still known to remain blocks readiness. Making the unverified retest itself block readiness would add an exception the approved spec does not contain.; reviewer accepted: The approved spec supports the decline. It says an answer seen first counts the check as not made, and that this alone SHALL NOT keep an ordinary round from being ready, with no exception for a round retesting a fix. The design records not holding the round back as a deliberate trade-off. The log and handoff must name the unmade check and where the answer was seen, so the person can see the missing verification. My suggested fix would change approved behavior. A residual risk remains: a fix for a failed unaided check can reach a READY handoff without being re-verified. The design's reason for the trade-off (the check changes no code) does not address that case, so it would be a matter for a later spec change rather than a defect in this implementation.. Result: review/before-pr.md

## DECIDE-5: Acceptance round 1 — earlier evidence for a reopened unaided check

- Step and round: independent acceptance, ordinary round 1.
- Question: When a previously completed unaided check reopens and the answer still applies, how should the next tester read its prior evidence without seeing the answer?
- Requirement: the acceptance-rounds delta requires a saved unaided result first and asks later rounds to revisit open checks. Its explicit next-round scenario starts with an early-seen result that had been omitted from the earlier log and handoff.
- Reading tested: compared the reporting and later-round instructions across tester lines 104–109, 134–139 and 243–250, and the handoff at lines 39–49. See the additional exploration entry in `exploration-log.md`.
- Alternatives: delay prior answer-bearing evidence when the check reopens, use a clean replay where authorized, or apply the ordinary early-exposure limitation if exposure occurs.
- Rationale: the earlier log is needed for scope and may also carry the earlier successful comparison. The approved documents do not specify a method for this combination.
- What breaks if wrong: a runnable reopened check can count as unmade after its previous answer reaches the tester. No live or agent replay of this combination was authorized.
