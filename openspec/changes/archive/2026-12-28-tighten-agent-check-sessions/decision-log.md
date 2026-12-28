## DECIDE-1: Verify wording-only changes by checklist inspection

- Step: implement.
- Question: How should the instruction scenarios be verified when the implementation request asks for automated failure-mode tests?
- Requirement: The approved change modifies instructions and documentation only. The repository forbids tests of static content, the test plan names no integration or end-to-end tests, and the approved checklist explicitly calls for inspection.
- Decision: Complete the checklist's inspection rows as implementation evidence and run the existing pack checks. Leave independent acceptance to its own step.
- Alternatives: Add prompt-text assertions, drive a live agent through the scenarios, or leave the inspection rows without evidence.
- Rationale: Prompt assertions are forbidden and live agent sessions are outside the approved plan. Inspection checks the written failure paths directly. See evidence/check-22-inspection.md for the scope and cross-file review.
- What breaks if wrong: The evidence establishes what the instructions say. It cannot establish how reliably live agents follow them.

## DECIDE-2: Treat the removed and narrowed base rules as a gap

- Step: audit.
- Question: Are the rewritten sentences on an unavailable subject and on plan limits a valid consolidation of the base rules?
- Requirement: "An inconclusive agent check counts as not made" covers a subject that "was not available to the tested agent". The test plan asks to report any base rule that was lost and that the specs do not change.
- Decision: Report it, at low priority. The base sentence "If the plan's limits prevent a valid session, report the check as not made" has no equivalent in `.shared/agent-checks.md` when no session is run at all, and "hid what was being checked" is narrower than "was not available".
- Alternatives: Accept it because the callers' open-check and `not verified` rules cover most cases.
- Rationale: The specs change neither rule, and restoring the wording is small and stays inside the approved definition.
- What breaks if wrong: A small wording edit that was not needed.

## DECIDE-3: Read the two-attempt limit as per step

- Step: audit.
- Question: Does "Never make a third attempt" in `.shared/agent-checks.md` stop a later round from making an open check again?
- Requirement: "A badly run agent check is repeated once" says the step SHALL NOT run it a third time, and the scenario "Another finding starts a round" has the next round make the open check again.
- Decision: No finding. The sentence follows "repeat once before the step ends", and `acceptance-test.md` tells a later round to carry over checks that were not made.
- Alternatives: Require the guide to say the limit is per step.
- Rationale: The wording mirrors the spec's own sentence, and the later-round rule is explicit.
- What breaks if wrong: A later tester leaves a carried-over check unmade, and it shows as open on the review page.

## DECIDE-4: What confirms access when a skill-selection session ends at first choice

- Step and round: independent acceptance, round 1.
- Question: What constitutes sufficient confirmation that an agent could access a skill when its session ends as soon as it names a choice?
- Requirement: The acceptance-rounds spec makes an unavailable subject inconclusive even if the agent answers correctly. The shared guide also directs the tester to confirm access.
- Reading tested: The written guide requires confirmation of access and a verdict from the session record. It leaves the exact form of access confirmation open.
- Alternatives: Require confirmation within the session record, or allow independently observed session setup to establish availability alongside the record of the choice.
- Rationale: The base guide ties confirmation to the output, while the current guide does not specify what evidence suffices for a session stopped at first choice. No agent session is allowed in this round. See exploration-log.md, “Material difference versus harmless difference,” and the implementation session report.
- What breaks if wrong: The former reading can leave a well-run check open if the launcher omits visibility details. The latter can credit a lucky answer when observed setup failed to establish what the tested session could actually see.

## DECIDE-5: Treat private-data records as the approved exception to retention

- Step: PR fix.
- Question: How does the all-attempts retention rule apply after a record exposes private data?
- Requirement: The approved record requirement retains discarded attempts, and its private-data scenario excludes an exposed credential record. The approved design explicitly orders deletion of records exposing private data.
- Decision: State the existing exception in the living spec. Identify deleted attempts by a safe attempt identifier and discard reason, cite only retained evidence, and keep the handoff's existing path check.
- Alternatives: Leave the exception implicit, retain the sensitive record, or relax the handoff's path check.
- Rationale: The specific deletion rule governs sensitive records, while the general rule still protects every other record. An identifier accounts for the attempt without sending the handoff looking for a file that must be deleted. See evidence/check-5-fix-pr-reinspection.md and evidence/check-16-fix-pr-reinspection.md.
- What breaks if wrong: Retention could expose private data, or an otherwise ready round with an inconclusive check could fail its path check on a deliberately deleted record.

## DECIDE-6: Remove the planted-fault rule from the generic pack

- Step and round: review feedback, round 5.
- Question: Should the pack instruct testers to confirm a planted fault and permit a targeted check for that setup?
- Decision: The reviewer approved removing the rule and its exception because the pack must stay generic. The session-record scenarios now use a required question before a file edit.
- Alternatives: Keep the conditional rule or replace it with a broader setup rule. The reviewer chose removal without a substitute.
- Evidence: `evidence/feedback-round-5-scope.log` and `evidence/feedback-round-5-openspec-validate.log`.
