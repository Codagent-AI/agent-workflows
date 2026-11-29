## DECIDE-1: Implement the post-push condition in Archon's grammar

- Step — Finalize workflow integration.
- Question — How should the grouping in the approved posting condition be expressed?
- Requirement — Post only after a successful push or push repair and an unblocked fixer.
- Decision — Distribute the fixer condition over both push branches. Archon evaluates AND before OR.
- Alternatives — Use the design's literal parenthesized expression or add a separate routing node.
- Rationale — Archon's parser rejects parentheses. The distributed expression preserves all cases with the existing node graph. See `evidence/archon-condition-grammar.log` and `evidence/CHECK-13.log`.
- If wrong — Thread decisions could be posted for a blocked fixer or skipped after a landed repair.

## DECIDE-2: Count head retries after the initial lookup

- Step — Finalize head check.
- Question — Does “retrying 10 times” mean ten total reads or ten retries after the initial read?
- Requirement — Give the forge time to report the pushed head and skip if the head still differs.
- Decision — Retry ten times after the initial mismatched view, with three seconds between reads. Stop immediately on a failed view or a missing open PR.
- Alternatives — Count the initial view as one of ten attempts, as the existing draft checker does when configured for ten attempts.
- Rationale — CHECK-14 counts ten retries after a mismatch. This bounds the allowance for forge lag at 30 seconds. See the recording-sleep cases in `evidence/CHECK-14.log`.
- If wrong — An out-of-date forge view gets one more read and three more seconds before a skip.

## DECIDE-3: Handle the hold during detached startup

- Step — Skill launch and watch.
- Question — How should the skill handle a hold that becomes visible after a detached acknowledgement?
- Requirement — Keep the background launch, refuse an item hold with the holder's run ID, and avoid starting a watch for a refused or already cancelled launch.
- Decision — Keep the existing detached launch with the approved no-wait flag. Re-read the new run on the item before starting the watch, and reclassify a cancelled watch outcome if the hold only became visible after the initial read.
- Alternatives — Launch in the foreground or treat every detached acknowledgement as a successful admission.
- Rationale — The detached parent acknowledges after spawning. The child makes the admission claim, so the initial item read can race that claim. See `evidence/archon-detached-item-contract.log` and `evidence/CHECK-22.log`.
- If wrong — The skill could report a refused startup as a failed implementation or wait for a run it already knows will never start.

## DECIDE-4: Continue watching an open run found by page lookup

- Step — Review page lookup and watch.
- Question — Does the watch continue after a page found by lookup as well as after a fresh launch?
- Requirement — Give the latest page and keep watching an open run after delivering its page. Prefer an open run over page history when the user explicitly resumes a watch.
- Decision — Keep the page lookup's selection rules. If it finds an open run, enter that run's watch without announcing the same page twice. A resume request can select an open item run before it has a page.
- Alternatives — Limit the continuing watch to fresh launches and explicit resume requests.
- Rationale — The review requirement applies when the skill gives a page address. The lookup and resume selection still follow their separate approved rules. See `evidence/CHECK-23.log` and `evidence/CHECK-30.log`.
- If wrong — A page lookup could start a background watch in a session whose requester expected only the link.

## DECIDE-5: Bound workflow waits between run-record reads

- Step — Review watch polling.
- Question — How should the ordinary watch detect an answer that arrives between a successful workflow get and its next workflow wait call?
- Requirement — Report an answered pause that has not continued after ten minutes and keep watching.
- Decision — Limit each ordinary CLI wait call to 60 seconds before checking the run record again. Once a paused answered record is visible, poll it without calling workflow wait.
- Alternatives — Preserve the old 30-minute CLI wait window or send continuation reminders from the answer wait.
- Rationale — A CLI wait can otherwise block across the notice deadline if the answer arrives between the reads. The existing 60-second polling cadence bounds the gap. See `evidence/CHECK-28.log`.
- If wrong — An active watch starts more read commands than needed, or a continuation notice can arrive late by one polling interval.

## DECIDE-6: Verify watch failures with stubbed inputs

- Step — Checklist evidence for the watch.
- Question — How can the answer and continuation failures be exercised without running acceptance or adding a skill suite to the repository?
- Requirement — Test executable failure behavior automatically, leave static instructions to inspection, and keep acceptance independent.
- Decision — Run an isolated shell-script unit check from the run evidence directory using stubbed CLI output and a fake clock. Inspect the skill instructions for launch and user-facing routing.
- Alternatives — Use inspection alone for the shell code or add a dedicated test suite beside the skill.
- Rationale — The approved repository test layout has no skill suite. Stubbed records exercise the executable branches without starting Archon or driving the product. See `evidence/CHECK-25.log`, `evidence/CHECK-27.log` and `evidence/CHECK-28.log`.
- If wrong — The mock evidence could miss a mismatch at the real Archon boundary. That boundary remains for the independent acceptance pass.

