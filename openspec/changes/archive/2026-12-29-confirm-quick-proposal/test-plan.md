# Test Plan

## Coverage Strategy

This change edits instructions, a skill description, specs and docs for the define-openspec-change plugin, in `human-workflows/openspec/`. It changes no code. The root `AGENTS.md` forbids tests of static content, so it adds no unit, integration or end-to-end test. The existing suites already cover how the server picks the text for a mode, fills placeholders, and refuses bad markers. They load the real `plugin/workflow.yaml`, so `npm run check` in `human-workflows/openspec/server` also shows that the edited file still loads. Implementation and CI run it.

## Integration Tests

None.

## End-to-End Tests

None.

## Acceptance Testing Envelope

- Environments and sandboxes: a throwaway git repository in a temporary folder, with an `openspec/` folder, and the committed `plugin/server.mjs` from the branch, driven over stdio.
- Credentials and secrets: none needed.
- Authorized effects: files in the temporary folder only. Remove it afterwards.
- Live runs: 0. No agent sessions, no reviewer runs and no Archon launch.
- Required checks:
  - With the server from the branch, start a quick define and an interactive define in the throwaway repository, and read the text that `next_step` returns. The quick proposal step asks for the confirmation after the review and before the completing call, and no other sentence in it says the opposite. A later quick step has the rule that the confirmed proposal stands, and no new request for approval.
  - Compare the interactive text of each step with what `main` returns. It is the same.
  - Read the quick texts, the skill description, the README, `AGENTS.md`, the docs and the `quick-define` spec's Purpose together. They agree on when quick mode asks for the confirmation.
- Off limits: the person's own checkout, their Archon home, their installed plugins, and the other changes under `openspec/changes/`.
- Permitted substitutes: a stub `acpx` and a stub crosscheck config, as the existing server tests use, where starting a define needs them.
- Known risk areas: quick text that tells the agent not to ask, close to text that tells it to ask. Accepted limitation: no agent has tried the new instructions, so whether an agent stops for the confirmation, handles requested changes, and stays quiet in later steps is untested.

## Human-Only Testing

None.

## Coverage Map

No requirement has an additional `INTEG-*`, `E2E-*` or `HUMAN-*` obligation.
