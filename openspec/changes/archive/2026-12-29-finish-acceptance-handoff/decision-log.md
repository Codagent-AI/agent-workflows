## DECIDE-1: Implementation verification — CI script clock

- Step: Implement and verify CHECK-5.
- Question: How should the no-checks case be verified without waiting in real time?
- Requirement: INTEG-1 allows the no-checks effect and report to be checked through the called functions and the script to be run with an immediately settled result when its clock cannot be controlled.
- Decision: Use the existing controlled clock at the library boundary and exercise the script with an immediately passing check.
- Alternatives: Expose a script clock input or wait for the real no-checks cutoff.
- Rationale: The script has no external clock seam. The approved fallback covers the decision and the script's output and report wiring without adding an input or changing the wait. See `ci-script-clock-inspection.md` and `bun-tests.log` in the evidence directory.
- If wrong: The split would miss a path that prefixes or emits the statement only for CI with checks. The script applies both writes unconditionally to the same computed effect.

## DECIDE-2: Implementation verification — Shared round CI schema

- Step: Maintain the workflow schemas after lint.
- Question: Where should acceptance and feedback declare the required CI effect?
- Requirement: Both waits must require the effect. The pack forbids duplicate YAML blocks above its lint threshold.
- Decision: Use one round CI output schema with the existing acceptance status enum for both waits. The feedback node now validates the same status values the shared script can emit.
- Alternatives: Reorder duplicated schemas or keep a looser status type in a second schema.
- Rationale: Both nodes run the same script. Its only supported statuses are already in the acceptance enum. The duplicate inline declarations failed the check in `lint-inline-schema.log`.
- If wrong: A retest stub or substitute emitting a status outside the script's supported set would now fail schema validation.

## DECIDE-3: Audit — Confirmed external CI failures and the findings file
- Step: Audit of finish-acceptance-handoff.
- Question: The handoff prompt no longer says a confirmed external CI failure is reported "rather than a defect". Is that an acceptable rewording?
- Requirement: The proposal keeps what makes a round ready unchanged. The design lists the handoff prompt edits, and removing this distinction is not one of them.
- Decision: No. It is an unrequested behavior change. The phrase should be restored.
- Alternatives: Accept "report a confirmed external failure as a blocker" as enough to keep it out of the findings.
- Rationale: The sentence before it says to add attributable failures to the findings. The removed phrase was what told the tester not to do the same for external ones.
- If wrong: One phrase is restored that changes nothing.

## DECIDE-4: Audit — Tested revision diagnostic for a tester that tested nothing
- Step: Audit of finish-acceptance-handoff.
- Question: When the status is missing or malformed, the check says the tested revision "must end with a full 40-character commit SHA" and gives no NOT_READY exception. Is that compliant?
- Requirement: The tested revision is not required when the status is NOT_READY, and the tester records as tested only a commit it tested.
- Decision: Keep the check's condition as designed, but the message should say the file is not needed when the tester writes NOT_READY without having tested a commit.
- Alternatives: Leave the wording and rely on the finishing prompt's "record only what you tested".
- Rationale: The resumed tester is told to correct every listed problem, so a tester with nothing tested gets conflicting instructions that favor naming the current head.
- If wrong: The diagnostic is one clause longer than needed.

## DECIDE-5: Acceptance round 1 — ACCEPT-1 malformed evidence directory

- Step: Acceptance repair after round 1.
- Question: Should a directory enumeration error stop recovery or be included with the round's evidence problems?
- Requirement: The completeness check reports missing handoff files and faulty evidence and exits successfully so the tester can finish once.
- Decision: Fixed in `774ad03`. The shared reader now reports an unreadable or malformed evidence root by path, continues with the other roots, and includes that diagnostic in every affected round. Optional roots that are absent still produce no problem.
- Alternatives: Catch the entire evidence scan in the handoff check, or add a separate reader for recovery.
- Rationale: Recovering at the directory boundary retains other valid evidence and the same diagnostics for the review page and tester. The unit assertions and real script test cover all three evidence roots and preserve the complete handoff path. This script integration exercises the failure directly with a scratch artifacts folder, while the existing dry runs cover dispatch to the tester. A live run would require effects outside the approved envelope. See `evidence/acceptance-r1-regressions.log` and `evidence/acceptance-r1-inspection.md`.
- If wrong: A root diagnostic could be repeated across rounds when only one round needs it, or reader errors could be missed. Individual record problems remain filtered by round.

## DECIDE-6: Acceptance round 1 — ACCEPT-2 confirmed conflict without filenames

- Step: Acceptance repair after round 1.
- Question: Where should the confirmed conflict be reported when the local checkout cannot list the files?
- Requirement: The statement and report together explain why a conflicting PR with no checks holds back the round, while finalize keeps its existing reporting behavior.
- Decision: Fixed in `774ad03`. The round-only CI statement names a confirmed base conflict directly, including when files cannot be listed. It appears in both the returned effect and the report's first line.
- Alternatives: Add a fallback conflict section to the shared report renderer, or leave the generic statement and rely on a filename list.
- Rationale: The forge already provides the conflict state and the local filename list is optional. The targeted statement preserves the shared report renderer and any details it can supply for other blockers. Both a CI-effect unit case and a fake-forge wait-ci script regression passed. The script integration covers the actual output and report without contacting a PR. See `evidence/acceptance-r1-regressions.log` and `evidence/acceptance-r1-inspection.md`.
- If wrong: The first line could obscure other simultaneous causes. The report still includes their failed-check and blocking-review sections when present.

## DECIDE-7: Acceptance round 2 — ACCEPT-3 simultaneous CI blockers

- Step: Acceptance repair after round 2.
- Question: How should the round expose a confirmed conflict when another CI blocker exists and the local checkout cannot enumerate conflicted files?
- Requirement: The statement and report together identify the causes that apply. Finalize's reporting stays as approved.
- Decision: Fixed in `9ace6d6`. For a confirmed conflict, the round effect names that conflict and any failed checks or blocking reviews as confirmed categories. It is returned to the tester and written as the first line of the report. The existing report body supplies any individual checks, logs, reviews, and filenames.
- Alternatives: Add a fallback section to the shared report renderer, or add a round-only fallback section for unavailable filenames.
- Rationale: The merge state already confirms a conflict independently of local filenames. Naming confirmed causes in the effect preserves the shared renderer and makes them visible to both testers and report readers. Unit tests cover a conflict combined with each other blocker. The added fake-forge script case covers the actual wait output and report for a failed build with a conflict and no local base object. This script integration is the practical regression for both workflow callers. No live integration run is needed or authorized. See `evidence/acceptance-r2-regressions.log` and `evidence/acceptance-r2-inspection.md`.
- If wrong: A missing category in the round effect could leave testers fixing only one blocker before the retest. The regression asserts that the conflict and failed check are both confirmed and that the report still includes the build and its log.
