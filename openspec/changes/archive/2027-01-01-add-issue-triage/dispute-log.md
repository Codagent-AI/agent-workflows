## DISPUTE-1: Keep HTML comments in prepared issue bodies

Status: settled

The reviewer asked to pass target and candidate bodies through as written, within their existing body limits and the prompt budget. The request also removes the comment and fence scanner, replaces the sanitizer-only tests with a verbatim-body regression, and updates the PR description.

The approved design's prepare step 5 requires removing HTML comments and INTEG-2 expects them to be gone. Preserving actual hidden comments changes the approved input Claude receives. The reviewer requested this in Other answers and a note. The round requires an explicit selection of the proposed edit before changing approved behavior.

Spec edit: Pass target and candidate bodies through as written, subject to the existing body limits and prompt budget, and update prepare step 5 and the hostile-text risk in design.md, INTEG-2 in test-plan.md, and CHECK-14 in checklist.md to reflect that HTML comments remain untrusted issue data.

The canonical issue-triage spec already requires treating all issue text as untrusted and limits what apply can write. It does not prescribe comment removal, so the targeted approval would change the archived design and verification expectations without rewriting that spec.

Settled: the reviewer approved the spec edit, and it was made directly on the branch. It replaces the comment handling in DECIDE-7, DECIDE-12 and DECIDE-13.
