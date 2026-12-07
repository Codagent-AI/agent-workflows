## DISPUTE-1: PR comment: bind a numbered issue target to the resolved repository

Status: spec-change

- Comment: `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md` line 40, by coderabbitai. Thread `PRRT_kwDOVpnmKM6-dDrn`.
- Request: Pass the issue resolved at launch into intake so a worktree with a different branch remote cannot read a different repository’s issue with the same number.
- Reason: The mismatch is possible when a launch branch tracks a non-origin remote and a fresh run branch falls back to origin. The approved intake design resolves a bare number through the run checkout and requires only issue and comment reads for that form. Passing the canonical web URL instead would require `resolve:subject` for a numbered launch. Passing a qualified reference without a URL would require a new target form or another input. Either would change the approved interface or capability contract. The owner can decide which contract should cover this case.
