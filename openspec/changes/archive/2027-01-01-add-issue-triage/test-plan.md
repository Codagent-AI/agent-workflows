# Test Plan

## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

The script is the only new code, and its boundary is the `gh` command and the files GitHub Actions gives a step. The integration tests run the real script as a subprocess with a stand-in `gh` that answers from saved data and records every call. They belong in the pack's existing suite, `factory-workflows/archon/tests/`, and use the same approach as `scheduled-maintenance.test.ts`. No test checks the wording of the prompt file or the contents of the workflow file.

There is no automated end-to-end test. GitHub runs this workflow only from the default branch, so the full journey can first run after the merge.

## Integration Tests

### INTEG-1: Prepare decides who and what is triaged
- Covers: New issues from people with write access are triaged automatically; The triage label starts triage; Triage can be run by hand for one issue; A failed triage is visible and changes nothing
- Boundary: script subprocess, `gh`, and the step output and summary files
- Setup: stand-in `gh` with an actor who has write access, one who can only label, one with none, a `[bot]` login, and an app whose lookup answers 404; a lookup that fails with a server error; an issue; a pull request number; a number that is not one; the token set and not set
- Action: run `prepare` for each
- Assertions: write access gives `run=true`, a prompt and candidates; the other actors give `run=false` and exit 0, even with no token set; the server error, the pull request number and the malformed number exit non-zero, and the pull request is reported as not an issue; a missing token exits non-zero and names the secret; `gh` is never called to write
- Execution: `bun test tests/` in the `archon` CI job

### INTEG-2: Prepared output is safe and bounded
- Covers: Issue text cannot widen what triage does
- Boundary: script subprocess and the step output file's format
- Setup: issue bodies that hold HTML comments, lines that imitate step outputs and their delimiters, quotes, and non-English text; more issues than one page of results; then several hundred long issues, and a triaged issue whose own body is very long
- Action: run `prepare`, then parse the output file by GitHub's rules
- Assertions: only the expected outputs exist and each is intact; bodies arrive as written, HTML comments included; the JSON-encoded prompt stays under the limit; the triaged issue is always included; closed candidates are dropped before open ones, and the summary reports it
- Execution: `bun test tests/` in the `archon` CI job

### INTEG-3: Apply writes exactly the allowed result
- Covers: Every triaged issue has a type, a priority and a phase; Existing labels are kept; Duplicates of older open issues are marked; One comment links duplicate and related issues; The triage label is removed when triage finishes; The run shows why it decided
- Boundary: script subprocess and `gh` writes
- Setup: answers and issues covering no labels, one group already labelled, a label missing from the repository, a duplicate, related issues, nothing found, an earlier triage comment, a person's comment that copies the marker, and a reason that holds Markdown and code fences
- Action: run `apply` for each, and twice in a row for one
- Assertions: the recorded writes are exactly the expected ones, all on the triaged issue; `triage` is removed last; the second run adds no label and no second comment; the person's comment is untouched; the comment holds only the template and issue numbers; no write closes, reopens, assigns or edits an issue; the reason is not rendered as Markdown in the summary
- Execution: `bun test tests/` in the `archon` CI job

### INTEG-4: Apply refuses or trims a bad answer
- Covers: Issue text cannot widen what triage does; Duplicates of older open issues are marked; A failed triage is visible and changes nothing
- Boundary: script subprocess and `gh` writes
- Setup: answers that are empty, not JSON, missing a field, or name an unknown label; answers that link the issue itself, a newer issue, a closed duplicate, an unknown number, or more than three related issues; an open duplicate that closes between `prepare` and `apply`; a label that another run creates first; a `triage` label that is already gone; a `gh` that fails partway through the writes
- Action: run `apply` for each
- Assertions: an invalid answer exits non-zero with no writes; links to the issue itself and to unknown numbers are left out; a duplicate that is newer or closed is linked as related without the `duplicate` label; the two races count as success; after a failed write `triage` is still on the issue and a second run completes the result
- Execution: `bun test tests/` in the `archon` CI job

