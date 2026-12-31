## DECIDE-1: Implement proposal approval messages

- Step. Implement the proposal presentation and record verification.
- Question. Should a draft or updates-only approval open a question tool when the whole proposal is shown in chat?
- Requirement. The sidebar approval must be plain chat. The design also calls for an approval message without a question tool for the full draft and updates.
- Decision. Ask for proposal approval in the chat message for every presentation path. Keep the existing question guidance for discovery and other steps.
- Alternatives. Use a question tool for draft or updates-only approval after falling back to chat, or vary the tool by host.
- Rationale. A single message keeps the approval attached to the version being shown and works whether the sidebar opened. See evidence/check-15-inspection.md and evidence/check-17-inspection.md.
- What breaks if wrong. A caller relying on a separate question dialog for draft or updates-only approval would instead respond in chat.

## DECIDE-2: Verify an instructions-only change

- Step. Verify the implementation checklist.
- Question. How should the requested automated failure-case coverage apply to cases whose only implementation is prompt text?
- Requirement. The approved test plan and repository rules forbid automated tests of static text and specify no new integration, end-to-end, or live checks. The verification procedure assigns source inspection to the instruction rows.
- Decision. Inspect the instruction paths, including failures and fallbacks, and run the existing automated structural server tests.
- Alternatives. Assert prompt wording or run an agent through the behavior. The repository prohibits the first and the approved test envelope excludes the second at this step.
- Rationale. The inspection checks the authored behavior directly and the server tests cover the unchanged code that loads and combines the instructions. See evidence/check-6-inspection.md and evidence/check-17-inspection.md.
- What breaks if wrong. Source inspection cannot detect a host regression in opening the sidebar or prove that an agent follows the instructions in a live session.

## DECIDE-3: Audit: plain-message approval on every host

- Step. Audit of the implementation against the approved definition.
- Question. Is it valid that the full-mode draft and updates-only approvals now ask in a plain message outside Claude Code too, where a question tool could be used before?
- Requirement. proposal-sidebar, "Other agents show the proposal in the conversation" (the short version is in the message that asks for the approval); design.md goal that Codex behaves as it does today.
- Decision. Accept it; not a finding.
- Alternatives. Limit the question-tool ban to asks made with the sidebar.
- Rationale. The spec requires the short version in the message that asks for the approval, which a plain-message ask meets directly, and the quick confirmation and the continuation offer already asked this way.
- What breaks if wrong. Codex users lose the question dialog for draft and updates-only approvals.

## DECIDE-4: Audit: what the approval message holds without the sidebar

- Step. Audit of the implementation against the approved definition.
- Question. Without the sidebar, must the message still name the review updates, and may it carry the "Start approves" line?
- Requirement. define-step-sequencing, scenario "Review leads to updates" (the person sees both updates, in the message elsewhere); proposal-sidebar, "Other agents show the proposal in the conversation" (no mention of the sidebar outside Claude Code).
- Decision. The message names each proposed update whether or not there is a sidebar, and the Start line belongs to the sidebar's text only. Reported both as findings.
- Alternatives. Rely on the merged short version to show the updates, and on the general "omit any mention of the sidebar" sentence to drop the Start line.
- Rationale. A merged proposal does not show which parts are the updates awaiting approval, and there is no Start button outside the sidebar.
- What breaks if wrong. Two small wording changes in workflow.yaml would be unnecessary.

## DECIDE-5: Acceptance round 1 — Approval in chat on all hosts

- Step and round. Independent acceptance, ordinary round 1.
- Question. Should full draft or updates-only approval in Codex or after a refused sidebar write open a question tool?
- Requirement. The sidebar spec calls for plain chat with the sidebar and for the complete short version in the approval message on fallback. The design also describes Codex behavior continuing as before.
- Reading tested. The rendered draft and updates-only paths ask in a plain message, the chat branch asks for a chat reply, and the shared rule exempts that approval message from the question tool. See `acceptance-commands/round-1/interactive-walk.txt` lines 22–32, 90, 139–145, and 162.
- Alternatives. Preserve the question dialog outside the working sidebar, or use a plain approval message on all paths.
- Rationale. The observed instructions attach the approval ask to the version shown. The prior implementation and audit decisions recorded above used that reading. No host agent was run.
- What breaks if wrong. A full-mode user expecting the previous question dialog receives an approval request in chat instead.

## DECIDE-6: Acceptance round 1 — Start on an older sidebar during the proposal step

- Step and round. Independent acceptance, ordinary round 1.
- Question. What does Start do if the full draft was shown successfully, the sidebar write for review updates fails, the updates are shown in chat, and the draft's sidebar remains visible?
- Requirement. Start grants the approval named by the sidebar footer. A refused write shows the current short version in chat. The approved docs do not specify an obsolete Start while proposal is still the current step.
- Reading tested. The rendered fallback asks for a chat reply and excludes the Start footer, while the general proposal instruction still maps Start to the sidebar's last line. The explicit stale-Start guard applies once proposal is complete. See `acceptance-commands/round-1/interactive-walk.txt` lines 28–32, 83–94, and 164. The after-proposal behavior was checked in `acceptance-commands/round-1/transition-resume.txt` line 518. This same-step sequence was traced by reading only.
- Alternatives. Treat Start as a repeat of the earlier draft approval, or ignore the stale button and continue waiting for approval of the chat version.
- Rationale. A chat fallback need not replace the prior sidebar file. The approved artifacts specify no choice for this combination.
- What breaks if wrong. The agent could repeat an earlier action, or a user could mistake the old button for approval of the open updates.

## DECIDE-7: Give the repeat crosscheck the revised proposal inline

- Step. Address PR review after archive.
- Question. How do reviewers receive a replaced approach when the edit belongs to an unapproved review update?
- Requirement. Repeat the proposal crosscheck on the revised approach and keep unapproved updates out of proposal.md.
- Decision. Put the full revised version in the prompt and identify proposal.md as background. Clarify the current spec's review scenario.
- Alternatives. Refer to the saved file alone, pre-write the pending update, or link to the sidebar copy.
- Rationale. The prompt gives the reviewers the intended approval version across hosts, including when the sidebar write fails. It avoids saving unapproved text and does not depend on reviewers sharing the sidebar's filesystem. See `evidence/pr-sidebar-inspection.md`, CHECK-11 through CHECK-13.
- What breaks if wrong. Reviewers could assess the saved approach and miss the pending replacement, leaving the user to approve an approach the repeat crosscheck did not review.
