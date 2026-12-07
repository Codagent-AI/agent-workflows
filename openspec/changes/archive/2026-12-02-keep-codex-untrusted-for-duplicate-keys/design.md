# Design

## Plan

The work item suggests ranking entries so that an explicit denial beats an entry with no setting. Do that.

1. In `human-workflows/openspec/server/src/trust.ts`, replace the yes/no `grants` test that `projectsOf` and each `Rule` use with a rank of how strongly an entry withholds trust. For one folder, `projectsOf` keeps the entry with the highest rank, and the earlier one on a tie.
   - Codex, lowest to highest: `trust_level = "trusted"`; no `trust_level`; any other `trust_level`.
   - Claude Code, lowest to highest: `hasTrustDialogAccepted === true`; anything else. This is what it does today.
2. A `trust_level` that is not text ranks with the explicit non-"trusted" values, so it is not dropped in favor of an entry with no setting. `codexTrusts` then refuses the record with `trust_record_unreadable`, as it already does for a single such entry.
3. Update the comment above `projectsOf` to describe the ranking.
4. Leave `codexTrusts` and `claudeTrusts` as they are.
5. Add a regression test to the existing suite `human-workflows/openspec/server/test/bundle.test.ts`, next to "conflicting keys for one folder do not trust it". See `test-plan.md`.
6. Run `npm run build` in `human-workflows/openspec/server` and commit `plugin/server.mjs` with the source. Then `npm run lint` and `npm run check` must pass.

Follow `human-workflows/openspec/AGENTS.md` and the root `AGENTS.md`. Do not raise a lint limit or add a suppression comment. No version bump and no documentation change: `docs/crosschecks.md` does not describe how duplicate keys are merged.

## Why this is the intended behavior

- `openspec/specs/crosscheck-review/spec.md`, "A crosscheck runs only in a folder the session's CLI trusts": for Codex, the first of the folder, repository root and main checkout "that has a level decides, and only `trusted` counts". A folder listed as "untrusted" has a level.
- The comment above `projectsOf` says the key that does not grant trust wins, whatever the order.

An entry with no `trust_level` still wins over a "trusted" one for the same folder, as today.

## Behavior changes

A necessary observable change is in scope only if the evidence points to one reasonable result. Use this definition and the repository's tests, docs, comments and any relevant existing specs as evidence, without requiring specs. If a change is forced and has one reasonable result, record it in the decision log. If there are multiple reasonable outcomes, write the question and the options in the blocked record and stop. Do not create or edit specs.

The one expected change: a Codex folder listed twice, once with no `trust_level` and once with a non-"trusted" one, is now refused (or reported as an unreadable record, for a non-text level) in both key orders, and no longer falls back to the repository root or main checkout.