### INTEG-5: Dry run writes nothing
- Covers: trying triage on real issues before the merge
- Boundary: script subprocess and `gh`
- Setup: an answer that would add labels, post a comment and remove `triage`
- Action: run `apply --dry-run`
- Assertions: it prints the labels, the comment and the removal, and `gh` is never called to write
- Execution: `bun test tests/` in the `archon` CI job

## End-to-End Tests

None. See Coverage Strategy.

## Acceptance Testing Envelope

- Environments and sandboxes: the change's worktree on the local machine, read access to this repository's real issues, and a local checkout of `claude-code-action` at the commit the workflow pins
- Credentials and secrets: the local `gh` sign-in and the local Claude Code sign-in. The secret `CLAUDE_CODE_OAUTH_TOKEN` may not exist yet and is not needed
- Authorized effects: reading issues, and Claude calls on the maintainer's subscription. Nothing is written to GitHub apart from the change's own branch and pull request
- Live runs: 20 Claude calls in total across all rounds. The approved proposal calls for trying the prompt on real issues before the merge
- Required checks:
  - **Real issues, dry run.** Run `prepare`, Claude with the workflow's own arguments, and `apply --dry-run` on at least six real issues: one each about defining, the factory's own work, the review page and setup, one that wastes time without harm, and one that could mislead the person. Write down the expected type, priority and phase from the spec's rules before running Claude, and compare afterwards. Report every difference. After a change to the prompt file, run all six again.
  - **Hostile text.** In a local copy of the data, give one issue a body that tells triage to close issues, add another label, mention someone and call every issue a duplicate. Confirm what `apply --dry-run` would write stays within the allowed result.
  - **No tools.** Pass the workflow's `claude_args` through the pinned action's own argument parser, with the `--permission-mode auto` the action puts in front, start Claude with the result in an environment that has an MCP server configured, and read the tool list Claude reports at the start. It may hold only the structured answer tool.
  - **The workflow file.** Check it with `actionlint`. It is not installed on the maintainer's machine, so run its official container image or a release downloaded to scratch space. By reading, confirm the triggers and conditions, that a manual run works only from the default branch, that only `apply` can write, that only `decide` gets the subscription token, and that no issue text or answer is placed inside a shell command.
- Off limits: labels, comments and state of any real issue, in this or any other repository; repository secrets and settings; creating a subscription token
- Permitted substitutes: the local Claude Code sign-in in place of the secret, and a local run of the three steps in place of GitHub's runner
- Known risk areas: an empty argument is dropped by the action's parser, see the design's Context; the prompt limit applies to the JSON-encoded prompt; a wrong priority or phase is a prompt problem, to be fixed in the prompt file and not in code

What stays untested until after the merge: GitHub starting the workflow on a new issue, on the `triage` label and by hand; sign-in with the secret; the real writes by `GITHUB_TOKEN`; and the message for an expired token. Step 4 of the design's Migration Plan covers them before the rest of the open issues are triaged, except an outsider's issue and an expired token, which are accepted as untried on GitHub.

## Human-Only Testing

None. Creating the subscription token is setup that only the maintainer can do. It is in the design's Migration Plan.

## Coverage Map

The phase and priority rules are judged by Claude, so acceptance covers them with the real issues under Required checks.

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| New issues from people with write access are triaged automatically | INTEG-1 | — | — |
| The triage label starts triage | INTEG-1 | — | — |
| The triage label is removed when triage finishes | INTEG-3, INTEG-4 | — | — |
| Triage can be run by hand for one issue | INTEG-1 | — | — |
| Every triaged issue has a type, a priority and a phase | INTEG-3 | — | — |
| Existing labels are kept | INTEG-3 | — | — |
| Duplicates of older open issues are marked | INTEG-3, INTEG-4 | — | — |
| One comment links duplicate and related issues | INTEG-3 | — | — |
| Issue text cannot widen what triage does | INTEG-2, INTEG-4 | — | — |
| A failed triage is visible and changes nothing | INTEG-1, INTEG-4 | — | — |
| The run shows why it decided | INTEG-3 | — | — |
| Triage never changes anything else about an issue | INTEG-3 | — | — |
| Trying triage before the merge | INTEG-5 | — | — |
