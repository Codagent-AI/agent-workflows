# Spec Delta

## MODIFIED Requirements

### Requirement: Agents and scripts share named run files
Agents and scripts SHALL share these files under the run's artifacts folder: `implementation-blocked.md`, `implementation-complete.md`, `decision-log.md`, `dispute-log.md`, `evidence/`, `planned-checklist.md`, `evidence-problems.txt`, `session-report.md`, `live-runs.md`, the acceptance round files, each earlier round's `exploration-log-round-<n>.md` included, `pr-title.txt`, `pr-body.md`, `pull-request.json`, `ci/round-<n>.md` and the review results under `review/`, plus the files of the steps this change adds.

#### Scenario: Evidence problems are recorded
- **WHEN** the evidence check fails
- **THEN** `evidence-problems.txt` lists each problem, and a later passing check removes it

#### Scenario: Decision is recorded
- **WHEN** an agent settles on its own a question the definition did not settle that could change behavior, scope or integration
- **THEN** it appends a `## ` section to `decision-log.md` with the step, the question, the requirement, the decision, the alternatives, the rationale and what breaks if it is wrong

#### Scenario: Dispute is recorded
- **WHEN** the implementor holds that an audit finding is not a violation, or a review cycle ends with a `high` or `medium` finding that is not closed
- **THEN** a `## ` section for it is appended to `dispute-log.md`

#### Scenario: Review result is recorded
- **WHEN** a review ends
- **THEN** its result is in `review/before-pr.md`, `review/acceptance.md` or `review/feedback.md`, for the place it ran

#### Scenario: Completion verdict is recorded
- **WHEN** the completion judge gives a verdict
- **THEN** the verdict and the judgment it closes are recorded in `completion-verdict.json` and `completion-loop.jsonl`, so a resumed run keeps a verdict already given

#### Scenario: Files of the added steps
- **WHEN** the workflows are read
- **THEN** the completion loop uses `completion-problems.txt`, `completion-check.json`, `completion-verdict.json`, `completion-loop.jsonl`, `continue-snapshot.json`, `implementation-remaining.md` and `implementor-response.md`; the archive uses `archive/state.json`; finalize writes `ci/finalize-<n>.md` and `ci/final.md`; and the review package uses `step-results.json`, `review-attention.json`, `review-page-data.json` and `review-package.md`

#### Scenario: Step results are recorded
- **WHEN** the archive or finalize ends, whether it succeeded or failed
- **THEN** `step-results.json` records the outcome, what failed and what is left to do, for the review package

#### Scenario: Page data for the page review
- **WHEN** the page review starts in a round
- **THEN** `review-page-data.json` holds the page data that round will publish, and the edits the review returns are its node's output

#### Scenario: Live run is recorded
- **WHEN** a step is about to run a live test
- **THEN** `live-runs.md` gains a line naming the step, the test and the share the run counts against

### Requirement: A run can stop after the acceptance rounds
With `stop_after: acceptance`, the workflow SHALL end after the acceptance rounds and the push after them, without committing the logs, archiving the change, finalizing the pull request, publishing the review package or waiting for the reviewer, and its outcome SHALL be succeeded exactly when acceptance converged. With the default, `finish`, every step SHALL run.

#### Scenario: Acceptance converges
- **WHEN** a launch sets `stop_after: acceptance` and acceptance converges
- **THEN** the run succeeds, with its pull request a draft and the change unarchived

#### Scenario: Acceptance does not converge
- **WHEN** a launch sets `stop_after: acceptance` and acceptance does not converge
- **THEN** the run's outcome is failed, and no review package is written

#### Scenario: Review page is on
- **WHEN** a launch sets `stop_after: acceptance` with `review_page` on
- **THEN** the run writes no review page and does not wait
