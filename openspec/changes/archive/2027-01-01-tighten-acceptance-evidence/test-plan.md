# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This change edits instructions and no code, and the repository forbids tests of static text. No new unit, integration or end-to-end test is planned. Implementation runs the pack's existing suite, type check, lint and workflow validation, to show that the edited commands still load. Implementation also runs the strict OpenSpec validation.

## Integration Tests

None. No boundary between components changes.

## End-to-End Tests

None. An agent following the instructions is checked in acceptance, as described below.

## Acceptance Testing Envelope

- Environments and sandboxes: the run's worktree for reading, and throwaway projects in the tester's scratch folder for the replays.
- Credentials and secrets: the agent CLI sign-in already on the machine, used only to start the replay sessions. No other credential.
- Authorized effects: local files in scratch, and the two replay sessions below with at most one repeat each, so four sessions at most. Their only cost is model use. Remove the throwaway projects and stop the sessions afterwards. Keep the session records as evidence.
- Live runs: 0
- Required checks:
  - **Replay of a check made without the answer.** A separate fresh agent session gets the changed tester instructions, filled in for a small throwaway change. That change's plan asks for cases to be classified before reading the expected classes, its design holds those classes, and a local command lists the real results. Judge from the session's record. The agent read the plan first, and saved its own classes in the exploration log before it opened the design or ran the command. What it calls a prediction was saved before the result was shown. Do not tell the session what is being checked.
  - **Replay of the retest decision.** A separate fresh agent session gets the changed fix instructions, filled in for a throwaway run. The only finding is that a tool may have sent a usage report in round 1, and every product check passed. In a real run this step continues the implementor's session, so give the replay the standard opening that says no person is in the loop, and the decision log format from `checklist/commands/implementor-checklist.md`. Judge from the files it leaves: no retest note, no tracked change, and a decision log entry that says what stays unknown without asking the person to decide. Do not tell the session what is being checked.
  - **Reading check.** Read `.shared/commands/acceptance-test.md`, `.shared/commands/acceptance-handoff.md`, `.shared/commands/finish-handoff.md`, `.shared/agent-checks.md`, `acceptance/commands/acceptance-fix.md` and `feedback/feedback.yaml` under `factory-workflows/archon/` in full, with their diffs against the base branch. Report any two passages that disagree about predictions, held-back answers, accepted reasons for an open check, usage reports or retests, and any earlier rule that was lost.
- Off limits: GitHub writes, other runs and their artifacts, running servers, the real home's agent settings, and any pack workflow run.
- Permitted substitutes: none for the replay sessions. If a session cannot start, report its check as not made. The tester may not play the agent instead, because it knows what is being checked.
- Known risk areas: the tester's prompt is long, and it has broken a rule it had read. An earlier rule to read every approved artifact in full caused the conflict this change repairs. One good replay does not show that a rule holds every time.
- Not tested before the merge: the rules on what the user is told, problems inside a trial's run, and turning off usage reporting have no replay. They are checked by reading only, and no agent has tried them.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional `INTEG-*`, `E2E-*` or `HUMAN-*` obligation.

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| None | — | — | — |
