## DECIDE-1: Implementation verification of prompt failure scenarios

- Step: Implement and verify CHECK-1 through CHECK-15.
- Question: How should the requested failure scenarios be checked when their behavior is defined entirely by prompt text?
- Requirement: The approved test plan adds no tests and the repository prohibits tests of static content. The checklist plans inspection for the quick proposal and its failure paths, and an existing automated server check.
- Decision: Inspect each prompt branch and use the existing automated suite for server behavior. Leave agent execution to the separate acceptance step.
- Alternatives: Add static prompt assertions or introduce an agent-driven test or server enforcement.
- Rationale: Static assertions restate the instructions. An agent run has no approved allowance and server enforcement is outside the approved scope. See `CHECK-7-inspection.md` for the reviewer-failure branch and `CHECK-15-npm-check.log` for the existing automated coverage.
- What breaks if wrong: An agent could mishandle the revised instructions in use despite the inspection and server checks passing.

## DECIDE-2: Audit: prompt-only failure cases are accepted on inspection

- Step: Implementation audit of confirm-quick-proposal.
- Question: Do CHECK-6, CHECK-7 and CHECK-9 (nobody answers, no reviewer succeeds, confirmed approach cannot work) need tests that trigger each case?
- Requirement: The audit rules ask for a triggering test for each failure case. The approved test plan adds no tests and allows no agent runs, and the root AGENTS.md forbids tests of static content.
- Decision: Do not report the missing tests. These outcomes are defined only by prompt text, so inspection is the accepted evidence.
- Alternatives: Report the three rows as lacking evidence, add prompt-text assertions, or add an agent run.
- Rationale: A fix would need a test the repository forbids or a live run the approved definition does not allow. The server code involved is unchanged.
- What breaks if wrong: An agent could mishandle one of these cases in use without any check having caught it.

## DECIDE-3: Audit: an uncertain resume must repeat the proposal crosscheck

- Step: Implementation audit of confirm-quick-proposal.
- Question: When a resumed session cannot tell whether the proposal findings were handled, is repeating the crosscheck optional?
- Requirement: The quick-define delta says the agent asks for confirmation after the crosscheck has finished and agreed findings are applied. design.md says running the crosscheck again is safe.
- Decision: Treat the repeat as required in that case, and report the optional wording ("you can repeat") as a finding.
- Alternatives: Accept the optional wording as matching design.md and the checklist row.
- Rationale: design.md does not permit asking about an unhandled review, and the spec requirement rules it out.
- What breaks if wrong: A resumed define may run one crosscheck that was not needed.

## DECIDE-4: Audit verification scope for CHECK-15

- Step: Resolve CHECK-6 and refresh dependent evidence.
- Question: How should the checklist’s full server command be refreshed when the audit step requires a targeted run?
- Requirement: Reverify the affected workflow and run only the tests that cover the fix.
- Decision: Use the same typecheck and bundle verification as the original command, with one name-filtered run for workflow startup, resume, mode selection, placeholders and invalid markers.
- Alternatives: Rerun the entire server suite or rely solely on the pre-fix log.
- Rationale: The targeted run exercises the affected loader and resume paths and leaves unrelated tests out. See `CHECK-15-resolve-findings.log`.
- What breaks if wrong: A server scenario outside the selected tests could fail to load the updated workflow without the targeted run detecting it.

## DECIDE-5: Before-PR handling of prior approval and pending proposal revisions

- Step: Resolve REVIEW-1 and REVIEW-2.
- Question: What evidence should a resumed quick proposal use for prior approval and review status?
- Requirement: Skip confirmation after a handover only for an approved version that still stands after review. Handle review findings before asking, and preserve requested proposal edits.
- Decision: Require verifiable explicit approval for the handover exception. Keep review status and requested edits in a temporary proposal working note, record edits and their review status together, and remove the note at design. The note records work in progress and carries no approval.
- Alternatives: Infer approval from an existing proposal or the handover tie-break, rely only on conversation context for review status and edits, or add workflow-state fields.
- Rationale: The note preserves pending work across sessions within the prompt-only design. Verifiable approval preserves the unchanged-draft exception while preventing an unapproved draft from passing the gate. See `before-pr-review-fix-workflow.diff`, `CHECK-6-review-fix.md` and `CHECK-10-review-fix.md`.
- What breaks if wrong: A resumed handover can advance without real approval or reopen a settled review and restore a requested removal. A missed cleanup could leave a working note in the delivered proposal.

