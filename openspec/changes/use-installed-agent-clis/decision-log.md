## DECIDE-1: Keep the existing treatment of empty PATH entries

**Step** — Implementation.

**Question** — Does the new absolute-path lookup also make empty PATH components search the server's current folder?

**Requirement** — Select the first installed CLI on PATH, resolve relative directories from the server's folder, and preserve the existing availability rules for agy and the prerequisite tools.

**Decision** — Preserve the lookup's existing treatment of empty components as skipped. Resolve explicit relative directories, including `.`, against the server's folder.

**Alternatives** — Treat empty components as an implicit current directory, either in the shared lookup or just for Claude and Codex.

**Rationale** — The approved design shares lookup behavior with the existing prerequisite and agy checks. The prior lookup explicitly skips empty entries. See `evidence/decision-existing-path-and-agy.txt`.

**If wrong** — A CLI available only through an implicit current directory needs an explicit `.` on PATH or an override. Changing the shared behavior could start a reviewer or recognize a prerequisite that the plugin previously skipped.

## DECIDE-2: Keep the existing agy launcher

**Step** — Implementation.

**Question** — The proposal describes agy as running directly. How should that apply to the existing acpx command line for agy?

**Requirement** — Other reviewers start as before. The plugin names no CLI file for agy and keeps the acpx command line.

**Decision** — Keep `acpx --agent "agy acp"` and the existing PATH availability gate for agy.

**Alternatives** — Bypass acpx to spawn agy directly, or set a CLI override for agy.

**Rationale** — The current launcher already directs acpx to the installed agy command. The approved scenario preserves it. See `evidence/decision-existing-path-and-agy.txt`.

**If wrong** — A caller expecting a standalone agy invocation would still see acpx as the immediate child. A launcher change could break the existing ACP command and event handling.

## DECIDE-3: Round 1 acceptance — use the Claude Code MCP identity for the invalid Codex override

**Step** — Acceptance triage, round 1.

**Question** — Why did the invalid `CODEX_PATH` scenario return `trust_record_unreadable` before starting a reviewer?

**Requirement** — A nonexistent Codex override must reach the adapter and surface a failed reviewer with its error. The test plan sets the lead through the MCP client name. The session folder must already be trusted by the lead CLI.

**Decision** — Correct the synthetic client setup for the retest. Initialize the MCP client as `claude-code`, start the shipped bundle with `CLAUDE_PROJECT_DIR` set to the already Claude-trusted worktree, and pass a nonexistent absolute path in `CODEX_PATH` for this scenario only. Keep the existing lead detection and trust gate.

**Alternatives** — Using a Codex client would normally select Claude when both reviewers are available. Treating an unknown client as Claude would change the trust gate and could start reviewers under the wrong trust record.

**Rationale** — The round report says the synthetic client reached the trust refusal. `detectLead` recognizes names beginning with `claude` or `codex`, and the trust check runs before reviewer selection. The focused automated run passed the supported identity, unknown-identity refusal, bundled override forwarding, and simulated invalid-override failure cases. See `evidence/acceptance-round-1-client-identity.log`. The live invalid-override case remains for the independent tester.

**If wrong** — An unrecognized client or untrusted folder stops the test before the adapter reads `CODEX_PATH`. A run led by Codex may review with Claude and never exercise the override.

## DECIDE-4: Round 2 acceptance — ACCEPT-1 needs a live-run decision

**Step** — Acceptance triage, round 2.

**Question** — How should the invalid `CODEX_PATH` journey be resolved after the tester reported that all six live crosschecks were used?

**Requirement** — The approved test plan caps live crosschecks at six across acceptance rounds and counts an invalid override against that cap. The crosscheck spec requires a failed reviewer with the adapter error for a nonexistent override.

**Decision** — Keep the approved live-run cap. The live invalid-override journey remains unverified. Round 2 reported an acceptance impediment, with no new product defect or CI issue.

**Decision needed from the user** — Authorize one additional live crosscheck for the invalid override, or explicitly accept the existing automated evidence for this journey.

**Alternatives** — The corrected synthetic client setup can be used for one live attempt after explicit authorization. The existing fake-acpx test can support acceptance if the user accepts that coverage in place of a live attempt.

**Rationale** — The round 2 report states that the six-run allowance is exhausted and that the previous attempt did not reach reviewer startup. The focused automated test already verified the nonexistent override produces a failed reviewer, names the path, attempts launch once, and lets another reviewer finish. See `evidence/acceptance-round-1-client-identity.log`. That result covers plugin handling with fake acpx.

**If wrong** — Counting the previous trust refusal as an adapter test would leave real failure behavior unobserved. Starting another live crosscheck without authorization would exceed the approved limit.
