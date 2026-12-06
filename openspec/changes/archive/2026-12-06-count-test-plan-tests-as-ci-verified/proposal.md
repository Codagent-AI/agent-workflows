## Why

In the Archon pack's `codagent-implement-change`, a checklist row that is `not verified` counts as verified by CI when finalize passed CI on the head and the row names an automated test CI runs. Such a row goes on "Not tried live" instead of being a red item. The code gives that credit only when the row's Evidence holds the path of an existing test file (`citesExistingTest` in `factory-workflows/archon/.archon/workflows/codagent/.shared/lib/review-ci.ts`). Rows usually name their tests by test-plan ID (`INTEG-<n>`, `E2E-<n>`) instead, so they miss the credit. In the run for PR #66 (run `f3951c7c-535f-4c51-88ae-8975ff81b23c`), 11 rows (CHECK-2, 6, 8, 9, 11, 12, 13, 23, 36, 45, 46 in `openspec/changes/archive/2026-12-04-fix-review-page-items/checklist.md`) named INTEG tests that CI ran green on the final head, and the round 2 page still ranked all 11 red.

## Outcome

A `not verified` row counts as verified by CI when both hold:

- finalize passed CI on the head (as today);
- the row's Evidence or How to verify names one of these:
  - a test-plan test (`INTEG-<n>` or `E2E-<n>`) defined in the change's `test-plan.md`;
  - an existing test file, as today.

Such a row is tier `list` (goes on "Not tried live") instead of red. The ranking check, which requires these rows to be on the list or in an item, reads the same row tier, so it follows the same rule with no separate logic.

Unchanged:

- Evidence saying the test runs outside CI (`outside CI`, `not run by/in CI`, `excluded from CI`) keeps the row red.
- A row whose check is only an inspection, or a command CI doesn't run, stays red.
- A failed row, a `verified` row, and a row when finalize did not pass CI on the head behave as today.

## How to observe it

- Failure to remove: with a passing finalize CI result on the head, a `not verified` row whose Evidence or How to verify names `INTEG-3` (defined as `### INTEG-3:` in the change's test plan) and no test file path gets tier `red` in the review inventory.
- Success: the same row gets tier `list`, and the ranking check accepts it on the "Not tried live" list. Changing the inputs back (finalize failed, ID not defined in the test plan, or Evidence saying the test runs outside CI) makes it `red` again.
- No change: a row citing an existing test file keeps its credit; a row naming only an inspection stays red.
