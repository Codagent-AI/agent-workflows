# Spec Delta

## MODIFIED Requirements

### Requirement: Every step states the fixed rules
The system SHALL state in every step the rules the plugin's checks rely on, as they apply to the define's mode: every change has at least one spec, except, in a quick define, a change with no behavior to specify, each capability is one folder under `specs/`, an interactive define never sets `skip_specs`, a define writes no `tasks.md` and always writes `design.md`, and every edit stays in the change folder, except that the proposal step may write the text of Claude Code's plan sidebar.

#### Scenario: Any step
- **WHEN** any step is returned
- **THEN** its text holds those rules once

#### Scenario: Proposal shown in the sidebar
- **WHEN** the agent, at the proposal step, puts the proposal in Claude Code's plan sidebar
- **THEN** no rule in the step's text forbids it, and every document of the change is still written in the change folder

### Requirement: An interactive define offers the quick path after its proposal review
When the proposal crosscheck of an interactive define has finished with at least one successful reviewer, the agent SHALL ask how to continue, with lettered options in its message: first, go on step by step, marked as recommended; then, switch to quick mode; last, change something first. It SHALL ask together with approval of the review's updates, or on its own when there are none. It SHALL NOT ask when the person already said how to continue.

#### Scenario: Review leads to updates
- **WHEN** the agent agrees with two findings of the proposal crosscheck
- **THEN** the person sees both updates, in the plan sidebar in Claude Code and in the message elsewhere, and one message asks whether to make them and go on step by step, make them and switch to quick mode, or change something first

#### Scenario: Review leads to no updates
- **WHEN** the agent has no updates to propose after the crosscheck
- **THEN** it says so and asks only how to continue

#### Scenario: Person keeps going
- **WHEN** the person picks A, or approves in words without a letter
- **THEN** the agent makes the updates it showed and goes on to the specs step in interactive mode

#### Scenario: Person switches
- **WHEN** the person picks B
- **THEN** the agent makes the updates it showed, and the define goes on at the specs step in quick mode, with no second crosscheck or confirmation of the proposal

#### Scenario: Every reviewer failed
- **WHEN** no reviewer succeeded in the proposal crosscheck
- **THEN** the agent reports the failure and does not make this offer

#### Scenario: Already decided
- **WHEN** the person said earlier in the define that they want to approve every step
- **THEN** the agent asks only for approval of the review's updates, if there are any
