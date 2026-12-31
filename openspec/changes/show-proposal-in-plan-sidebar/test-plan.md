# Test Plan

## Coverage Strategy

This change edits instructions only: skills, the workflow's prompts, a step file and two documents. No server code changes, so no new automated test is warranted. The repository's hard rule forbids a test of what these files say. The existing server tests already prove that the workflow file loads, that mode sections resolve and that the step file is added.

## Integration Tests

None.

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: the change's own checkout, and temporary folders and repositories the tester creates.
- Credentials and secrets: none are needed.
- Authorized effects: none outside temporary folders.
- Live runs: 0. The person did not ask for one, so acceptance starts no agent session, define or crosscheck.
- Required checks:
  - Get the proposal step's text as the server returns it, in quick mode and in interactive mode, by calling the built server in a temporary repository. Read both. Check that the passage on showing the proposal is in each once, that every point in the design's table says what the sidebar shows and what Start approves, that an agent outside Claude Code is told to use the conversation and nothing about a sidebar, and that no other line in the text contradicts it, the rules on question tools and on where edits go included.
  - Read both entry skills as a Claude Code agent and as a Codex agent would. Check that the path and the line about Claude Code's note are in both, and that the paragraph applies to Claude Code only.
  - Compare the text with each scenario in the three specs, and name any scenario that no instruction covers.
- Off limits: `~/.claude/plans/` and the rest of the user's Claude Code and Codex configuration, other changes under `openspec/changes/`, and running sessions.
- Permitted substitutes: reading the instructions stands in for a live session. The design records what trials on Claude Code 2.1.358 showed.
- Known risk areas:
  - Instructions that compete: the step's older lines on showing the proposal in the conversation, and Claude Code's own notes.
  - Full mode, where `proposal.md` must not hold a draft or an update the person has not approved.
  - Accepted: the sidebar's path is not documented by Claude Code, and the agent cannot tell whether the sidebar opened.

What stays untested: no agent has followed the final instructions in a real define, in Claude Code or in Codex. The trials used a small stand-in skill.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional `INTEG-*`, `E2E-*` or `HUMAN-*` obligation.
