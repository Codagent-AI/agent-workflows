## Outcome check

Run in `factory-workflows/archon/` with `bun test tests/`. Add tests next to the existing `INT-009` test in `tests/review-package.test.ts` (and unit tests of the new ID reader if it is exported), using the existing test box with a committed change folder, a `checklist.md`, a `test-plan.md` and `artifacts/ci/latest.json` for the passing head. Check the required-item tier of each row (`list` or `red`):

- A `not verified` row whose Evidence names `INTEG-1` and no file path, with `### INTEG-1:` in the test plan, is `list`; the same for `E2E-1`.
- The same ID in How to verify instead of Evidence is `list`.
- An ID not defined in the test plan (`INTEG-9`), a prefix of a defined ID (`INTEG-1` when only `INTEG-12` is defined), and a missing test plan are `red`.
- With finalize failed, or CI not passed at the head, every such row is `red`.
- A row with the ID plus "outside CI" (or the other outside-CI phrases) is `red`.
- A ranking that omits a credited row from "Not tried live" and from every item fails the ranking check, and one that lists it passes, with no separate rule for IDs.

## Must keep working

- The existing `INT-009` test (existing test files credited, missing files, markdown and the test plan path not credited, red when finalize failed) and the `review-ranking` tests, including the local-only row.
- A row with only an inspection or an unlisted command stays red; `failed` rows stay red; `verified` rows stay out of the required list.
- Checklists with no `How to verify` column still work.
- `bun run lint` (biome, jscpd, tsc) and the full `bun test tests/` pass.

## Acceptance limits

- Local testing only: the unit and integration tests above and the existing fixture runner (`bun run test:fixtures`) if it applies.
- No live Archon run, forge call, push, or pull request comment; no paid use; no credentials; no change to outside systems or the tracker.
- Tests use temporary directories from the test box. Remove anything created outside the change folder and the test files; leave no stray files, branches or stashes.
