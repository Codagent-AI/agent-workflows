# Spec Delta

## ADDED Requirements

### Requirement: A maintenance launch needs only the target
A launch of `codagent-implement-maintenance` SHALL need only `target`. Every other setting SHALL keep the name and default it has for `codagent-implement-change`, and SHALL work the same way, including `stop_after`, `review_wait` and `acceptance_rounds`.

#### Scenario: Defaults
- **WHEN** a launch gives only `target`
- **THEN** the allowed acceptance rounds are 3 and the review wait is on, as for `codagent-implement-change`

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
