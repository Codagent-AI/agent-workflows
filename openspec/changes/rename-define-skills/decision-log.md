## DECIDE-1: Audit: does an earlier, declined offer cover a later handover announcement?

- **Step:** audit of the implementation of `rename-define-skills` (CHECK-15).
- **Question:** A person saw the proposal offer (option B said what handing over starts), picked A, and later hands over at design. Does the agent still say what is left?
- **Requirement:** `specs/quick-define/spec.md`, "A handover says what is left": say it once, "SHALL NOT repeat what it already told the person", with the scenarios "Handed over at the design step" (it says it) and "Already told" (picked the switch from the offer, so it does not).
- **Decision:** Yes, it says it. Only a message that led to this handover (the picked switch option, or a proposal confirmation) covers the announcement. A declined offer earlier in the conversation does not. The current instruction, "If you already explained the remaining work in this conversation, do not repeat it", is too broad and is reported as a finding.
- **Alternatives:** Any earlier explanation in the conversation suppresses the announcement (the current wording, and one reading of the CHECK-15 row). Under it, "Handed over at the design step" would rarely happen in the same session, because the offer is normally made before design.
- **Rationale:** This reading satisfies both scenarios, and the proposal says the announcement holds however the define was handed over.
- **What breaks if it is wrong:** After a declined offer, the person hears the remaining work and launch terms a second time. It is a redundant message only; no state or launch behavior changes.


## DECIDE-2: Resolve findings: announce a preselected handover in the proposal step

- **Step:** resolve findings for CHECK-12 and CHECK-15.
- **Question:** Where should a proposal-completion handover be announced if the person chose quick before the offer was presented?
- **Requirement:** “A handover says what is left” requires an announcement when no confirmation is due and the handover has not already been explained.
- **Decision:** Reuse the local launch checks and announce the remaining work in the interactive proposal instructions before completing the step. Keep the server's announcement branch for switching resumes. Apply the audit's accepted-offer rule to suppression in both paths.
- **Alternatives:** Add a generic announcement to every proposal-completion switch and ask the next step to determine whether the offer already explained it.
- **Rationale:** The proposal prompt handles the person's choice and knows whether the offer was presented. The server only receives a mode change. The inspection and targeted transition results are in `evidence/audit-CHECK-12-inspection.md`, `evidence/audit-CHECK-15-inspection.md` and `evidence/audit-targeted-tests.log`.
- **What breaks if it is wrong:** A preselected handover might omit the launch explanation, or someone who chose an explained option might hear it again.

## DECIDE-3: Acceptance round 1 — Does “write and stop” communicate publication in the full-mode offer?

- **Step and round:** Additional exploration 1, acceptance round 1.
- **Question:** When only the launch skill is unavailable and the user chooses A from a feature branch with a known origin default, how much should the proposal offer say about publication?
- **Requirement:** The interactive offer spec gives the local-only promise for B. The design says A leads to Write and stop with the finish choice suppressed. The proposal keeps existing interactive finishing.
- **Reading tested:** Trace A as ordinary Write and stop, which commits and pushes a feature branch and attempts PR creation. Read B separately as the quick local-only fallback.
- **Alternatives:** The offer could be read as needing to disclose A's publication before the choice or as using “write and stop” to imply a local commit. The text does not say which disclosure is due for A without a finish choice.
- **Rationale:** The approach-review instructions select Write and stop automatically with the skill missing, and normal completion defaults to publishing. The local-only sentence in the proposal is attached to a handover. See `evidence/acceptance-round-1/interactive-proposal.json`, `evidence/acceptance-round-1/compare-head-approach-review.json`, `human-workflows/openspec/plugin/workflow.yaml:49,55,132–141`, and `human-workflows/openspec/server/src/finish.ts:198–247,254–282`. Checked by reading. No remote send.
- **What breaks if wrong:** A user may choose A expecting the work to stay local and see a branch pushed or a PR opened without a later choice. Treating all A finishes as local would change the saved interactive finish behavior.

## DECIDE-4: Acceptance round 1 — Old skill names in pre-archive specifications

- **Step and round:** Tracked-name review, acceptance round 1.
- **Question:** Does the legacy-name inventory apply before or after OpenSpec archive, and does it cover another active change?
- **Requirement:** The test plan lists allowed legacy names and excludes other active changes from the envelope. The workflow archives separately, and `plugin/workflow.yaml:30` directs the define to leave main specs alone. The approved change carries the proposed updates as deltas.
- **Reading tested:** Inspect the package and active usage for stale invocations. Record the tracked-name matches in the base specifications and concurrent change by location.
- **Alternatives:** A literal pre-archive inventory would find base specification text in `openspec/specs/{plugin-packaging,conversational-review,review-response}/spec.md` and references under `openspec/changes/use-openspec-instructions/`. A post-archive inventory can apply this change's deltas to the base specs and leaves the concurrent change's scope independent.
- **Rationale:** Current packaging and docs resolve the renamed entries. The base specs' references predate the tested revision and are destinations of this change's deltas. See the tracked-name observation in `exploration-log.md`.
- **What breaks if wrong:** Marking them as product defects would make archive or edits to another change acceptance prerequisites. If a separate workspace relies on the base text before archive, it will still read the older names.

## DECIDE-5: Acceptance round 1: scope handover precedence to the proposal

- **Step:** acceptance remediation for ACCEPT-1.
- **Question:** How should proposal handover precedence be expressed while preserving the approved later interactive responses?
- **Requirement:** The test plan allows the mode line in later interactive responses and the additional design cleanup. The proposal review must still distinguish direct completion from a mid-step resume or a failed-review handover.
- **Decision:** Restore the shared handover paragraph from main and state its precedence in the interactive proposal prompt. The shared paragraph applies to mid-proposal requests; the proposal-specific branches apply once the review has finished.
- **Alternatives:** Add step-aware filtering to the server renderer. That would introduce logic for a difference the workflow can express locally.
- **Rationale:** The change is in static instructions. Unit coverage of those words would violate the project rule. The existing shipped-stdio acceptance comparison is the appropriate regression check for the affected client flow; no additional automated prompt snapshot was added. The source inspection confirms the shared and later prompt scope in `evidence/acceptance-fix-workflow-base.diff`; existing client and transition checks passed in `evidence/acceptance-fix-targeted-tests.log`.
- **What breaks if it is wrong:** A later interactive step again differs from main, or a proposal-completion handover reopens proposal instead of advancing to specs. Round 2 can verify both instruction paths locally without live runs.
