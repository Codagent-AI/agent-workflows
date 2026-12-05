# maintenance-delivery Specification

## Purpose
Defines how a maintenance run delivers its committed change once triage has proceeded, covering behavior changes the work forces, product choices that stop the run, review feedback including a chosen spec edit, and the link from the pull request to the issue, so that maintenance work is delivered by the same steps as any other change.

## Requirements

### Requirement: A forced behavior change is made and recorded
When the outcome cannot be reached without an observable behavior change, and the evidence points to one reasonable result, the implementor SHALL make the change and record a decision in the decision log. The evidence is the change's proposal, design and test plan, the repository's tests, documentation and comments, and any specs that exist. The run SHALL NOT require specs to exist and SHALL NOT create or edit them.

#### Scenario: An upgrade changes an error message
- **WHEN** a dependency upgrade changes an error message and the repository's tests show which message is correct
- **THEN** the implementor updates the code to the correct message and records a decision

#### Scenario: A repository with no specs
- **WHEN** the repository has no specs
- **THEN** the implementor judges from the work item and the repository's tests, documentation and comments, and the run does not fail for lacking specs

#### Scenario: The decision is ranked
- **WHEN** a forced change is recorded in the decision log
- **THEN** the review page ranks it by the same rules as any decision

### Requirement: A product choice blocks the run
When an observable change is needed and two or more reasonable results remain, the implementor SHALL write the question and the options in the blocked record and stop, as in any run. Triage SHALL apply the same standard before the change is written and stop instead.

#### Scenario: Found while implementing
- **WHEN** the implementor finds that the work needs a change with two reasonable results
- **THEN** it records the question and the options in the blocked record and the run stops

#### Scenario: Seen at triage
- **WHEN** triage sees the same choice before writing the change
- **THEN** triage stops and no change is written

### Requirement: Review feedback is handled as in any run
In a review round, a request that stays inside the proposal's outcome SHALL be handled as in any run. A request that needs a product choice SHALL be declined and logged as a dispute, and the reviewer SHALL answer it with the page's usual options, which include a spec edit when the dispute proposes one. The reviewer makes the product choice.

#### Scenario: A request inside the outcome
- **WHEN** a reviewer asks for a different test for the same outcome
- **THEN** the implementor handles it and the plan may be refined

#### Scenario: A request that needs a product choice
- **WHEN** a reviewer asks for behavior the proposal's outcome does not cover and that has more than one reasonable result
- **THEN** the request is declined and logged as a dispute, and the page asks the reviewer how to settle it

### Requirement: A chosen spec edit follows the archive's state
A spec edit the reviewer chooses on a maintenance change SHALL follow the `change-archive` rule for a chosen spec edit. While the change is not archived, the round SHALL stop declaring `skip_specs` in the change's `.openspec.yaml` and write the edit as a delta under the change's `specs/`, and the archive SHALL merge it. After the archive, the round SHALL edit `openspec/specs/` directly and not archive again.

#### Scenario: Edit before the archive passes
- **WHEN** a reviewer chooses a spec edit and the change is not archived
- **THEN** the change no longer declares `skip_specs`, holds the delta, passes validation and is archived with the delta merged into the specs

#### Scenario: Edit after the archive
- **WHEN** a reviewer chooses a spec edit and the change is already archived
- **THEN** the round edits `openspec/specs/` directly, the archived change keeps its `skip_specs` declaration, and the archive's dispute log records the edit

#### Scenario: A repository with no specs folder
- **WHEN** the spec edit is applied in a repository that has no `openspec/specs/` folder
- **THEN** the specs folder is created with the edit, whether the change was archived or not

### Requirement: The checklist covers the outcome
When the change has no specs, the checklist SHALL take its rows from the proposal's outcome, the observation that tells success from nothing having changed, and what the test plan says must keep working. A row MAY cite those documents in place of a spec.

#### Scenario: A change with no specs
- **WHEN** the checklist is written for a change that declares `skip_specs`
- **THEN** it has a row for the outcome and a row for each thing the test plan says must keep working

### Requirement: The pull request closes the issue
When the work item is an issue, every version of the pull request description SHALL give the issue's URL with a closing keyword, from the draft through each review page and the merge. Merging closes the issue when it is on the same host as the repository; an issue on another host, such as a separate tracker, stays open and has to be closed there. A later rewrite of the change summary SHALL NOT remove the line. A work item that is plain text SHALL have no link.

#### Scenario: An issue
- **WHEN** the work item is an issue
- **THEN** the description closes the issue's URL with a closing keyword

#### Scenario: An issue on another host
- **WHEN** the issue is on a different host than the repository
- **THEN** the description still gives its URL, and merging does not close it

#### Scenario: A later review page
- **WHEN** a review page is published after the draft, or the summary is rewritten after feedback
- **THEN** the description still closes the issue's URL

#### Scenario: Plain text
- **WHEN** the work item is plain text
- **THEN** the description has no issue link

### Requirement: The existing workflow is unchanged
The maintenance workflow SHALL deliver through the same checklist, implementation, audit, review, draft pull request, acceptance, archive and finalize steps as `codagent-implement-change`. Adding it SHALL NOT change that workflow's behavior.

#### Scenario: The existing workflow runs as before
- **WHEN** `codagent-implement-change` runs on an approved change with specs
- **THEN** every step behaves as it did before this change
