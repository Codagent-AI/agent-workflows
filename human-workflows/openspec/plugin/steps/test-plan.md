Create `<change-dir>/test-plan.md` after the proposal, specifications, and design are complete. The
plan records important automated integration and end-to-end obligations, the envelope the later
exploratory acceptance pass runs under, and exceptional human-only checks. Specifications and
implementation-time decisions remain the source of unit-test requirements.

{{#interactive}}
Do not write the plan until the user approves the proposed coverage. Use `define-openspec-change:ask-questions` for
consequential choices involving environments, external effects, cost, credentials, fidelity,
substitutes, or genuinely human-only judgment.
{{/interactive}}
{{#quick}}
Write the plan directly using the shared quick decision rules. Decide coverage, environments, fidelity, and substitutes
within the live-run limits below.
{{/quick}}

## Plan coverage by risk

Read the definition artifacts, relevant repository instructions, current test structure, and affected
public surfaces. Trace critical journeys and boundaries, then choose the lowest test layer that can
reliably detect each important failure:

- **Unit tests:** the broad base for isolated logic, validation, transformations, decisions, and edge
  cases. Do not inventory these in the test plan.
- **Integration tests (`INTEG-*`):** important boundaries where real components must work together, such
  as adapters, databases, filesystems, subprocesses, APIs, queues, or configuration-to-runtime wiring.
  Prefer controlled real dependencies or contract tests when they are more faithful than mocks.
- **Automated end-to-end tests (`E2E-*`):** a small set of critical journeys through a public entry
  point with realistic isolated setup and stable observable assertions.

Avoid fixed ratios, test-count quotas, duplicate assertions across layers, and E2E coverage for
behavior a cheaper layer proves adequately. It is valid to record that no new integration or E2E
obligation is warranted and explain why.

Plan automated tests for code only, never for prompts. Do not plan a test that checks whether a
prompt, such as a `SKILL.md`, contains certain text.

For each automated obligation, capture what it covers, the boundary or journey exercised, setup,
stable assertions, constraints, and where it runs.

For an integration or end-to-end test that changes an outside system, record `Live effects` with
the effects and cleanup of one run, `Live runs` with the automated allowance for that test, and
`Live in CI` with whether the plan authorizes CI runs (default no). Leave these fields out for a
local test. Name the test's setup and opt-in execution command.

## Define the testing envelope

Do not enumerate acceptance test cases. Acceptance is an exploratory pass: it exercises each
user-visible requirement or scenario the approved specs add or modify at least once, derived from the
specs themselves, and sizes further exploration to what actually changed.

Assign automated suites, linters and the project’s validator to implementation or CI, including any requested final-code run, and keep them out of acceptance.

Record the envelope:

- environments, sandboxes, and test accounts available;
- credentials and secrets that exist, and where;
- external effects that are authorized, their cost, and required cleanup;
- one total live-run allowance for acceptance across all its rounds, separate from automated runs;
- anything the pass must not touch, such as production data or irreversible operations;
- substitutes permitted when a real dependency is unavailable.

Under `Required checks`, name the few checks acceptance would miss by exploring or must make
in a particular way. Say what each checks and how, such as comparing prompts by reading or
having a separate agent run a skill while the tester plays the person. Write `None` otherwise.
Permission to make a check does not require it.

Note known risk areas, prior defect clusters, and anything the design treats as an accepted limitation.
These inform exploration without prescribing it.

Default human-only testing to `None.` Add an `HUMAN-*` only for judgment or authority unavailable to an
agent with the product and tools—for example subjective preference, legal approval, physical
perception, unavailable personal credentials, or an irreversible act only the user may perform.
{{#interactive}}
If a check only needs permission, such as to create a throwaway repository, ask for it while writing
the plan. When the user agrees, authorize the effect in the envelope and name the check under
`Required checks` if acceptance must make it. Reserve `HUMAN-*` for checks that need the person
to do more than give permission. When the change adds instructions for an agent, ask whether a
separate session should try them.
{{/interactive}}
{{#quick}}
Rely on local automated tests. Allow no live runs or agent sessions in automated steps or acceptance
unless the person explicitly asked for one. Allow only as many as the requested check needs and
record its effects, cleanup, and allowances. In the plan and final summary, say what remains
untested, including any behavior that needs a live run or new instructions no agent has tried.
{{/quick}}
Visual and interactive UI testing belongs to the exploratory pass. For each `HUMAN-*`, state why an agent cannot perform it, what prior testing must establish,
concise user instructions, and the decision or observation required.

{{#interactive}}
## Approve and write

Present the proposed obligations, the envelope, meaningful omissions, and consequential testing
choices. Show each live test with the effect of one run and its allowed runs, and show acceptance’s total. After user approval, write the plan and a coverage map containing only requirements or
journeys with an additional `INTEG-*`, `E2E-*`, or `HUMAN-*` obligation. Do not create tasks, write tests,
execute tests, or invoke another lifecycle phase.
{{/interactive}}
{{#quick}}
## Write the plan

Write the proposed coverage and envelope in `test-plan.md`. Include a coverage map containing only requirements or
journeys with an additional `INTEG-*`, `E2E-*`, or `HUMAN-*` obligation. Do not create tasks, write tests, execute tests,
or invoke another lifecycle phase from this step.
{{/quick}}

## Artifact template

```markdown
## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

## Integration Tests

### INTEG-1: <boundary behavior>
- Covers: <requirements or journey>
- Boundary: <real components and interaction>
- Setup: <controlled dependencies and data>
- Action: <operation>
- Assertions: <stable observable results>
- Execution: <test location or CI command/phase>
<!-- For a live test only, also add Setup if needed, Live effects, Live runs, and Live in CI. -->

## End-to-End Tests

### E2E-1: <critical journey>
- Covers: <requirements or journey>
- Surface: <public entry point>
- Setup: <realistic isolated environment>
- Journey: <user/client actions>
- Assertions: <stable observable results>
- Execution: <test location or CI command/phase>
<!-- For a live test only, also add Setup if needed, Live effects, Live runs, and Live in CI. -->

## Acceptance Testing Envelope

- Environments and sandboxes: <available targets>
- Credentials and secrets: <what exists and where>
- Authorized effects: <external effects, cost, and required cleanup>
- Live runs: <total for acceptance across its rounds>
- Required checks: <what acceptance must check and how, or None>
- Off limits: <what must not be touched>
- Permitted substitutes: <substitute and condition, or None>
- Known risk areas: <prior defect clusters and accepted limitations>

## Human-Only Testing

None.

<!-- When needed:
### HUMAN-1: <human judgment or authority>
- Reason: <why an agent cannot perform it>
- Prerequisites: <prior automated and acceptance evidence>
- Instructions: <concise user actions>
- Required decision or observation: <result needed>
-->

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| <item> | <IDs or —> | <IDs or —> | <IDs or —> |
```
