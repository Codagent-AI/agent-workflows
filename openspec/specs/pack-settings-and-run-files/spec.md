# pack-settings-and-run-files Specification

## Purpose
Defines the pack's settings and inputs, how agent roles are named, how a failed check is repaired, and the files a run shares between its agents and scripts.

## Requirements

### Requirement: A launch needs only the change name
A launch of `codagent-implement-change` SHALL need only `change_name`.

#### Scenario: Defaults suit an OpenSpec repository
- **WHEN** a launch gives only `change_name`
- **THEN** the change folder is `openspec/changes/<change_name>`, and the allowed rounds are 3

### Requirement: Later nodes read the derived folder
Every node after input validation SHALL read the derived folder.

#### Scenario: Folder is read from validation
- **WHEN** a later node needs the change folder
- **THEN** it takes the value that input validation printed

### Requirement: Agent nodes name a role with a tier fallback
Every agent node SHALL name a role alias with a tier fallback.

#### Scenario: Roles and tiers
- **WHEN** the workflows are read
- **THEN** the implementor and the audit use `large`, the tester, the completion judge and the code review use `medium`, the page review uses `@lead` with `large`, and no node names `@crosscheck`

#### Scenario: Alias is unbound
- **WHEN** a role alias has no binding in the launch checkout's config
- **THEN** the node falls back to its tier

### Requirement: Agent nodes name no provider, model or effort
No agent node SHALL name a provider, model or effort.

#### Scenario: Binding decides
- **WHEN** a node runs
- **THEN** the launch checkout's alias binding decides provider, model and effort

### Requirement: Every agent node sets its context
Every agent node SHALL set `context` to `fresh` or to a resume of a named node.

#### Scenario: Repair resumes its role
- **WHEN** a repair for the implementor's step runs
- **THEN** it resumes that step's session instead of starting a new one

### Requirement: A check reports its result on the first run
A check script SHALL report `{ok, problems}` on its first run.

#### Scenario: Check passes
- **WHEN** the first run reports `ok: true`
- **THEN** the repair and recheck nodes are skipped

### Requirement: A failed check gets one repair and a strict recheck
A failure SHALL go to one repair agent and then to the same check in strict mode.

#### Scenario: Repair fixes the problem
- **WHEN** the repair runs and the strict recheck passes
- **THEN** the run continues

#### Scenario: Problem remains
- **WHEN** the strict recheck still fails
- **THEN** the node fails with the problem text

### Requirement: A blocked repair fails the recheck
A repair that reports itself blocked SHALL fail the recheck with its reason.

#### Scenario: Repair is blocked
- **WHEN** the repair returns `blocked: true` with a reason
- **THEN** the recheck fails at once with `REPAIR_BLOCKED: <reason>`, and with no reason it says the agent gave none

### Requirement: A repair loop ends when its recheck passes
A repair loop SHALL end as soon as its recheck passes.

#### Scenario: Recheck passes
- **WHEN** the recheck passes during a loop
- **THEN** no further repair runs

### Requirement: A repair loop fails the run when its repairs run out
A repair loop SHALL fail the run when its allowed repairs are used.

#### Scenario: Evidence loop
- **WHEN** the evidence is still incomplete after two repairs
- **THEN** the run fails

### Requirement: The acceptance loop completes when its rounds run out
The acceptance loop SHALL complete, not fail, when its rounds are used.

#### Scenario: Acceptance loop
- **WHEN** the acceptance rounds are used without convergence
- **THEN** the loop completes instead of failing, so the final status step records the outcome

### Requirement: The review's fix loop completes when its rounds run out
The fix loop before the pull request SHALL complete, not fail, when its rounds are used.

#### Scenario: Fix rounds run out
- **WHEN** findings are still open after the last fix round
- **THEN** the loop completes, and the open `high` and `medium` findings go to the run's `dispute-log.md`

### Requirement: The change folder is fixed by the change name
The workflow SHALL use `openspec/changes/<change_name>` as the change's folder.

#### Scenario: Folder for a change
- **WHEN** the change is `add-greeting`
- **THEN** the folder is `openspec/changes/add-greeting`

### Requirement: Launch inputs are validated before any other node
`codagent-implement-change` SHALL validate all its inputs before any other node and report every problem at once.

#### Scenario: Bad change name
- **WHEN** `change_name` has uppercase letters, a leading hyphen, or characters other than lowercase letters, digits and hyphens
- **THEN** the run fails before any other node

