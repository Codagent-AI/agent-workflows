# Verify Behavior

## Checks that compare with a branch

Use the target branch even when the repository’s general instructions name another branch.
Use the `base` in `$ARTIFACTS_DIR/pull-request.json` when that file exists. Before it exists, use
the run’s base branch named in the step’s prompt. Keep a different comparison branch only when
the approved definition makes that branch part of what the check is meant to verify. For example,
keep `release` when the definition requires matching its export format. A version check copied
from repository instructions that assume `main` still uses the target branch.

If a planned row names another branch without that exception, run the check against the target
branch. Cite the output and name the branch you used in Evidence. Keep the planned cells as written.
Handle a failure against the target branch like any other failure. A pass against the wrong branch
cannot verify the row.

Never merge another branch into the work to make a check pass unless the person requests that merge.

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
behavior exists only across processes, a real browser, or the built product.
Name the test, the command, or what will be checked by reading. Never plan a check on the pull
request's CI result. CI starts when the pull request opens, after implementation, and the run checks
it then. When the test plan asks for local and CI results, plan the local run and use its result as
evidence.
Plan no integration or end-to-end tests beyond those the test plan names; cite a named test's ID for the behaviors that
need it, and add a row for any such test that no behavior covers. Write the checklist where
you were asked to, or else as `checklist.md` beside the change's spec, in one table:

| ID | Behavior | Spec reference | How to verify |
|---|---|---|---|
| CHECK-1 | An unknown route shows the not-found page | specs/routing.md, "Unknown route" | Router unit test |

## Recording evidence

For a check that runs an agent, follow `$PACK_DIR/.shared/agent-checks.md`. Record in the row's
evidence anything you added, removed, or changed for the session. If the check is still
inconclusive after its repeat or with no repeat allowed, leave the row `not verified` and
explain why in Evidence. If the repeat settles it, cite the repeat's record and name the
discarded record and why it was discarded. Use the planned method for rows checked by reading.

After building, add the columns Code, Evidence, and Status.

- Run each check and save its output to a file in the evidence directory you were given, or else
  in `evidence/` beside the checklist: a test log, command output, or, for something that can only
  be inspected, a note of what you looked at.
- Put the evidence file names, in backticks, in the Evidence column. Status holds exactly one of
  `verified`, `failed`, or `not verified`, and nothing else. For `failed`, Evidence says what
  fails; for `not verified`, it says why you could not run the check.
- Mark a row `verified` only when every check it names has passed for the current code and the
  row cites each check's saved output. Use `failed` or `not verified` as appropriate and name the
  specific failed or missing check. A local pass does not credit a pending or exhausted live check.
- Mention no acceptance (`JOURNEY-` or legacy `AT-`) or human-only (`HUMAN-` or legacy `HT-`) test ID anywhere in the checklist, not even to
  say a behavior is left to acceptance testing.
- Evidence can come from the one broader test run and from targeted runs of single tests; never
  rerun a whole suite only to refresh evidence.
- After any code or file change, rerun the check of every dependent row, one command per check,
  using `timeout 600 <command>` for local checks. Follow Live checks below for live time limits.
  Update its Evidence and Status. If the check times out, mark
  it `not verified` and name the timeout. If it fails, fix the cause and rerun it or mark it
  `failed` and say what failed.
- Do the setup named by that check's test-plan entry within its approved limits. Undo it
  afterwards even when the check fails. If required setup needs a person, mark the row
  `not verified` and name what is missing.
- A test a CI suite runs can be left to CI when it does not fit the local time limits, or when a
  step after implementation changed code it covers. A live test the test plan assigns to CI can
  also be left to CI. Mark the row `not verified` and name the CI coverage.
  Avoid running a suite to refresh evidence. Unaffected rows keep their evidence.

## Live checks

A test-plan entry with live effects describes what a run changes, including setup and cleanup.
Use the opt-in command from its Execution field and invoke the test by name. An entry without live
lines is local. A live test is covered by CI only when the plan says `Live in CI: yes`.

The implement step runs each planned live test named by a checklist row when the work is ready.
Continue implementation uses the same late schedule, skipping a passing test unless the step's own
change affects it. Other steps run a live test only when their own change affects a row that names
it, to complete a row whose live test never ran, or when the person requests the run.

The time limits for other checks do not apply to live tests. Give the test the time it needs,
including cleanup after failure. Start a test that may take more than ten minutes detached with
output in a log and a timeout that leaves time for cleanup.

Before setup or any live effect, read `$ARTIFACTS_DIR/live-runs.md` and record the attempt:

- For an ordinary automated run, count the test's `automated` lines against its `Live runs`, excluding
  lines ending in `no outside effect`. If no run is left, skip the test and mark its row
  `not verified` with the reason. Otherwise append a line such as `- implement | E2E-2 | automated`.
- An explicit request in a review-page answer approves one run even after the ordinary allowance
  is used. Before starting, check for a `requested by the person` line for that test and feedback
  round. If any such line lacks the `no outside effect` marker, the request is spent. Skip a retry or
  rerun on that request, including after a resume. If the row still lacks passing evidence, record
  the failure or why the check remains unverified. If the request is still available, append
  a line with the share `requested by the person` before starting.

Each retry takes another line.
After an attempt ends, append ` | no outside effect` to your own line immediately if you are
certain it changed nothing outside, including setup. Leave the line unmarked if the attempt was
interrupted or its effect is uncertain; it still counts. Cleaning up does not restore allowance.
Retry a failed attempt only after a change that could make it pass, and check the applicable
allowance or approval again. Keep the record through resumes and feedback rounds. Authorized CI
runs are outside this record.
