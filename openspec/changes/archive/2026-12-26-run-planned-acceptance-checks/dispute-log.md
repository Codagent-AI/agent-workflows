## DISPUTE-1: PR comment: Higher tier for a shared coverage gap

- Comment: coderabbitai on `openspec/specs/review-handoff/spec.md:679`, thread `PRRT_kwDOVpnmKM7JOp3F`.
- Request: Add an explicit exception to the approved never-red coverage-gap rule for a gap combined with a higher-tier required checklist concern.
- Requirement: “A gap is a concern only by area” sets the standalone coverage tier, while the existing ranking requirement combines symptoms at their highest applicable tier and requires an unverified checklist row without CI credit to be red.
- Resolution: Left open. The current ranking already groups a shared gap into the checklist concern at its required tier, as recorded in DECIDE-3. The requested edit changes the approved requirement text, and no targeted spec edit was selected. The existing standalone and grouped tier rules remain in force.