#### Scenario: Rounds out of range
- **WHEN** `acceptance_rounds` is not a whole number from 1 to 10
- **THEN** the run fails, because the acceptance loop's ceiling is a literal 10

### Requirement: Agents get the OpenSpec validation sentence
The workflow SHALL tell agents to run `openspec validate --type change "<name>"` when an approved artifact changed.

#### Scenario: Sentence names the change
- **WHEN** an agent's prompt includes the validation sentence
- **THEN** it names the run's change

### Requirement: The checklist is committed on the change's branch
The checklist SHALL live at `openspec/changes/<name>/checklist.md` and be committed on the change's branch.

#### Scenario: Checklist is committed
- **WHEN** the checklist step passes
- **THEN** the commit holds only the checklist, with a message naming the change

### Requirement: A failed step after the acceptance rounds does not stop the run
When a check in the archive or in finalize still fails after its repair, or its repair reports itself blocked, the workflow SHALL record the failure for the review package and go on. When an acceptance fix reports itself blocked, the rounds SHALL end as not converged, and the workflow SHALL record it and go on. A push is not such a check: a push that still fails SHALL fail the run, as every push does. Before the acceptance rounds end, any other check that still fails after its repairs SHALL still fail the run.

#### Scenario: Archive check fails after its repair
- **WHEN** the archive commit check still fails after its repair
- **THEN** the failure is recorded for the review package, and finalize runs

#### Scenario: Finalize repair is blocked
- **WHEN** a finalize repair reports itself blocked
- **THEN** finalize fails, the failure is recorded for the review package, and the package is written

#### Scenario: Acceptance push still fails
- **WHEN** an acceptance round's push still fails after its repair, or its repair reports itself blocked
- **THEN** the rounds end as not converged, the push after the rounds tries again, and when it fails the run fails with no review package

#### Scenario: Acceptance fix is blocked
- **WHEN** an acceptance fix fixes what it safely can, records a decision only the user can make, and reports itself blocked
- **THEN** the rounds end as not converged, the round's committed fixes are pushed after the rounds, and the logs, the archive, finalize and the package run

#### Scenario: Check before the acceptance rounds
- **WHEN** the clean-worktree check before the pull request still fails after its repair
- **THEN** the run fails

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

### Requirement: Archon's address is a setting
The `archon_url` setting SHALL give Archon's address for the review page links in the pull request description, and SHALL be empty by default. When it is empty, the description SHALL name the run instead of linking.

#### Scenario: Address set
- **WHEN** `archon_url` is set
- **THEN** each page entry in the description links to that round's page under that address

#### Scenario: Address empty
- **WHEN** `archon_url` is empty
- **THEN** each page entry names its round and the run, with no link

### Requirement: The review rounds keep their files
The run SHALL keep in its artifacts folder `review-page-round-<n>.html` for each round's page, `review-page-round-<n>.json` for that page's data, `review-page.html` as the latest page at its fixed address, `review-answers-round-<n>.json` for each answer the run accepted, and `acceptance-journeys/round-<k>.json` for the journeys each acceptance round exercised, numbered from 1.

#### Scenario: Two rounds
- **WHEN** the reviewer sent feedback from round 1 and round 2's page is written
- **THEN** the folder holds `review-page-round-1.html`, `review-page-round-1.json`, `review-page-round-2.html`, `review-page-round-2.json`, `review-answers-round-1.json`, and `review-page.html` showing round 2

#### Scenario: First acceptance round
- **WHEN** the first acceptance round records its journeys
- **THEN** they are in `acceptance-journeys/round-1.json`

### Requirement: A failed step in a feedback round does not stop the run
When a step in a feedback round reports a failure, the workflow SHALL record it for the next page and go on to publish and wait. That covers the base merge, `address-feedback` reporting itself blocked, the archive and finalize failing after their repairs, and a failed update of the pull request description. A push that still fails SHALL fail the run, as every push does. An agent that fails outright, from a provider error or output that never fits its schema, SHALL fail the run. Resuming a run that failed in a feedback round SHALL start the round again from the saved feedback.

#### Scenario: Finalize fails in a feedback round
- **WHEN** finalize still fails in a feedback round after its repairs
- **THEN** the next page shows the failure as a red item, and the run waits again

#### Scenario: Description update fails
- **WHEN** the pull request description cannot be updated in a feedback round
- **THEN** the round's page shows it as a red item, and the run waits

#### Scenario: Push fails in a feedback round
- **WHEN** the round's push still fails after its repair
- **THEN** the run fails, and no page is written for the round