## DECIDE-7: Keep the reply marker on its own final line

- Step — Forge reply generation.
- Question — What happens when an action note already ends with the marker inline?
- Requirement — A posted decline ends with one marker on its own line, and a marked run reply stops counting as feedback.
- Decision — Preserve an existing standalone marker. If a note ends in an inline marker, move that marker to its own final line without duplication. The classifier recognizes a standalone final marker.
- Alternatives — Append a second marker to inline input or accept any inline suffix as a run reply.
- Rationale — This keeps the posted note's content and honors the spec's line requirement. See the inline-marker test in `evidence/CHECK-15.log`.
- If wrong — A historical comment with only an inline suffix could count as feedback again.

## DECIDE-8: Short-circuit blocked fixers before reading optional push output

- Step — Targeted recovery after the broader run.
- Question — Which branch should Archon evaluate before reading a push recheck that can be skipped?
- Requirement — A blocked fixer posts nothing and retains the existing blocked outcome.
- Decision — Put the fixer status first in both conjunctions and preserve the direct push branch before the recheck branch.
- Alternatives — Add a readiness node with defaulted push outputs or evaluate the push results first.
- Rationale — The broader fixture run showed that reading the skipped recheck caused a reference failure before the blocked outcome could be preserved. The reordered guard short-circuits that read. See `evidence/tier-2-pack.log` and `evidence/finalize-fixtures-targeted.log`.
- If wrong — The blocked-fixer path can fail at the posting node or a successful push repair can lose its posting step.

## DECIDE-9: Audit: keep the existing rule for recognizing a run reply

- Step — Implementation audit (CHECK-7).
- Question — Must the marker sit on its own final line before the classifier treats a comment as a run reply? This reviews the earlier "Keep the reply marker on its own final line" decision.
- Requirement — The delta spec says run replies "end with the line" marker. The design says a run reply "is still a comment that ends with" the marker and that the classification rules stay. The proposal and the design's non-goals rule out changing what counts as feedback.
- Decision — The classifier must keep accepting any comment whose trimmed body ends with the marker. Posting new replies with the marker on its own line can stay. The new own-line test in the classifier is a finding.
- Alternatives — Accept the stricter own-line classifier.
- Rationale — The spec sentence is unchanged from the current main spec, which the suffix check implemented. The design states the rule explicitly.
- If wrong — A comment that merely ends with an inline marker is treated as the run's reply and stops counting as feedback, as it does today.

## DECIDE-10: Audit: the CI report must show a thread's replies

- Step — Implementation audit (CHECK-10).
- Question — Does "its file, line, author and comments" mean every comment in the thread, or only the opening comment that the report printed before?
- Requirement — draft-pull-request, "The CI report gives the tester evidence to judge", scenario "Unresolved thread".
- Decision — The report must show every comment in each unresolved thread, with authors. Printing only the opening comment is a finding. What counts as feedback does not change.
- Alternatives — Keep the opening comment only, since the design names only the new id and outdated fields.
- Rationale — The scenario uses the plural for one thread. A human reply can make a thread actionable again, and the fixer now gets thread content only from this report while the script resolves what the fixer marks fixed.
- If wrong — The report is longer and carries more untrusted text than required.

## DECIDE-11: Audit: a note holding only the marker is an empty reply

- Step — Implementation audit (CHECK-16).
- Question — Is a decline whose note is only the run marker an empty reply?
- Requirement — Post nothing for a thread declined with an empty reply.
- Decision — Yes. Posting a marker-only reply is a finding.
- Alternatives — Treat any non-whitespace note, the marker included, as a reply.
- Rationale — The design rejects a marker-only reply because it marks the thread answered with nothing said.
- If wrong — A marker-only decline stays actionable feedback instead of being deferred.

## DECIDE-12: Audit: the approved test plan covers the missing watch suite

- Step — Implementation audit (CHECK-19 to CHECK-30).
- Question — Is each untested failure case of the skill text and the ordinary wait mode a finding?
- Requirement — The audit asks for a triggering test for failure cases. The approved test plan assigns the skill and wait-run.sh to inspection and the acceptance pass and adds no suite.
- Decision — Missing tests alone are not findings for these rows. Defects found by reading the code, and evidence that does not support its claim, still are.
- Alternatives — Report each untested terminal, launch and lookup failure path.
- Rationale — The approved test plan settles where these behaviors are verified.
- If wrong — A defect in an untriggered watch path is left for the acceptance pass to find.

## DECIDE-13: Preserve saved report compatibility while adding thread replies

