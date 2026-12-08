## DISPUTE-1: PR comment: Recheck each role immediately before its alias write

- Thread `PRRT_kwDOVpnmKM7BAj-f`, by coderabbitai on `human-workflows/codagent/plugin/skills/setup/SKILL.md:105` at `e1660bd`.
- The comment asks setup to repeat the binding read after each role's provider add and immediately before that role's individual alias write, to catch an install-scope binding made during the batch.
- The approved design's Applying section specifies one roles-only recheck, then provider additions and sequential alias writes. Adding a check inside the write loop would change the approved sequence and introduce another possible failure during a partially applied batch. It would also leave a race between the last check and Archon's write. The batch behavior stays as approved, and this comment remains open for a design decision.

Settled in review round 1

The reviewer kept the approved single binding recheck before the write batch.

## DISPUTE-2: PR comment: Add the launch gate to the role-binding rationale

- Thread `PRRT_kwDOVpnmKM7BOUpJ`, by coderabbitai on `human-workflows/codagent/plugin/skills/setup/SKILL.md:69` at `8e4cabc`.
- The comment asks the setup plan's Why line to distinguish the default model in a direct Archon run from the launch stop in `implement-on-archon`.
- The reviewer explicitly kept the design's approved Why line and removed the extra launch sentence in review round 1, as recorded in `DECIDE-13`. Adding it back would reverse that copy decision. The launch gate remains described in the launch skill and the Roles and settings guide.
