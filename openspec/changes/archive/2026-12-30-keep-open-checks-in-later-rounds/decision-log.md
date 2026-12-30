## DECIDE-1: Implement — verification for prompt-driven failure cases

- Step: implement and verify.
- Question: How should the spec's failure cases be verified when their new rules are tester instructions?
- Requirement: Preserve the approved prompt-only design, the repository ban on static-content tests, and the planned checks. Run automated tests for executable behavior and leave acceptance to the independent tester.
- Decision: Use the checklist's source inspections for the new instructions and the dry-run fixture for journey data wiring. Use existing executable tests for the gate and fix-progress failure branches. No planned check was replaced.
- Alternatives: Assert prompt words in automated tests, add a new executable gate, or run acceptance during implementation.
- Rationale: The approved test plan identifies the wiring as the executable change. The inspection records retain what the prompts require without asserting agent compliance. See `keep-open-check-4-inspection.md`, `keep-open-check-5-inspection.md`, and `keep-open-check-7-inspection.md`.
- If wrong: An instruction can read correctly but still be missed by a tester. The independent acceptance step and later runs provide the evidence for actual tester behavior.

## DECIDE-2: Audit — open check first caught at the handoff

- Step: audit the implementation.
- Question: Must an unexplained open required check that the tester first catches at the handoff also go into `acceptance-findings.md`, or is it enough that the test step records it?
- Requirement: `acceptance-rounds`, scenario "Check left open without an accepted reason" (when rounds remain, the fix step learns of the open check). Design, "Failure behavior" (the open check has to be in the findings file).
- Decision: It must reach the findings file from either step. Reported as an audit finding against `acceptance-handoff.md`.
- Alternatives: Read the design's test-step bullet as the only place that records it, and rely on the resumed session remembering that rule at the handoff.
- Rationale: The handoff's own rule puts the check's name only in `reason`. The fix step reads the findings file and the one-line status, not the reason. Test-plan case 5 asks how the next round learns of the check at the handoff too.
- If wrong: One sentence in the handoff instructions is redundant.

## DECIDE-3: Acceptance round 1 — readiness when an older plan assigns a suite directly

- Step and round: acceptance preparation, ordinary round 1.
- Question: Does a direct suite assignment that the tester must skip count as an open required check for readiness?
- Requirement: The older-plan scenario says to skip and log the direct suite run. The ordinary readiness requirement allows only two reasons for leaving an applicable required check open.
- Reading tested: Treat the explicit Out of scope instruction in `factory-workflows/archon/.shared/commands/acceptance-test.md:318–323` as excluding this assignment from required acceptance work. The simulated round may still be ready once it logs the omission.
- Alternative: Read the broad instruction at lines 111–114 literally and carry the skipped suite as an open required check. Lines 139–144 would then deny readiness, because the two accepted reasons do not mention this case.
- Rationale: The specific rule says to skip a direct suite assignment and assigns this validation to implementation and CI. It does not explicitly say whether the skipped item becomes an open check for gate purposes. The paper comparison is in `exploration-log.md`, P7.
- If wrong: A legacy plan could leave an ordinary round blocked by a check that its tester is forbidden to make.
