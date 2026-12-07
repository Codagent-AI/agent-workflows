# Spec Delta

## ADDED Requirements

### Requirement: The review page is a setting
The `review_page` setting SHALL default to `true`, which makes the run rank, review and publish the review page. With `false`, the run SHALL make no ranking, page review or page, run no feedback round and not wait, whatever `review_wait` says.

#### Scenario: Default
- **WHEN** a launch does not set `review_page`
- **THEN** the run publishes the review page

#### Scenario: Invalid review page
- **WHEN** `review_page` is neither `true` nor `false`
- **THEN** the run is refused before any node runs

#### Scenario: Run stops after acceptance
- **WHEN** a launch sets `stop_after: acceptance` and `review_page: false`
- **THEN** the run ends after the acceptance rounds, as it does with the page on

### Requirement: A run with the page off ends after finalize
With `review_page` off, after finalize a script SHALL write the pull request description with the summary, the issue link when there is one, and the state line, with no page entries, and the run SHALL end. It SHALL succeed when acceptance converged, the archive succeeded and finalize passed, and fail otherwise.

#### Scenario: Page off
- **WHEN** a launch sets `review_page: false` and leaves `review_wait` on
- **THEN** the run ends after finalize with a pull request description that has no page links, and does not wait

#### Scenario: Page off and the archive failed
- **WHEN** `review_page` is off and the archive failed after its repairs
- **THEN** the run's outcome is failed, and the state line says the run needs attention and names the archive

## MODIFIED Requirements

### Requirement: Agent nodes name a role with a tier fallback
Every agent node SHALL name a role alias with a tier fallback.

#### Scenario: Roles and tiers
- **WHEN** the workflows are read
- **THEN** the implementor and the audit use `large`, the tester, the completion judge and the code review use `medium`, the page review uses `@lead` with `large`, and no node names `@crosscheck`

#### Scenario: Alias is unbound
- **WHEN** a role alias has no binding in the launch checkout's config
- **THEN** the node falls back to its tier

### Requirement: Agents and scripts share named run files
Agents and scripts SHALL share these files under the run's artifacts folder: `implementation-blocked.md`, `implementation-complete.md`, `decision-log.md`, `dispute-log.md`, `evidence/`, `planned-checklist.md`, `evidence-problems.txt`, `session-report.md`, the acceptance round files, `pr-title.txt`, `pr-body.md`, `pull-request.json`, `ci/round-<n>.md` and the review results under `review/`, plus the files of the steps this change adds.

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

### Requirement: The review wait is a setting
The `review_wait` setting SHALL default to `true`, which makes the run wait for the reviewer after publishing. With `false`, the run SHALL end after publishing, as it did before the wait existed. It SHALL have no effect when `review_page` is off.

#### Scenario: Default
- **WHEN** a launch does not set `review_wait`
- **THEN** the run waits for the reviewer after publishing

#### Scenario: Evaluation turns it off
- **WHEN** a launch passes `--input review_wait=false`
- **THEN** the run ends after publishing without waiting

### Requirement: The review rounds keep their files
The run SHALL keep in its artifacts folder `review-page-round-<n>.html` for each round's page, `review-page.html` as the latest page at its fixed address, `review-answers-round-<n>.json` for each answer the run accepted, and `acceptance-journeys/round-<k>.json` for the journeys each acceptance round exercised, numbered from 1.

#### Scenario: Two rounds
- **WHEN** the reviewer sent feedback from round 1 and round 2's page is written
- **THEN** the folder holds `review-page-round-1.html`, `review-page-round-2.html`, `review-answers-round-1.json`, and `review-page.html` showing round 2

#### Scenario: First acceptance round
- **WHEN** the first acceptance round records its journeys
- **THEN** they are in `acceptance-journeys/round-1.json`

### Requirement: A maintenance launch needs only the target
A launch of `codagent-implement-maintenance` SHALL need only `target`. Every other setting SHALL keep the name and default it has for `codagent-implement-change`, and SHALL work the same way, including `stop_after`, `review_wait`, `review_page` and `acceptance_rounds`.

#### Scenario: Defaults
- **WHEN** a launch gives only `target`
- **THEN** the allowed acceptance rounds are 3, the review page is on and the review wait is on, as for `codagent-implement-change`

#### Scenario: Stop after acceptance
- **WHEN** a launch sets `stop_after: acceptance` and acceptance converges
- **THEN** the run succeeds, with its pull request a draft and the change unarchived