#### Scenario: Agent fails outright
- **WHEN** the reviewer in a feedback round ends without output that fits its schema
- **THEN** the run fails, naming the review

### Requirement: A maintenance launch needs only the target
A launch of `codagent-implement-maintenance` SHALL need only `target`. Every other setting SHALL keep the name and default it has for `codagent-implement-change`, and SHALL work the same way, including `stop_after`, `review_page` and `acceptance_rounds`.

#### Scenario: Defaults
- **WHEN** a launch gives only `target`
- **THEN** the allowed acceptance rounds are 3, the review page is on, as for `codagent-implement-change`

#### Scenario: Stop after acceptance
- **WHEN** a launch sets `stop_after: acceptance` and acceptance converges
- **THEN** the run succeeds, with its pull request a draft and the change unarchived

### Requirement: Triage runs on the reviewer role at the large tier
The triage agent SHALL run on the `@reviewer` role, falling back to the large tier when the role is not bound, and SHALL add no role alias and no setting.

#### Scenario: Role unbound
- **WHEN** `@reviewer` is not bound in the person's config
- **THEN** triage runs at the large tier

### Requirement: Maintenance inputs are validated before any other node
`codagent-implement-maintenance` SHALL validate all its inputs before any other node and report every problem at once, including a `target` the intake rules reject.

#### Scenario: Several problems
- **WHEN** `target` is empty and `acceptance_rounds` is 11
- **THEN** the run fails before any other node and reports both problems

### Requirement: Later nodes read the folder triage wrote
In a maintenance run, every node after triage SHALL read the change folder from triage's result and SHALL NOT derive it from an input. The agents' OpenSpec validation sentence SHALL name the change triage wrote.

#### Scenario: Folder from triage
- **WHEN** triage writes the change `upgrade-vite`
- **THEN** a later node's change folder is `openspec/changes/upgrade-vite`

#### Scenario: Validation sentence
- **WHEN** an agent's prompt includes the validation sentence in a maintenance run
- **THEN** it names the change triage wrote

### Requirement: A maintenance run shares two more files
In a maintenance run, agents and scripts SHALL also share `work-item.md`, the saved work item, and `triage.json`, which holds triage's verdict and its reason, under the run's artifacts folder. They SHALL share them under the same rule as the other run files.

#### Scenario: Work item recorded
- **WHEN** intake succeeds
- **THEN** `work-item.md` holds the work item

#### Scenario: Verdict recorded
- **WHEN** triage ends
- **THEN** `triage.json` holds the verdict and the reason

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

### Requirement: Every other value is a pack setting
Every value other than `change_name` SHALL come from a pack setting with a default for an OpenSpec repository. A project's settings SHALL be read from `.archon/packs/Codagent-AI.codagent.yaml`, under `settings:`, for a run of the installed pack and for a run from a checkout alike.

#### Scenario: Project overrides a setting
- **WHEN** `.archon/packs/Codagent-AI.codagent.yaml` under `settings:` sets `acceptance_rounds: 5`
- **THEN** the run uses it, whether it runs the installed pack or a checkout's

#### Scenario: Only the old settings file
- **WHEN** the project has `.archon/packs/codagent.yaml` and no `.archon/packs/Codagent-AI.codagent.yaml`
- **THEN** the run does not read it, uses the defaults, and warns, naming both files

#### Scenario: Owner installed in lowercase
- **WHEN** the pack was installed as `codagent-ai/agent-workflows/factory-workflows/archon`
- **THEN** runs from either source on that machine read `.archon/packs/codagent-ai.codagent.yaml`, and on a case-sensitive file system a run that finds only `Codagent-AI.codagent.yaml` warns, naming both files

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

### Requirement: The installed entry workflows take the same inputs
The installed `implement-change` and `implement-maintenance` entry workflows SHALL take the same inputs, with the same rules, as `codagent-implement-change` and `codagent-implement-maintenance` from a checkout: a launch needs only `change_name` or `target`, and every input is validated before any other node.

#### Scenario: An installed change launch
- **WHEN** an end user launches `Codagent-AI/codagent:implement-change` with only `change_name`
- **THEN** the run starts, with every other value from the pack settings

#### Scenario: An installed maintenance launch with a rejected target
- **WHEN** an end user launches `Codagent-AI/codagent:implement-maintenance` with a `target` the intake rules reject
- **THEN** the run is refused before any other node, reporting every problem at once
