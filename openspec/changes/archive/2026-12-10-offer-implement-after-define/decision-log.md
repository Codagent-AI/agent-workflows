## DECIDE-1: Verify workflow instructions by inspection

- Step: Implement and verify.
- Question: How should the checklist's prompt-driven failure cases be verified when each failure mode is requested as a test and the repository prohibits tests of static content?
- Requirement: Keep the approved split between server logic and agent instructions, follow the checklist's inspection rows, and leave live acceptance to the independent tester.
- Decision: Use automated tests for server failure paths. Record targeted inspections of the prompt-driven refusal, cleanup and preflight branches, without testing prompt wording or simulating a user.
- Alternatives: Run acceptance here, test static text, or move prompt behavior into executable code to test it.
- Rationale: The approved test plan and repository rules exclude those alternatives. The inspections trace the required sequences and launch guards. See `evidence/check-04.log`, `evidence/check-14.md`, `evidence/check-15.md`, `evidence/check-19.md`, `evidence/check-20.md` and `evidence/check-21.md`.
- What breaks if wrong: Inspections cannot establish how a model will execute a prompt in a real session. The independent acceptance run covers that boundary.

## DECIDE-2: Resolve a default base with incomplete ref information

- Step: Implement launch preflight.
- Question: What should a change launch do if the symbolic remote HEAD or one of the default branch copies is missing?
- Requirement: Check only the ref that starts the run. Allow explicit existing branches or local bases, and select the most up-to-date default copy when it can be determined.
- Decision: Fall back to origin's symbolic HEAD when the local record is missing. For a default-branch base with one copy present, check that copy and use its corresponding launch arguments. If both copies are absent, report the missing base. Explicit existing implementation branches and explicit local bases can still be checked when the default branch is unknown.
- Alternatives: Require a local symbolic remote HEAD and both copies for all launches, or fall back to searching other branches.
- Rationale: This preserves the sole-source check and uses the available branch in a clone that lacks a local default branch or its tracking ref. See `evidence/check-20.md` and `evidence/check-22.md`.
- What breaks if wrong: A misidentified default could select a different commit or cause Archon to reject the requested start point.

Settled in review round 1. The reviewer kept the rule that launch uses the available copy of the default branch when only one exists, without another question.

## DECIDE-3: Audit: accept inspection evidence for prompt and skill failure cases

- Step: Audit the implementation.
- Question: Is it a finding that the failure and cleanup cases driven by the `approach-review` prompt and the `implement-on-archon` skill (rejected commit cleanup, failed switch or detach, stopped launch, missing change on the branch or base) have no test that triggers them?
- Requirement: The audit asks for a triggering test for each described failure case. `design.md` ("Non-Goals") excludes tests of prompt or skill text, and `test-plan.md` ("Coverage Strategy") assigns this behavior to the live acceptance pass.
- Decision: Not a finding. These rows are judged on source inspection here, and their live behavior is left to acceptance. Server-side failure cases still need tests.
- Alternatives: Report every prompt-driven failure row as untested, or require tests that read prompt text or script an agent.
- Rationale: The approved definition and the repository rules exclude such tests, so requiring them would change an approved requirement.
- What breaks if wrong: A model could mishandle one of these failure paths without any check catching it, unless the acceptance pass exercises that path.

## DECIDE-4: Acceptance round 1 — launch server startup refusal

- **Question:** Which process owned the listener on `127.0.0.1:3090` that refused the first synthetic launch preflight?
- **Requirement:** The approved test envelope says to configure the throwaway project with `review_page: false` so launch skips the `serve` skill. This attempt used an incorrectly named/top-level setting, then the per-run `review_page=false` substitute on retry.
- **Reading tested:** The retained Claude response said the server at port 3090 “serves another Archon home” and refused startup. It did not identify the process or its owner.
- **Alternatives:** A pre-existing server for another home; or another local process not related to this acceptance run. I did not inspect or stop the listener.
- **Rationale:** Treat the first attempt as a fixture setup failure because the setting was not in the pack-specific file/shape. Leave listener ownership unconfirmed. The allowed `review_page=false` retry reached the launch path successfully.
- **What breaks if wrong:** Treating the listener as irrelevant without proving ownership could hide a local process interaction. It does not change the observed product result from the corrected retry.
- **Evidence:** `acceptance-commands/round-1/main-launch-retry-after-stub-correction.txt`.
- **Excerpt:** `The server at http://127.0.0.1:3090 serves another Archon home. Specify another port.`
- **Provenance:** The command used Claude Code 2.1.339 from the scratch fixture, `ARCHON_HOME` under `scratch/acceptance-test/archon-home`, and the scratch `archon` stub for preflight; the loaded `serve.sh start` refusal came from the Archon plugin. No server was started by the test.

## DECIDE-5: Acceptance round 1 — retest the same revision

- Step: Triage acceptance round 1.
- Question: What can be fixed after a NOT_READY result with no actionable finding?
- Requirement: Resolve reported defects and CI failures while preserving approved behavior, scope and design.
- Decision: Retest revision `3fffd967193be60e2918a4aae04d6a61d1a33657`. Keep the product and environment as they are pending a specific defect or environment fault.
- Alternatives: Change the implementation or test environment without a reproduced failure, or treat the round as accepted.
- Rationale: `acceptance-findings.md` reports no clear product defect and no ACCEPT codes, `acceptance-round-status.txt` records NOT_READY, and the supplied CI report is empty. The findings report identifies unexercised coverage and synthetic runner limits without naming a repair. Retest details are in `acceptance-retest-reason.txt`. No test or reproduction was run during triage.
- What breaks if wrong: If the next round still cannot exercise the required paths, acceptance will remain unconfirmed on the same revision.
