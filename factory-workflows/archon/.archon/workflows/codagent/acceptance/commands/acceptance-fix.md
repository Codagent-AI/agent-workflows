The independent acceptance tester did not report OpenSpec change "$INPUTS.change_name" ready for acceptance in round index $INPUTS.acceptance_round (zero-based). Read its report, `$ARTIFACTS_DIR/acceptance-findings.md`, and `$ARTIFACTS_DIR/acceptance-round-status.txt`. Do not audit the tester's evidence files for completeness; the exploration log and handoff are written for the human acceptance session to read.

Read and address the round’s CI report, including any failed check or base merge conflict discovered after the tester passed.

$INPUTS.ci_report

Triage each finding into a fix you make, an escalation, or an entry in `$ARTIFACTS_DIR/decision-log.md`. A finding where the tester reproduced behavior that contradicts the approved specs, or that an ordinary user would clearly consider broken, may not be dismissed as "not a defect": fix it, or record it in `decision-log.md` as a decision needed from the user, with your reasoning. $INPUTS.acceptance_fix_scope Preserve approved behavior, scope, and design; append ambiguity to `decision-log.md`, as the session rules describe, instead of deciding it silently.

When fixing an implementation defect found by acceptance testing, add unit regression coverage where applicable. Also assess and recommend an integration or end-to-end regression test for the affected user or client flow, and add it when it provides meaningful, practical coverage.

If a tracked file changes, run only the unit tests your fix affects, within 3 minutes, using a timeout (for example `timeout 180 <command>`); if a run times out, run a smaller set. Do not run integration, end-to-end, or full test suites here; the next acceptance round and CI cover them. Save the output of each test run or reproduction under `$ARTIFACTS_DIR/evidence/` and name the file in any `decision-log.md` entry that reports its result. $INPUTS.artifact_validation_instruction Do not run Agent Validator, directly or through any skill, and do not push: the workflow pushes in the steps after this one. Commit all related changes following the project's commit message conventions with the `[acceptance-fix]` prefix, and leave no tracked change uncommitted.

If you merge the base branch, inspect what it brought in, fix what the change now needs, and write the features those commits could affect to `$ARTIFACTS_DIR/acceptance-retest-reason.txt`. Also use that file when retesting is needed without a product change, such as after repairing the test environment.



If a finding needs a decision only a human can make, record it in `decision-log.md` and fix what you safely can. That is not a blocked step, and in this step it replaces the session's blocked rule: do not write `implementation-blocked.md`. Set `blocked` to true only when you could not commit your changes, and give the reason.
