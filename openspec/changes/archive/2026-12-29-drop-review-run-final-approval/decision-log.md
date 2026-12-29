## DECIDE-1: Wording when the factory list is the last question

- Step: acceptance, round 1.
- Question: How should the final factory list obtain separate authorization for the filings and the merge?
- Requirement: each problem gets a file/skip decision, one reply may settle several, and a merge requires a yes. The last question settles an undecided merge when the answer can leave no work.
- Reading tested: include the merge decision explicitly alongside the list. If the person resolves only the filings, ask about the merge alone. Evidence: `acceptance-exchanges-round-1.md` and `acceptance-commands/round-1/factory-choices.txt`.
- Alternatives: offer labelled compound answers that include merge consent, or ask separately when the reply leaves it open. The spec leaves the wording open.
- Rationale: the preview confirms which issues would be filed but has no field indicating how the person consented to merge.
- What breaks if wrong: a reply about the issues alone could be read as consent to merge, or the person could be asked again after already saying yes.

## DECIDE-2: Check factory decisions against the published list

- Step: PR review repair.
- Question: Where should the skill catch a missing factory decision or a missing filing entry?
- Requirement: every factory problem gets an explicit file-or-skip decision, and the approved design keeps the sender contract.
- Decision: compare the published list against the decisions and the choices file before invoking the sender check. Ask about gaps in the decisions and verify the intended filings using the existing choices format.
- Alternatives: rely on the sender preview or require the sender to reject factory problems omitted from the choices file.
- Rationale: the preview exposes filings, but the sender excludes unanswered factory problems from missing choices. The skill has the original list and can account for skips without changing the script. See `fix-pr-factory-choices-inspection.md`.
- What breaks if wrong: a factory problem could be silently skipped or an approved filing omitted even though the sender check succeeds.
