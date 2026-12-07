## Context

Paths are relative to `factory-workflows/archon/`. Read its `AGENTS.md` before changing it.

- `.shared/lib/ci.ts` (under `.archon/workflows/codagent/`) turns each forge check into a `Check` with `state` (the forge's classification) and `detail` (the vendor's own word: `nativeResult ?? nativeState`).
- Archon's forge classifies `success`, `neutral` and `skipped` all as `green`. A skipped GitHub check run therefore arrives with `state: 'green'` and `detail: 'skipped'`, and lands in `passedChecks`.
- `.shared/lib/ci-report.ts` `renderReport` writes `## CI Status: <status>` and lists all of `passedChecks` under "Passing Checks". Every CI report the pack writes goes through it (`scripts/wait-ci.ts`, `lib/finalize.ts`, `lib/finish-run.ts`).

## Plan

The work item gives the scope but no implementation steps. Make the change in `renderReport` only:

1. Split `result.passedChecks` into the skipped ones (`detail === 'skipped'`) and the rest.
2. List the rest under "Passing Checks", as now. List the skipped ones under their own `### Skipped Checks` heading, in the same line format. As with the other sections, a heading with no entries is left out, so a run whose green checks were all skipped has no "Passing Checks" section.
3. When at least one check was skipped, append `, <n> skipped` to the status line: `## CI Status: passed, 3 skipped`. Do this for whatever the status is, since the count is a fact about the checks and not about the verdict. With none skipped, the line is unchanged.
4. Add bun tests, per "With any change to `.shared/lib/`, add or change a bun test". `tests/ci.test.ts` is close to the 500-line lint limit; put cases that do not fit in a new `tests/<name>.test.ts`.

## Decisions

- **Sort in the renderer, not in the wait.** `CiResult.passedChecks` keeps the skipped checks. `isSettled` in `ci.ts` needs every check to be passed before it ends the wait early, and `finalizeProblems` reports anything in `pendingChecks` or `failedChecks`; moving skipped checks out of `passedChecks` would risk making them block or wait, which the work item rules out. `ci.ts` is also at the 300-line lint limit.
- **Only `skipped` counts as skipped.** `neutral` is also green but is not a skip, so it stays under "Passing Checks".
- **The `status` value stays as it is.** Only the report's status line gains the count. The `status` field in the node output and in `ci/latest.json` drives workflow branches and finalize checks, and must stay one of the existing values.
- **Nothing else reads the skip.** `passedFinalizeChecks` in `lib/review-ci.ts` keeps treating the finalize result as it does now. Changing what a run with skipped tests means is outside this work item.

## Behavior changes

A necessary observable change is in scope only if the evidence points to one reasonable result. The evidence is this definition and the repository's tests, docs, comments and any relevant existing specs; specs are not required. When such a change is forced, record it in the decision log. When there are multiple reasonable outcomes, write the question and the options in the blocked record (`implementation-blocked.md`) and stop. Do not create or edit specs.
