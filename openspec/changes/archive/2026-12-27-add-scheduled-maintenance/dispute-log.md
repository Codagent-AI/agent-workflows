No entries.

## DISPUTE-1: Updating a behind Mac checkout without a fork sync

Status: spec-change

Request: Run the local Archon upgrade when the Mac checkout is behind fork dev and the cycle has no sync to merge.

Approved requirement: “Archon on the Mac is updated after the sync” authorizes an unattended update after a sync merges, subject to the local safety gates. A cycle with nothing new ends.

Spec edit: In openspec/specs/scheduled-maintenance/spec.md, append to “Archon on the Mac is updated after the sync”: “When no fork sync is needed and the Mac checkout is behind the verified fork dev, the cycle SHALL apply the same local update procedure and safety gates before ending, even when the survey finds no other work.” In “A cycle covers the fork, dependencies, security and outside tools,” qualify the no-update outcome so any required local Archon fast-forward happens before the cycle ends.

## DISPUTE-2: Reusing approval for a recurring trial failure

Status: spec-change

Request: Ask about an unchanged external trial failure once at merge, then avoid asking again in later cycles.

Approved requirement: “Setup is tried before this repository’s update merges” requires the session to ask about outside-release or persistent trial failures. “Routine results merge without the maintainer” requires passing trials.
