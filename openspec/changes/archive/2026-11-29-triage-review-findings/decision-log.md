## DECIDE-1: Classify cited tests using final-head CI and checklist evidence

- Step — Build and verify the ranking inventory.
- Question — What can the inventory infer when the forge reports passing checks but supplies no per-test execution record?
- Requirement — Passing finalize CI can cover an unverified row whose cited test ran in CI. Rows with no qualifying test stay red.
- Decision — Keep the approved design’s existing-test and passing-finalize criterion for the independent floor. Read test citations from the Evidence cell. An Evidence cell that identifies the test as outside CI keeps the row red. The ranker checks whether a cited test belongs to the passing suite and ranks a test outside it red.
- Alternatives — Infer each runner’s selection from repository CI files, or require a per-test manifest from every repository.
- Rationale — Existing final-head CI artifacts record checks at the suite level. The approved plan tests a committed citation plus that passing result and leaves suite interpretation to the ranker. See `evidence/check-10.log`.
- What breaks if wrong — If a local-only test has no indication in Evidence and the ranker misses its omission from CI, the inventory can accept a list line for an unverified behavior.

## DECIDE-2: Describe an empty acceptance scope separately from the revision list

- Step — Wire later acceptance rounds.
- Question — How should the tester distinguish no branch revisions from an unusable tested revision when both have an empty revision list?
- Requirement — An unusable tested revision must leave `own_changes` empty, explain why, and let the tester explore the whole change. An empty valid revision range does not require whole-change exploration.
- Decision — Add a separate `scope_reason` output and bind it beside `own_changes`. The feedback retest binds both to empty strings because it already receives selected journeys.
- Alternatives — Put the reason in the revision list or make the tester infer it from Git and the tested-revision file.
- Rationale — The latter two readings either change the meaning of an empty revision list or make the agent reconstruct the script’s result. See `evidence/check-02.log` and `evidence/check-03.log`.
- What breaks if wrong — A missing tested revision could skip coverage, or a valid empty range could unnecessarily repeat the whole change.

## DECIDE-3: Preserve screenshot access on answered pages

- Step — Render the saved review record.
- Question — How should an answered page expose screenshots while removing its buttons?
- Requirement — The reopened page is read-only with locked inputs and no buttons, and must work as a local file.
- Decision — On answered pages, make screenshot thumbnails link to the local image. Keep the recorded comments displayed and the controls locked.
- Alternatives — Leave viewer buttons on the page or omit screenshot access.
- Rationale — A local image link retains access without adding a control to the answered page. See `evidence/check-30.log`.
- What breaks if wrong — The page would either expose buttons after an answer or lose access to evidence from the recorded round.

## DECIDE-4: Track the page that should recap a filed issue

- Step — Resolve audit finding 2.
- Question — Where should the run store the successful filing round when retrying an earlier answer?
- Requirement — The next page recaps follow-up and factory issues filed in that round. A resumed filing keeps the original answer and issue link.
- Decision — Save the publication round alongside the issue link on the originating choice. Look across earlier answer files for links tagged with the current round. Existing links without a round retain their immediate-next-page behavior.
- Alternatives — Move the choice to the current answer file, or maintain a separate filing journal.
- Rationale — Keeping the issue URL and round with the original choice preserves attribution and publishes both facts together. See `evidence/resolve-check-34.log` and `evidence/resolve-check-37.log`.
- What breaks if wrong — A retried issue can be omitted or reported more than once.

Settled in review round 1. Reversed: links without a round no longer fall back to the next page. A resumed run keeps the pack copy it started with, so no run written by the old pack reaches this code.

## DECIDE-5: Remove log-entry codes from the displayed recap

- Step — Resolve audit finding 12.
- Question — Where should the workflow enforce the plain-language recap when a response or link label contains a decision or dispute code?
- Requirement — The Description recap uses plain words without decision or dispute codes.
- Decision — Remove those code tokens from recap notes and link labels during publication. Keep the structured response, commit data, and link destinations intact.
- Alternatives — Rely on the feedback agent's instructions, or rewrite saved response records.
- Rationale — The recap combines text from agents, issue titles and commits. Display-time cleanup covers those inputs and preserves their source records. See `evidence/resolve-check-37.log`.
- What breaks if wrong — Internal codes can reach the reviewer or the publisher can change source text needed by later rounds.

