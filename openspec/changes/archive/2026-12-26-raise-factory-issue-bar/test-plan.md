## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

Most of this change is wording in prompts, one shared document and docs. The repository does not test static text, so no test covers it. Review reads it, and the next five runs show whether agents follow it, as the proposal says. The code that changes is the placement's own factory item, in `factory-workflows/archon/.shared/lib/`. The design's Verification section lists its unit tests. One integration test follows a ranking through every script that can add to that item.

## Integration Tests

### INTEG-1: The page names only what it lacks
- **Covers:**
  - review-handoff "A script checks the ranking" (Ranking leaves out a required item, Ranking leaves out an open decision);
  - review-handoff "A script writes factory items for bad evidence and a placed ranking" (Ranking placed by the script, Evidence field cleared, Edit skipped, Only one of its sources is covered, Item that could not be shown, Evidence pick that does not exist);
  - review-handoff "The script limits what an edit can do" (Edit removes a failure, Edit removes a required line, Correction with a broken question).
- **Boundary:** the `place-ranking`, `prepare-page-review` and `apply-page-edits` ops in `.shared/lib/finish-run.ts`, run the way their nodes run them, to the page data the publisher writes.
- **Setup:** a run folder with a failed checklist row, a row only a CI test verified, an open decision, a decision settled in an earlier round, two spec-change disputes that share an item, and one recorded command output. Two ranking outputs:
  - **mends only:** leaves out the failed row and the open decision, puts a sentence in an item's `evidence`, offers a retest on an item with no journeys, and gives a left-off entry that is not a decision;
  - **mends and drops:** the same, plus an optional item with no usable link, and an item that lists the settled decision and a finding with a usable link.
- **Action:**
  - place the first ranking and build the page data;
  - place the second, prepare the page review, and apply one result that removes the failed row's item, removes the "Not tried live" line of a row that CI verified, breaks the disputes' questions while correcting their text, and picks an evidence file the run does not have; then build the page data.
- **Assertions:**
  - the first page has every required item and mended field, and no `factory:placed` item;
  - the second page has one `factory:placed` item. It names the item with no link, the item with the settled decision, and the two refused removals, each with its reason, and nothing else;
  - the disputes show the corrected text with one question each, the failed row stays red, the "Not tried live" line stays, and the evidence picks are as they were.
- **Execution:** `factory-workflows/archon/tests/page-review-mends.test.ts`, CI archon job.

## End-to-End Tests

None. The real path needs live agents, a forge and a running Archon.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - scratch repositories, run folders and Archon homes, removed when done;
  - the pack's scripts, run on made-up rankings, page review results and run records;
  - review pages viewed in headless Chrome, one browser at a time.
- **Credentials and secrets:** none needed.
- **Authorized effects:** local scratch files only.
- **Live runs:** 0
- **Off limits:**
  - a live trial, or any other run that starts agents;
  - any change to an outside system, `gh` writes and force pushes included;
  - the artifacts of real runs under `~/.archon`, except to read them;
  - the shared `archon serve`, and runs, browsers or servers another session started;
  - `~/.archon/config.yaml` and any credential file.
- **Permitted substitutes:** the fake `archon`, `gh` and `openspec` commands the bun tests use.
- **Known risk areas:**
  - **Prompt rules are read, not run.** For each requirement that lives in a prompt, the pass checks that every file in the design's table says the same thing and that no other prompt contradicts it. The last change failed there. That no agent has run the new wording yet is an accepted limit.
  - **Going quiet by mistake.** Look hardest for an item or an edit that vanishes from the page with no note.
  - **The live tests of other projects.** Nothing in this repository is a live test, so the new implement rule is not exercised by this change's own run.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| review-handoff: A script checks the ranking | INTEG-1 | - | - |
| review-handoff: A script writes factory items for bad evidence and a placed ranking | INTEG-1 | - | - |
| review-handoff: The script limits what an edit can do | INTEG-1 | - | - |
