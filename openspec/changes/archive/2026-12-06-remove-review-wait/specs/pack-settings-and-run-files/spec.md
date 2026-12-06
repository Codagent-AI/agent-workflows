# Spec Delta

## ADDED Requirements

### Requirement: Every other value is a pack setting
Every value other than `change_name` SHALL come from a pack setting with a default for an OpenSpec repository.

#### Scenario: Project overrides a setting
- **WHEN** `.archon/packs/codagent.yaml` under `settings:` sets `acceptance_rounds: 5`
- **THEN** the run uses it

#### Scenario: One run overrides a setting
- **WHEN** a launch passes `--input <setting>=<value>`
- **THEN** the value reaches the workflows the run includes, because the including workflow passes each setting on

#### Scenario: Invalid review strategy
- **WHEN** `review_strategy` is neither `builtin` nor `none`
- **THEN** the run is refused before any node runs

#### Scenario: Invalid stop point
- **WHEN** `stop_after` is neither `finish` nor `acceptance`
- **THEN** the run is refused before any node runs

### Requirement: A run can stop after the acceptance rounds
With `stop_after: acceptance`, the workflow SHALL end after the acceptance rounds and the recheck of the rows still not verified, without committing the logs, archiving the change, finalizing the pull request, publishing the review package or waiting for the reviewer, and its outcome SHALL be succeeded exactly when acceptance converged. With the default, `finish`, every step SHALL run.

#### Scenario: Acceptance converges
- **WHEN** a launch sets `stop_after: acceptance` and acceptance converges
- **THEN** the run succeeds, with its pull request a draft and the change unarchived

#### Scenario: Acceptance does not converge
- **WHEN** a launch sets `stop_after: acceptance` and acceptance does not converge
- **THEN** the run's outcome is failed, and no review package is written

#### Scenario: Review page is on
- **WHEN** a launch sets `stop_after: acceptance` with `review_page` on
- **THEN** the run writes no review page and does not wait

## MODIFIED Requirements

### Requirement: A maintenance launch needs only the target
A launch of `codagent-implement-maintenance` SHALL need only `target`. Every other setting SHALL keep the name and default it has for `codagent-implement-change`, and SHALL work the same way, including `stop_after`, `review_page` and `acceptance_rounds`.

#### Scenario: Defaults
- **WHEN** a launch gives only `target`
- **THEN** the allowed acceptance rounds are 3, the review page is on, as for `codagent-implement-change`

#### Scenario: Stop after acceptance
- **WHEN** a launch sets `stop_after: acceptance` and acceptance converges
- **THEN** the run succeeds, with its pull request a draft and the change unarchived

### Requirement: The review page is a setting
The `review_page` setting SHALL default to `true`, which makes the run rank, review and publish the review page. With `false`, the run SHALL make no ranking, page review or page, run no feedback round and not wait.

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
- **WHEN** a launch sets `review_page: false`
- **THEN** the run ends after finalize with a pull request description that has no page links, and does not wait

#### Scenario: Page off and the archive failed
- **WHEN** `review_page` is off and the archive failed after its repairs
- **THEN** the run's outcome is failed, and the state line says the run needs attention and names the archive

## REMOVED Requirements

### Requirement: Every other value comes from a pack setting
**Reason**: The requirement and its scenarios named the removed review wait. Its content moves to "Every other value is a pack setting", with the wait taken out.
**Migration**: Read "Every other value is a pack setting".

### Requirement: A run can end after the acceptance rounds
**Reason**: The requirement and its scenarios named the removed review wait. Its content moves to "A run can stop after the acceptance rounds", with the wait taken out.
**Migration**: Read "A run can stop after the acceptance rounds".

### Requirement: The review wait is a setting
**Reason**: A run that publishes its review page now always waits for the reviewer. A setting that ended the run after publishing, with a page that showed no buttons, has no use. `stop_after: acceptance` and `review_page: false` still skip the page and the wait.
**Migration**: Remove `review_wait` from `.archon/packs/codagent.yaml` and from any `--input review_wait=...`. To end a run without a wait, set `review_page: false` or `stop_after: acceptance`.
