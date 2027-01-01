## DISPUTE-1: Save sidebar revisions after approval

Status: spec-change

Request: Keep requested revisions in the sidebar copy while its approval is pending, whether requested by line comment or in chat. Save the approved version and quick working note before advancing or handing over. The reviewer's Claude Code 2.1.358 trial on `442587a` observed that writing `proposal.md` before approval removed Start regardless of write order.

Approved requirement: The proposal-sidebar requirement “A comment that asks for a change changes the proposal” requires updating both the sidebar and `proposal.md` once the latter exists. Its quick reviewed and full open-update scenarios expressly require the requested edit to be in both copies during pending approval. The define-step-sequencing scenario “Approach replaced” says to rewrite the proposal before crosschecking.

Spec edit: In `openspec/specs/proposal-sidebar/spec.md`, replace the paragraph under “A comment that asks for a change changes the proposal” with “During the proposal step, the agent SHALL handle a requested change the same way whether it arrives in a sidebar comment or in chat. While approval is pending for a proposal presented in the sidebar, it SHALL edit only the sidebar copy, including for changes to open review updates. Once the person approves, it SHALL save the version last shown to `proposal.md` and update the quick working note when applicable, before completing the proposal step or handing over. When the proposal is presented in chat, requested edits MAY be saved immediately, but open review updates SHALL still remain out of `proposal.md` until approved. A comment SHALL NOT count as approval. After the proposal step, the agent SHALL handle sidebar comments as proposal feedback in the conversation under the current step's rules.” In “Comment on a reviewed proposal” and “Comment while updates are open,” replace the THEN lines with “- **THEN** the item is gone from the sidebar, `proposal.md` is unchanged, and the agent still waits for approval”. In “Comment that replaces the approach,” replace the THEN line with “- **THEN** the agent revises the proposal, includes the full revised version it intends to show for approval in the crosscheck prompt in either mode, and asks again after the crosscheck. If the proposal is presented in the sidebar, neither the revised proposal nor its quick working note is saved before approval”. In `openspec/specs/define-step-sequencing/spec.md`, under “Changes asked for in the offer come before a switch,” append “When approval is pending for a proposal presented in the sidebar, apply the sidebar's deferred-save rule to requested changes.” Replace the THEN line of “Approach replaced” with “- **THEN** the agent revises the proposal, includes the full revised version in the crosscheck prompt, and makes the offer again with its result. When using the sidebar, it waits for approval before saving the revision to `proposal.md`”.

Resolution: Applied after review round 2, at the reviewer's request, and checked in a live trial on Claude Code 2.1.358.

## DISPUTE-2: Lead with reopening the sidebar after Start

Status: spec-change

Request: When a later sidebar approval ask follows an earlier Start in the same define, lead with `/plan open` and keep the chat offer. The reviewer's Claude Code 2.1.358 trial on `442587a` observed that the full-mode post-review ask arrived after Claude Code had closed the sidebar, and reopening it restored the updated proposal and working Start button.

Approved requirement: “The person can read the proposal without the sidebar” requires the approval message to explain reopening and offer chat. It does not require a distinct opening after Start. “Full define after the review” describes the content shown, without specifying how to present it when Claude Code has closed the sidebar.

Spec edit: In `openspec/specs/proposal-sidebar/spec.md`, append to “The person can read the proposal without the sidebar” the sentence “When asking for approval using the sidebar after the person pressed Start earlier in the same define, the agent SHALL open the message by telling the person to run `/plan open` to see the updated proposal and Start, SHALL avoid claiming that the sidebar is visible, and SHALL still offer the short version in chat.” Add the scenario “Reopen after Start” with “- **WHEN** the agent writes a new sidebar version and asks for approval after the person pressed Start earlier in the same define” and “- **THEN** the message begins with how to reopen the sidebar and still offers the proposal in chat”. In “Full define after the review,” replace the THEN line with “- **THEN** the sidebar file contains the proposal with those updates, and `proposal.md` does not hold them yet”.

Resolution: Applied after review round 2, at the reviewer's request, and checked in a live trial on Claude Code 2.1.358.

## DISPUTE-3: PR comment: Start after a failed sidebar refresh

Status: declined

Comment: coderabbitai, `human-workflows/openspec/plugin/workflow.yaml:82`, thread `PRRT_kwDOVpnmKM7LAeUP`.

Request: If the draft sidebar write succeeded and the review-update refresh failed, give Start no effect and wait for an explicit chat approval.

Reason: The fallback already asks for a chat reply, and the review updates still require explicit approval. The round-one answer for DECIDE-6 selected “Leave it unspecified” for what an older Start does during this exact sequence. A mandatory no-op rule would reverse that decision. DISPUTE-4 records the corresponding proposed spec choice.

## DISPUTE-4: PR comment: Approval of a chat-only revision after a refused sidebar write

Status: spec-change

Comment: coderabbitai, `openspec/specs/proposal-sidebar/spec.md:58`, thread `PRRT_kwDOVpnmKM7LAeUR`.

Request: After a refused refresh leaves the revised proposal only in chat, tell the person the older sidebar is outdated, give its Start no effect, and wait for chat approval of the revision.

Reason: The approved Start requirement grants the approval named by the sidebar during the proposal step, and the refused-write scenario moves the approval ask into chat. Neither prescribes a special response to Start on the older sidebar. The round-one answer for DECIDE-6 explicitly kept that case unspecified. Requiring both a warning and chat-only approval would add behavior that needs a spec-edit choice.

Spec edit: In `openspec/specs/proposal-sidebar/spec.md`, append to “Start gives the approval the sidebar names” the sentence “If writing a revised proposal to the sidebar fails and the revision is presented only in chat, Start on the earlier sidebar SHALL grant no approval, and the agent SHALL wait for explicit approval of the revision in chat.” Under “Other agents show the proposal in the conversation,” add “Refused refresh leaves an earlier sidebar” with “- **WHEN** the sidebar still contains an earlier proposal and writing the revised proposal to it was refused” and “- **THEN** the agent shows the revised short version in chat, tells the person the earlier sidebar is outdated, and waits for approval in chat”.
