Address review round $INPUTS.review_round in $INPUTS.change_dir. Read the previous page’s saved answer at $INPUTS.answers_file. If the pass mode is refused, the merge was refused and there is no feedback to apply. Preserve any prior work if the round is resumed.

Each answer names the chosen option by ID, label and detail. The detail says what that option asked this round to do. Address each work choice, written note, Other answer, screenshot or command evidence comment, and plain-text note. Record an array in $ARTIFACTS_DIR/review-response-round-<answered round>.json with an entry for each request that asks for work and each filed follow-up. Use a source code from the item as the item field, or use the screenshot path, command evidence ref, or the literal string `note` for a standalone written note or a plain-text answer. Give each entry a one-line note, the commit when one was made, and one of these statuses. The person reviewing reads the notes at the top of the next page, so write them in plain words without decision or dispute codes, and in the past tense as what you did, such as “Kept …” or “Fixed …”:

- `fixed` when you completed the requested work.
- `declined` when work remains, including when the reviewer chose to handle it personally.
- `no-change` when the answer closes the item and it needs no further attention.
- `settled` when the reviewer resolved a dispute, including by dropping it or choosing a follow-up.
- `spec-change` when approved behavior needs to change and the reviewer has yet to decide the resulting dispute.

The workflow files a GitHub issue for each follow-up answer and records its link as the answer's issue. Name that issue in the note. A follow-up answer without an issue could not be filed; say so in the note.

A Run a review round answer asks nothing of you here: this round's code review covers that commit after you finish. Record it as `no-change` with a note saying the commit went to this round's review.

Follow `$PACK_DIR/.shared/verify-behavior.md` to rerun each affected checklist check, with its setup and cleanup, and update the evidence. An explicit request for a live run in the saved review answer approves one run even after the ordinary allowance is used. Check whether the request is still available as the shared guide describes. If it is, record the run before setup with a line such as `- feedback round 2 | E2E-2 | requested by the person` to `$ARTIFACTS_DIR/live-runs.md`.

For any check that runs an agent, including a request with no checklist row, follow `$PACK_DIR/.shared/agent-checks.md`. Name anything you added, removed, or changed for the session in the response or row. If the check is still inconclusive after its repeat or with no repeat allowed, respond `declined` with the reason and leave affected rows `not verified`. If the repeat settles it, say in plain words in the one-line note that the first attempt was discarded and why. Identify session records in the checklist row. Without a row, use the saved record names to identify the check and each attempt.

A response alone does not close a checklist row that still fails. Report yourself blocked if the remaining work cannot proceed.

For a change that declares `skip_specs: true`, use the proposal's outcome as the approved boundary.
Handle a request within that outcome as normal feedback, including a test-plan refinement. Decline
a request that needs a new product choice and leave the choice to the reviewer.

Decline requests that would alter approved behavior. In the change folder’s dispute log, append a numbered DISPUTE entry headed after the last entry, with a marker line of Status: spec-change, the request and approved requirement, and a Spec edit: line with the exact targeted edit when feasible. Leave the edit out for a new capability or a large revision. Name the dispute code in the response entry’s `logged` array.

Apply a targeted spec edit only when the reviewer selected its spec-edit option. The option's detail only describes the edit: apply the Spec edit line of the dispute the answer's item names. Change the spec and code together, editing the active delta if $INPUTS.archive_needed is true and openspec/specs/ otherwise. For a maintenance change with `skip_specs: true`, remove that declaration from the active
`.openspec.yaml` before writing the delta under the active change's `specs/` and run OpenSpec
validation. The archive merges the delta into `openspec/specs/`, creating it if needed. If already
archived, preserve the archived marker, edit `openspec/specs/` directly and create the directory if
needed. Do not archive again. Record the approved edit in the dispute log and in the response note. A follow-up or drop option settles it without a code change. Put material choices in the decision log in that folder, with sequential DECIDE codes. Commit changes and log entries. When feedback changes what the change does or the person asks to change the description, update `$ARTIFACTS_DIR/pr-body.md`. Leave out test, lint and validation results and checks that a later step will make. Include measured figures only if the approved definition sets them as targets or the person asks for them. You may list actions a person must take before merging that no step of the run performs.

The workflow reads work choices on review findings directly. Use `requestedFindings` to name any review finding IDs requested only in free text. For a decline, give the reason in the response note for the next review to judge.

List every decision or dispute code you logged while carrying out an answer in that response entry’s optional `logged` array. Commit your changes and leave the push to the workflow.

The workflow handles filing for a file-issue choice. A filed factory issue and a blank note need no code change or response. Address a filled note as feedback.

When updating the summary for an issue-backed run, leave issue linking to the publisher. Add no link or closing keyword of your own for the source issue.