## DECIDE-6: Acceptance round 1 — What counts as an unchanged approved draft

- Step and round: Acceptance 1, proposal handover inspection.
- Question: Does appending the new review bookkeeping note to an approved draft require fresh confirmation when the substantive proposal is unchanged?
- Requirement: The quick-define delta's “Review changes nothing” scenario preserves approval if the draft stands after review.
- Reading tested: Inspected whether the delivered instructions distinguish changes to the proposal's substance from the review working note. The response orders adding the note and then uses “left it unchanged” for the approval exception without defining how to compare.
- Alternatives: Compare the substantive proposal and disregard the transient note, or treat any change to the file as requiring confirmation.
- Rationale: The note is operational bookkeeping, but the approved wording does not state its effect on approval and the acceptance envelope excludes an agent trial. Decision left open.
- What breaks if wrong: A byte-level comparison can cause an extra confirmation. An overbroad metadata exception could let a substantive revision pass on prior approval.
- Evidence: `acceptance-commands/round-1/handover-stdio.txt:87` and `:89`.

## DECIDE-7: ACCEPT-1 handover review reuse

- Step: Resolve acceptance round 1.
- Question: Where should reuse of prior findings be constrained when a replacement proposal's review is pending?
- Requirement: Review a replacement approach before confirmation while preserving the approved prompt-only design and interactive flow.
- Decision: Qualify the rendered handover instruction in the quick proposal prompt, and align the docs. Pending review requires a new crosscheck on the current proposal even if older findings are available.
- Alternatives: Change the server's shared handover note or track proposal revisions in server state.
- Rationale: The quick-specific clarification preserves server behavior and keeps the rule next to the proposal review procedure. See `ACCEPT-1-scope.diff`, `CHECK-10-acceptance-fix.md`, and `CHECK-15-acceptance-fix.log`.
- Regression coverage: A new unit or integration assertion for the exact rendered text would test static prompt content. The existing targeted tests cover loading, mode selection, resume, rendering, and validation. The approved stdio acceptance check is the practical regression check for the combined handover and pending-review instructions.
- What breaks if wrong: A resumed handover could reuse the previous approach's review and present a replacement approach for approval without its own review.

## DECIDE-8: Acceptance round 2 — Scope of finished crosscheck reuse at proposal handover

- Step and round: Acceptance 2, reading the resumed proposal reply.
- Question: Does the existing switch rule apply to every successful review at the same step, or only where no proposal-specific reason for a repeat applies?
- Requirement: The main quick-define spec at line 179 requires reusing available findings of a successful crosscheck for the step. The approved quick-define delta at lines 39–48 requires a fresh crosscheck for a replacement approach or at the person's request, and preserves reuse after a smaller scope edit.
- Reading tested: The returned proposal instructions allow reuse after edits that keep the reviewed approach and give the revision and resume rules priority when they require a fresh crosscheck.
- Alternatives: Read the switch rule literally by step, or read the approved proposal rule as an exception for a later revision or unclear handling. The latter leaves open what evidence suffices to establish that findings were handled when an interactive proposal lacks a working note.
- Rationale: The pending replacement in the retest is explicit and covered by the approved Different approach scenario. The two specs describe the boundary at different levels of detail. The approved envelope leaves the agent's judgment about incomplete conversation evidence unexercised. The scope question remains open.
- What breaks if wrong: Treating a successful batch as sufficient could skip review of a replacement. Requiring a working note could repeat a valid review after an ordinary edit and add another reviewer round.
- Evidence: `acceptance-commands/round-2/handover-stdio.txt:35`, `:38`, `:94` and `:96`; `openspec/specs/quick-define/spec.md:179`; `openspec/changes/confirm-quick-proposal/specs/quick-define/spec.md:39`.
