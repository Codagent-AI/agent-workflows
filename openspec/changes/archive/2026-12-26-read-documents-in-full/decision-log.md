## DECIDE-1: Implement step verification method for the prompt-only scenarios

- Question. How should the scenario coverage request apply to the prompt-only failure cases?
- Requirement. The approved design calls for inspection of the prompt as a whole, the approved test plan adds no tests, and the repository rules prohibit tests of static content. The implementation step also requests automated failure tests and explicitly requires the checklist's planned inspections.
- Decision. Verify each prompt scenario through its planned inspection and use the existing automated suites for regression coverage.
- Alternatives. A text assertion would test the prose itself. Running an agent to trigger the scenarios would go outside the approved test plan and take over the independent acceptance step.
- Rationale. All changed runtime guidance is in the three prompt edits shown in `evidence/prompt-diff.patch`. `evidence/check-01-inspection.md` through `evidence/check-11-inspection.md` record what the implemented instructions require in each case.
- What breaks if this is wrong. Inspection can find conflicts in the instructions, while it cannot establish how a future tester will behave in a real session. The approved plan leaves that evidence to later runs.
