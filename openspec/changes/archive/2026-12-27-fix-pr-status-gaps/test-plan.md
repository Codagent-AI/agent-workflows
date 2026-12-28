## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

The review handling is code, and the existing suites in `factory-workflows/archon/tests/` cover the same modules. `ci.test.ts` and `finalize.test.ts` are at the lint's 500-line limit, so unit tests for reading, sorting and recording reviews go in a new `ci-reviews.test.ts`, which the same `bun test tests/` runs. The rest goes into `ci-comments.test.ts` and `thread-posting.test.ts`. The prompt edits get no tests, because the repository does not test static text.

**Left untested.** No agent session tries the new prompts before the merge. That the completion judge accepts a row left to CI, and that the fixer returns a decision for each review, are shown only by reading the prompts. The next runs whose pull request gets a comment review, or whose checklist leaves a row to CI, will show both.

## Integration Tests

### INTEG-1: A review body goes from the forge to handled across finalize cycles
- Covers: "A comment review counts as feedback until it is handled", "A decided review is saved as handled after the push"
- Boundary: the CI wait, the cycle gate, the posting step, the record file and the final check, over a stubbed forge and git
- Setup: a temporary artifacts folder, a ready pull request with passing checks, no threads, and one comment review with text
- Action: wait for CI, run the posting step with a decision for the review and no new commit, then run the final check and record finalize
- Assertions: the first status is `comments` and the gate asks for a fix; no reply or resolve is sent; the final check reads the forge again; its status is `passed`; finalize passes. A second case with no decision ends with finalize failing and naming the review's author. A third case edits only the indentation of the body after it was handled, and the review counts again. A fourth starts the next review round after handling a review, and the review still does not count. A fifth has a decision for a review and one for a thread whose resolve the forge refuses: the step fails, and the review is saved as handled.
- Execution: `factory-workflows/archon/tests/thread-posting.test.ts`, with `bun test tests/` and in CI

### INTEG-2: Acceptance and finalize read the same reviews differently
- Covers: "Comment reviews do not change an acceptance round's CI status", "The CI report lists comment reviews"
- Boundary: the `wait-ci.ts` script as a process, the forge CLI stub and the record file
- Setup: passing checks, one comment review already in the record and one that is not
- Action: run the script for a round
- Assertions: the output's status is `passed`; the report has the unhandled review's id and body, and not the handled one's
- Execution: `factory-workflows/archon/tests/ci-comments.test.ts`, with `bun test tests/` and in CI

## End-to-End Tests

None. The real path needs live agents, a forge and a running Archon. The existing dry-run fixtures cover the workflow graph, which does not change.

## Acceptance Testing Envelope

- **Environments and sandboxes:** this repository's files, read and run in the run's worktree. Scratch folders outside it.
- **Credentials and secrets:** the forge login the run already uses, for reads only. Never print it.
- **Authorized effects:** local scratch files, and read-only `archon forge` calls on this repository's pull requests.
- **Live runs:** 0
- **Required checks:**
  - **Real review bodies are listed.** From a scratch script, pass the exported sorting function in `ci-reviews.ts` the items of real `pr.reviews` reads of pull requests #145, #151 and #134. Each comment review with text is listed with its id and body, both of #134's among them. With #145's review in the record, it is not listed.
  - **The prompts agree, checked by reading.** Read `judge-completion.md`, `verify-behavior.md`, `fix-pr.md` and `acceptance-handoff.md` in full. The rules in the design are in place. No sentence still asks for a CI result before the pull request opens, or says that only threads and requested-changes reviews are feedback.
  - **The documents agree, checked by reading.** `AGENTS.md` and the four pages under `docs/` named in the design state the new rule for comment reviews.
- **Off limits:**
  - any agent session, live trial or Archon run;
  - any write to the forge: comments, reviews, replies, labels, merges and pushes by the tester;
  - runs, browsers or servers another session started, `~/.archon/config.yaml` and any credential file.
- **Permitted substitutes:** a stubbed forge for a review state the real pull requests do not have, such as an approval with text.
- **Known risk areas:**
  - A cached CI report reused after a review was handled without a commit.
  - Reviews with an empty body, which the forge creates for replies on threads.
  - A review decision being sent to a thread operation.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A comment review counts as feedback until it is handled | INTEG-1 | — | — |
| A decided review is saved as handled after the push | INTEG-1 | — | — |
| The CI report lists comment reviews | INTEG-2 | — | — |
| Comment reviews do not change an acceptance round's CI status | INTEG-2 | — | — |
