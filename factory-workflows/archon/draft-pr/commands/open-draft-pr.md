You are running autonomously with no human in the loop. Do not stop to ask for confirmation or clarification. Do not say things like "let me know", "ready when you are", or "shall I proceed". Make decisions and complete the entire task.

The run’s base branch is `$BASE_BRANCH`. Use it as the target branch until `$ARTIFACTS_DIR/pull-request.json` records the pull request’s `base`. Once recorded, use that base.

No tracked changes may remain uncommitted. Validation belongs to this workflow's own steps: do not run Agent Validator here, directly or through any skill.

Write the pull request’s title and description. The workflow pushes the branch and opens or updates the draft. Leave git push to the workflow. Do not run `gh` or any other command that creates or edits a pull request. For the first draft, commit any remaining approved change work. When description_only ($INPUTS.description_only) is true, update only the title and description files and leave the checkout as it is.
- Write a concise title for the pull request, following the project's conventions, to `$ARTIFACTS_DIR/pr-title.txt` on one line. The workflow uses it only when it opens the pull request.
- Write one description of OpenSpec change "$INPUTS.change_name" to `$ARTIFACTS_DIR/pr-body.md` as Markdown, with no HTML comment markers. Summarize the change from `$INPUTS.change_dir/` and the commits relative to the target branch. Leave out checks that a later step will make. Include measured figures only if the approved definition sets them as targets or the person asks for them. You may list actions a person must take before merging that no step of the run performs. Do not report test, lint or validation results: later steps change the code, and the review page presents the evidence at the end of the run. The workflow puts this file into the pull request's body and keeps anything a human added to the body, so do not edit the body yourself.
- Do not list known defects as Known follow-up items in the description. Unresolved product, scope, or design decisions belong in `$ARTIFACTS_DIR/decision-log.md`.

If preparing the draft is blocked by a decision only a human can make, stop the draft step. Explain exactly what is blocked and what a human must do, set `blocked` to true, and give that explanation as the reason. Otherwise set `blocked` to false.

For an issue-backed run, the publisher adds the line that closes the source issue. Leave that line to the publisher and add no link or closing keyword of your own for the source issue.
