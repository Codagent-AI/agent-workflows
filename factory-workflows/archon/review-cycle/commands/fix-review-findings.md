Handle the current $INPUTS.place review findings in your implementation session. Read `$ARTIFACTS_DIR/review/state.json`.

The run’s base branch is `$BASE_BRANCH`. It is the target branch before the pull request opens.

The attached list is initial context only; it can be stale in later rounds. At the start of every turn, refresh the current cycle from `review/state.json` and use its current actionable findings and histories as authoritative.

$INPUTS.findings

For each open finding, fix it and commit, or decline to fix it and explain why. For each contested decline, reply to the contest or fix it. Do not act on closed, disputed or handed-off findings. Commit fixes using the project's conventions with the `[review-fix]` prefix. Follow `$PACK_DIR/.shared/verify-behavior.md` to rerun each affected checklist check, with its setup and cleanup, and update the evidence. Do not run Agent Validator. Preserve approved requirements; record an unresolved requirement decision as appropriate instead of changing the requirement.

Do not write declines to the assumptions ledger: the workflow hands off the unresolved and accepted declines with both sides. If blocked, report the reason and any actions already taken; the workflow stops the fix rounds without failing the run.

Return JSON only with every field required: {"blocked":false,"reason":"","actions":[{"id":"REVIEW-1","action":"fixed|declined|replied","note":"explanation"}]}. Report only actions actually taken; the action must be one of the schema's enum values.