- Step — Resolve the CI report audit finding.
- Question — How should complete thread history be added to reports that may already be saved?
- Requirement — Show each review comment with its author and preserve the existing thread identity and location.
- Decision — Keep each thread's opening author and body fields and add a reply list. The renderer treats an absent reply list as empty. Classification still uses the complete forge thread and recognizes the historical marker suffix.
- Alternatives — Replace the opening fields with a mandatory comment array and migrate saved reports.
- Rationale — The existing report can still be read, and new reports include every comment in forge order. The targeted run covers a reopened thread and a report without a reply list. See `evidence/resolve-findings-targeted.log`.
- If wrong — A consumer that assumes the old complete shape could ignore the new reply list. The existing renderer and posting allowlist use the fields they need.

## DECIDE-14: Invalidate CI before the first permitted thread write

- Step — Before-PR review, REVIEW-2.
- Question — Which forge mutation responses should require a fresh CI report?
- Requirement — The final report must reflect replies and resolutions and a posting error must fail the posting step.
- Decision — Mark the saved CI report stale immediately before attempting the first eligible write. Preserve its freshness when the head never lands or every decision is skipped.
- Alternatives — Mark it stale only on success or enumerate ambiguous error kinds.
- Rationale — An unverified mutation or unpersisted audit can hide a change on the forge. Invalidating before the write covers both a returned error and an interrupted attempt. See `evidence/before-pr-review-unit.log`.
- If wrong — A definitive refusal prompts an extra CI read on the same head.

## DECIDE-15: Retain fail-fast posting and report every unprocessed decision

- Step — Before-PR review, REVIEW-3.
- Question — Should the posting step attempt more writes after a per-thread failure?
- Requirement — Fail the step on a refused or unverified write and preserve the forge failure.
- Decision — Keep the existing stop at the first failure and list all remaining decision IDs in the retained failure message.
- Alternatives — Continue through subsequent decisions and aggregate write failures.
- Rationale — An uncertain write or unpersisted audit calls for checking the forge before additional changes. The remaining IDs make omissions visible without another mutation. See `evidence/before-pr-review-unit.log`.
- If wrong — A definitive refusal in the last cycle leaves later decisions unapplied until another run, with their IDs recorded for follow-up.

## DECIDE-16: Surface nonfatal posting skips in the node log

- Step — Before-PR review, REVIEW-4.
- Question — Where should skipped decisions remain visible after the posting node?
- Requirement — Name skipped decisions without treating a delayed head or an empty decline as a failed write.
- Decision — Log skips through the finish node's stderr. Include every unposted decision ID when the head never lands.
- Alternatives — Add skip diagnostics to the persisted finalize failure records or the review package.
- Rationale — Archon captures script stderr as a warning. That gives each skip a run-log location while preserving finalize's existing outcome rules. See `evidence/before-pr-review-unit.log` and `evidence/before-pr-CHECK-12.log`.
- If wrong — A reviewer who reads only the package can miss a skip unless they consult the run log.

## DECIDE-17: Keep round 0 unresolved when the verdict names no defect

- Step — Triage independent acceptance round 0.
- Question — How should the session handle a `NOT_READY` verdict whose findings report names no product defect or external impediment?
- Requirement — Address actionable acceptance findings while preserving the approved change and the independent tester's verdict.
- Decision — Keep the tested revision as-is and request a retest through the workflow's reason file. The report identifies no implementation, environment, CI or PR-state correction to make.
- Alternatives — Infer a correction from the generic reference to setup and fixture limitations, or treat the absence of defects as acceptance.
- Rationale — `acceptance-round-status.txt` says `NOT_READY`. `acceptance-findings.md` identifies revision `7fbb36459974239ffa0ffcffb57ecc7a51e66ede` and reports no clear product defects or external impediments. Neither input identifies a specific change to make.
- If wrong — A reproducible blocker that was omitted from the findings may still affect acceptance. It remains unresolved until an actionable finding is reported.

## DECIDE-18: Leave round 1 unresolved after the tester confirms the missing-operation branch

- Step — Triage independent acceptance round 1.
- Question — Does the missing-create fixture limitation require a product or setup change after the tester corrected the scratch origin?
- Requirement — Triage actionable findings and preserve the tester's `NOT_READY` verdict.
- Decision — Leave revision `7fbb36459974239ffa0ffcffb57ecc7a51e66ede` unchanged and update the retest reason. The tester resolved the fixture setup issue within the scratch environment and reported the expected missing-operation error.
- Alternatives — Change product code or record readiness based on the successful fixture check.
- Rationale — `acceptance-findings.md` reports no clear product defects or impediments and cites `acceptance-commands/round-1/missing-create-preflight.txt` for the corrected fixture. `acceptance-round-status.txt` still says `NOT_READY` and supplies no actionable cause.
- If wrong — An omitted reproducible impediment may still prevent acceptance. The verdict remains unresolved.
