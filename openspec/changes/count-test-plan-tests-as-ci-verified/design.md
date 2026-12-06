## Context

`checklistItems` in `factory-workflows/archon/.archon/workflows/codagent/.shared/lib/review-inventory.ts` builds the required review items from the checklist. A `not verified` row gets tier `list` when `checked` (finalize step ok and `passedFinalizeChecks`) and `citesExistingTest(exec, evidence)` hold, otherwise `red`. `citesExistingTest` in `review-ci.ts` returns false on an outside-CI phrase and otherwise looks for a path in the Evidence cell that `isTestPath` accepts and that exists as a blob at `HEAD`. `review-package.ts` consumes the resulting `list` tier (placement, and the ranking check at its `expected.tier === 'list'` branches); it does not decide the credit itself.

The work item gives no implementation plan, so this plan fills the gap.

## Changes

1. In `review-ci.ts`, add a function that reads the test-plan IDs defined in a change's `test-plan.md`: the IDs in headings of the form `### INTEG-<n>:` and `### E2E-<n>:` (the format every test plan uses). Take the plan text as a parameter; the caller reads it with `readText`, which already returns an empty string for a missing file.
2. Change `citesExistingTest` (rename only if it reads better, e.g. `citesCiTest`) to take the row's Evidence and How to verify text plus the defined plan IDs:
   - return false if either text matches the existing outside-CI pattern;
   - return true if either text names a defined plan ID as a whole token (`INTEG-1` must not match `INTEG-12`);
   - otherwise keep the existing file-path test, now over both texts.
3. In `checklistItems`, read `${changeFolder}/test-plan.md` once, collect the defined IDs, read the `How to verify` cell (it may be absent in a checklist without that column; treat as empty) and pass both cells. Keep the rest, including the `tests: evidence` field, as is.
4. Do not touch `review-package.ts`: the ranking check already follows the row tier.
5. Add tests (see test-plan.md). Delete any test of static content in test files touched, per the repository's AGENTS.md rule.

## Behavior changes

The observable change is the one the work item asks for: rows that name a defined test-plan test now count as verified by CI. No other observable change is intended. If the implementor finds that another observable change is forced, such as a different page for a row that cites no test, then:

- if the evidence (this change, repository tests, docs, comments, existing specs) points to one reasonable result, make that change and record it in the decision log;
- if there are multiple reasonable outcomes, write the question and options in the blocked record and stop.

Maintenance implementation never creates or edits specs. The existing `review-handoff` scenarios "Unverified row has a named test" and "Named test outside CI" already describe this behavior and stay as they are.

## Departures from the work item

None.
