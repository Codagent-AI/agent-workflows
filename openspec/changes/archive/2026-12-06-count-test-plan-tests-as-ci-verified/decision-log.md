## DECIDE-1: Implementation test placement

- Step — Implementation, checklist checks for review inventory and ranking.
- Question — Where should the new tests go when the named file has room for only two more lines?
- Requirement — Use the existing test box and put tests beside INT-009, subject to the pack's 500-line limit.
- Decision — Keep INT-009 in place and use the existing sandbox in the sibling `tests/review-ci.test.ts`. The checklist evidence names the tests in that file.
- Alternatives — Extend the existing file past its limit or move unrelated tests to another file.
- Rationale — The pack directs contributors to add a sibling test file when the original is full. The same Bun suite runs both. See `evidence/test-placement.txt`.
- What breaks if it is wrong — A test runner scoped only to the original file would miss the added cases. The approved command runs the entire tests directory.

## DECIDE-2: Implementation citation token boundaries

- Step — Implementation, CHECK-2.
- Question — Should a hyphenated string containing a defined ID qualify?
- Requirement — A citation must name a defined ID as a whole token.
- Decision — Treat letters, digits, underscores and hyphens as token characters. Markdown delimiters and punctuation such as parentheses and periods separate tokens.
- Alternatives — Use a word boundary, which would accept an ID embedded in an extended hyphenated token.
- Rationale — The test IDs themselves are hyphenated. The chosen boundary covers Markdown citations and rejects a longer identifier. See `evidence/CHECK-2.log`.
- What breaks if it is wrong — A valid citation joined to additional hyphenated text could miss CI credit, or a partial ID could wrongly earn it.

## DECIDE-3: Implementation dry-run fixture scope

- Step — Implementation, verification.
- Question — Does this script-only change need a new workflow dry-run fixture?
- Requirement — The pack uses dry-run fixtures for workflow checks and branch changes, and Bun tests for shared library behavior.
- Decision — Exercise the changed inventory and existing ranking through the approved Bun tests and run the existing dry-run fixtures. Keep fixture inputs and workflow stubs as written.
- Alternatives — Change a stubbed ranking input to model the newly credited row, or add a fixture that creates CI and checkout state for the real ranking script.
- Rationale — No workflow node, wiring, or branch condition changed. The existing fixtures stub preparation and ranking, so changing their ranking data would verify the stub rather than the new rule. The test plan names the Bun tests for this rule. See `evidence/test-placement.txt`.
- What breaks if it is wrong — A regression specific to the workflow graph could go undetected by the new tests. The existing dry-run fixtures cover the unchanged graph.

## DECIDE-4: Acceptance, round 1 — test-plan heading and path-token scope

- Step — Acceptance exploration, round 1; markdown representation and citation parsing.
- Question — Should an exact `### INTEG-<n>:` line inside a fenced example define a test-plan test, and should an ID occurring as a token inside a nonexistent path such as `tests/INTEG-1.ts` earn CI credit?
- Requirement — The proposal says a row must name a test-plan test defined in `test-plan.md`; the design specifies test headings and whole-token citations, but does not say whether fenced examples count as definitions or path components count as citations.
- Reading tested — The live inventory returned `list` for `INTEG-9` when that exact heading appeared inside a fenced-example text fixture; it also returned `list` for `tests/INTEG-1.ts` although that path did not exist. Evidence: `acceptance-commands/round-1/inventory-and-ranking.json.txt` and the repeatable fixture in `.archon/scratch/acceptance-test/exercise.ts`.
- Alternatives — Treat every matching heading line in the plan as a definition and every whole-token occurrence in either cell as a citation; or ignore fenced examples and require the ID to be cited independently of a path.
- Rationale — Both readings are plausible from the approved wording. The implementation report also flags the path case for human confirmation. No acceptance expectation is selected here.
- What breaks if wrong — Example IDs or nonexistent paths could move a row to Not tried live without an actual CI test; stricter parsing could leave a legitimately cited plan test red.
