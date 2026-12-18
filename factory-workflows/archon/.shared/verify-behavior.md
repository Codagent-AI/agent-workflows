# Verify Behavior

## Writing the checklist

Read the change's proposal, specs, design, and test plan, but not the code. For each behavior the
spec describes, including its error, failure, and cleanup cases, say how you will verify it: an
automated test (unit, integration, or end-to-end), a scripted command whose exit code or output
decides the result (such as a build, lint, or verify script), or inspection of the code or files.
When the approved change has no specs, write a row for the proposal’s outcome and the observation that
distinguishes success from no change. Write a row for each thing the test plan says must keep
working. Cite the proposal or test plan in the Spec reference cell.

Never plan a check in which an agent operates the product as a user would; that testing happens
once, in acceptance testing after implementation. Do not cite the test plan's acceptance (`JOURNEY-` or legacy `AT-`) or
human-only (`HUMAN-` or legacy `HT-`) tests as a check, and add no rows for them. Several behaviors may share one
check. Choose the fastest check that would fail if the behavior broke: inspection or a unit or
component test where one can show it, and an integration or end-to-end test only where the
behavior exists only across processes, a real browser, or the built product. Plan no integration or
end-to-end tests beyond those the test plan names; cite a named test's ID for the behaviors that
need it, and add a row for any such test that no behavior covers. Write the checklist where
you were asked to, or else as `checklist.md` beside the change's spec, in one table:

| ID | Behavior | Spec reference | How to verify |
|---|---|---|---|
| CHECK-1 | An unknown route shows the not-found page | specs/routing.md, "Unknown route" | Router unit test |

## Recording evidence

After building, add the columns Code, Evidence, and Status.

- Run each check and save its output to a file in the evidence directory you were given, or else
  in `evidence/` beside the checklist: a test log, command output, or, for something that can only
  be inspected, a note of what you looked at.
- Put the evidence file names, in backticks, in the Evidence column. Status holds exactly one of
  `verified`, `failed`, or `not verified`, and nothing else. For `failed`, Evidence says what
  fails; for `not verified`, it says why you could not run the check.
- Never mark a behavior verified unless you ran its check.
- Mention no acceptance (`JOURNEY-` or legacy `AT-`) or human-only (`HUMAN-` or legacy `HT-`) test ID anywhere in the checklist, not even to
  say a behavior is left to acceptance testing.
- Evidence can come from the one broader test run and from targeted runs of single tests; never
  rerun a whole suite only to refresh evidence.
- After any code or file change, rerun the check of every dependent row, one command per check,
  using `timeout 600 <command>`. Update its Evidence and Status. If the check times out, mark
  it `not verified` and name the timeout. If it fails, fix the cause and rerun it or mark it
  `failed` and say what failed.
- Do the setup named by that check's test-plan entry within its approved limits. Undo it
  afterwards even when the check fails. If required setup needs a person, mark the row
  `not verified` and name what is missing.
- A test a CI suite runs can be left to CI. Mark the row `not verified` and name the CI coverage.
  Avoid running a suite to refresh evidence. Unaffected rows keep their evidence.

## Live checks

A test-plan entry with live effects describes what a run changes, including setup and cleanup.
Run a live test only when a step asks for it by name, and use the opt-in command from its Execution
field. An entry without live lines is local. A live test is covered by CI only when the plan says
`Live in CI: yes`.

Before setup or any live effect, read `$ARTIFACTS_DIR/live-runs.md`. Count its `automated` lines for
this test against the entry's `Live runs`. If no run is left, skip the test and mark its row
`not verified` with the exhausted allowance as the reason. Otherwise append one line before
starting, for example `- review-fix | E2E-2 | automated`. Each retry takes another line and run.
Cleaning up does not restore allowance. Keep the record through resumes and feedback rounds.
The authorized CI runs are outside this record. When the person explicitly requests an extra run
in a review-page answer, record that run with the share `requested by the person`.