## DECIDE-6: Recognize old generated acceptance handoffs on resume

- Step — Resolve audit finding 4.
- Question — How should a resumed run distinguish its older generated failure handoff from the original tester handoff?
- Requirement — Generated acceptance output uses plain readiness wording, and a rerun preserves the tester's handoff.
- Decision — Recognize both generated heading forms on read and write only the new heading.
- Alternatives — Recognize only the new form or migrate old run files before resuming.
- Rationale — Continuing an old run should preserve the original tester report without an additional migration step. See `evidence/resolve-check-16.log`.
- What breaks if wrong — Finalizing an older run could replace the tester's saved report with another generated summary.

Settled in review round 1. Reversed: only the new heading is recognized. A resumed run keeps the pack copy it started with, so no run written by the old pack reaches this code.

## DECIDE-7: Acceptance round 0 — Live trial launch did not return a run

- **Question** — Why did the permitted trial helper's workflow invocation exit before creating a run?
- **Requirement** — Exercise the running pack through the authorized trial, without using the shared Archon server or its runs.
- **Reading tested** — `env -u GH_TOKEN -u GITHUB_TOKEN LIVE_TRIAL_DIR=<scratch>/trial-repo bun run live-trial --branch triage-review-findings-acceptance-r0` returned exit 1 after cloning into the supplied scratch path; its output ended `archon workflow run ... --detach --json failed`. Read-only inspection found no trial run files under the clone. The `archon` executable resolves to `/Users/paul/.local/bin/archon`, a wrapper for `/Users/paul/codagent/archon/packages/cli/src/cli.ts`. The unrelated existing detached process uses a different repository and branch and was left untouched.
- **Alternatives** — Treat the invocation failure as an impediment; retry with an isolated `ARCHON_HOME` and explicit CLI source; attribute it to the shared server.
- **Rationale** — The approved envelope prohibits the shared server, so use an isolated home before retrying. Available output does not identify why the global invocation failed, and does not establish that a trial was created.
- **What breaks if wrong** — Misattributing the error could hide a pack launch defect or cause use of the shared Archon run store.
- **Evidence** — `acceptance-commands/round-0/live-trial-launch-failure.txt`; the supplied scratch clone is `/.archon/scratch/acceptance-test/trial-repo`.
- **Status** — The retry with an isolated `ARCHON_HOME` and explicit CLI source succeeded; the cause of the initial global CLI failure remains unconfirmed.

## DECIDE-8: Acceptance round 0 — Trial pull request state differs from the test envelope

- **Question** — Should the trial pull request remain a draft while the review page waits, as the test plan says, or become ready after the normal finalize path, as the repository workflow policy says?
- **Requirement** — The test plan's Acceptance Testing Envelope describes one live trial that opens a public draft pull request. Root `AGENTS.md` says the pack's normal path marks its PR ready for review after acceptance.
- **Reading tested** — Trial pull request #11 (`https://github.com/pacaplan/archon-live-trial/pull/11`) reported `"isDraft":false`; its `test` check was `SUCCESS` while `CodeRabbit` was `PENDING`. See `acceptance-commands/round-0/trial-pr-checks.json`.
- **Alternatives** — Treat the ready state as expected from the normal workflow policy; treat the envelope's draft state as binding for the live trial; wait for review-page publication before deciding.
- **Rationale** — The approved specs do not define the trial PR's draft state. This is a test-envelope and workflow-policy ambiguity, not yet a defect. Continue the intended trial and clean up its branch and PR afterward.
- **What breaks if wrong** — A trial could expose a PR as ready when the test environment intended it to remain draft, or a required normal-finalize path could be skipped.
- **Evidence** — `acceptance-commands/round-0/trial-pr-checks.json`.
