# Spec Delta

## MODIFIED Requirements

### Requirement: The run ends in one of three states
The run SHALL end as succeeded, needs attention, or failed.

#### Scenario: Merged
- **WHEN** the reviewer chooses Merge and the merge succeeds
- **THEN** the run completes with outcome succeeded, whatever the page's items were

#### Scenario: Succeeded
- **WHEN** the review page is off, acceptance converged, the archive succeeded, finalize passed
- **THEN** the run completes with outcome succeeded, and the pull request description's state line says the run succeeded

#### Scenario: Needs attention
- **WHEN** the review page is off, but acceptance did not converge, the archive failed, or finalize failed
- **THEN** the run completes with outcome failed, and the pull request description's state line says the run needs attention

#### Scenario: Failed
- **WHEN** a major blocker stops the run before its review page is written: the definition stays invalid after its repairs, the implementation is blocked before the pull request or the completion loop reaches a limit, a check before the pull request or in the acceptance rounds still fails after its repair, a push in acceptance, finalize or a feedback round still fails, or the review page cannot be written
- **THEN** the run fails

#### Scenario: Agent fails in a review round
- **WHEN** an agent in a review round fails outright
- **THEN** the run fails, and resuming it continues that round

### Requirement: The run merges only when the reviewer chooses Merge
The workflow SHALL merge the pull request only on the reviewer's merge answer, and never on its own. When the review page is off, or the run is cancelled while it waits, the pull request SHALL stay open and unmerged.

#### Scenario: Reviewer chooses Merge
- **WHEN** the reviewer chooses Merge on the current page
- **THEN** the workflow merges the pull request at the head that page showed

#### Scenario: Run ends
- **WHEN** the run ends without the reviewer's merge answer, because the review page is off or the run was cancelled while it waited
- **THEN** the pull request is open and not merged by the workflow
