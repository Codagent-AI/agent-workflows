## Why

Source: https://github.com/Codagent-AI/agent-workflows/issues/77

During acceptance the pack's CI report said `passed` and listed skipped jobs, including the test suite, under "Passing Checks". Only two minor jobs had succeeded. The pull request was still a draft, the target repository skips its test jobs on drafts, and the forge classifies a skipped check as green. The full suite ran only at finalize, so a real failure would have surfaced after acceptance, and nothing in the acceptance report made the skip visible.

## What Changes

In the CI report the pack renders:

- Skipped checks are listed under their own heading, not under "Passing Checks".
- The status line says how many checks were skipped, for example `## CI Status: passed, 3 skipped`.

Skipped checks still do not block acceptance or finalize, so repositories that skip jobs on purpose (path-filtered CI, tests skipped on draft pull requests) keep working.

Out of scope, as the issue states: identifying which jobs are tests, and giving a run whose tests were all skipped a status other than `passed`.

### How to observe the fix

Render the report for a wait whose checks are some successful and some skipped.

- Now: the first line is `## CI Status: passed`, and the skipped checks appear under "Passing Checks".
- Fixed: the first line is `## CI Status: passed, <n> skipped` with the number of skipped checks, those checks appear only under the skipped heading, and the successful checks stay under "Passing Checks". The wait's status is still `passed` and finalize reports no problem for the skipped checks.

## Impact

- `factory-workflows/archon/.archon/workflows/codagent/.shared/lib/ci-report.ts` and a bun test for it.
- Every report rendered from it: the acceptance round reports (`ci/round-<n>.md`), the finalize reports and the CI report text given to the finalize fixer.
- No change to the structured CI result, the wait's status values, the workflow YAML, commands or specs.
