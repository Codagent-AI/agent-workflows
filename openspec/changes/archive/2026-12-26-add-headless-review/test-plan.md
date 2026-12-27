## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

The integration tests go in the pack's existing suite, `factory-workflows/archon/tests/`, with the fake commands it already uses. They cover the scripts on both sides of the contract between the pack and the plugin. No new automated end-to-end test is planned: the skills are text that an agent follows, so the acceptance pass runs them live. No test reads skill text.

## Integration Tests

### INTEG-1: The run accepts what the script sends
- **Covers:**
  - review-page "Each round's page data is kept as a file" (all scenarios);
  - conversational-review "An answer is checked before it is sent", "Feedback is complete", "A merge is sent only when the page would offer it", "A merge does not silently drop requests" (all scenarios that reach the script).
- **Boundary:** `publishPackage` writes a round to a run folder, `human-workflows/archon/plugin/skills/review-run/send-answer.sh` reads its data file and sends an answer through `archon`, and `startRound` reads that answer.
- **Setup:** a run folder whose ranking has:
  - a High item with a question, and a High item with no question;
  - a Medium item with two questions, one of them with its own source;
  - a Medium item with an unlinked source first;
  - a Low item with a question, and one with no question;
  - a factory item, a screenshot, a command output and a left-off decision.

  A fake `archon` answers `workflow get` and `workflow artifacts` from that folder, and records what `workflow answer` receives.
- **Action:**
  - send feedback with a published option, Other text, an item note, a general note, a comment on each kind of evidence and a factory issue, leaving out the Low items;
  - send a merge with a follow-up and a factory issue, each with a note;
  - send the same choices from the page through the suite's page helper;
  - send each kind of answer the spec refuses, and run `--check` on a good one;
  - send feedback with no work after the archive failed.
- **Assertions:**
  - the run starts the next round, or merges, and records every choice against the item it was made on;
  - the Low question is recorded with its recommended option, and accepted items do not come back on the next page;
  - the script and the page send the same item codes for the same choices;
  - the fake `archon` accepts only the real command's form, `--data-file` holding `ref` and `text` with no `--ref` flag, and the command comments carry `ref` and the evidence's own round;
  - the notes on the merged follow-up and factory issue are in the filed issues;
  - each refusal exits non-zero, names the problem and sends nothing;
  - a merge that would drop a fix, a comment or a note is refused, and the message names it;
  - `--check` sends nothing;
  - the retry after the failed archive is sent;
  - the data file holds the left-off decision and its reason, the page does not, and answering the round leaves the file unchanged.
- **Execution:** `factory-workflows/archon/tests/review-send.test.ts`, in the CI `archon` job, which also runs when the plugin's folder changes.

### INTEG-2: The wait stops at an unanswered page and follows an answered one
- **Covers:** review-response "The skill does not wait for the review", "The skill follows the run after an answer", and "An answer that nothing continues is reported", which must not change.
- **Boundary:** `human-workflows/archon/plugin/skills/implement-on-archon/wait-run.sh` with a fake `archon`.
- **Setup:** run records for a run paused at an unanswered page, one paused with a stored answer that then continues to the next page, and one whose stored answer is not continued. `sleep` and the clock are faked, so the test does not wait.
- **Action:** run the script on each.
- **Assertions:**
  - it stops at once at the unanswered page;
  - it waits through the answered pause and stops at the next page;
  - it reports `not-continued` after ten minutes;
  - it refuses the removed `--answer` option.
- **Execution:** `factory-workflows/archon/tests/review-send.test.ts`, or another existing file there if the size limit requires it. CI `archon` job.

## End-to-End Tests

None beyond the live checks in the acceptance envelope.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - this Mac, with Archon and the pack from the run's worktree;
  - the public trial repository, `pacaplan/archon-live-trial`;
  - a Docker container that `setup-trial` makes.
- **Credentials and secrets:** the forge and provider logins already on this Mac, and the env file that `.claude/skills/setup-trial/SKILL.md` names. Scripts use them. Never print or copy them.
- **Authorized effects:** two kinds of live run, each against the trial repository. Run one at a time, and clean up one before starting the other.
  - **Live trial with `review-run`.** Start it with `bun run live-trial` in `factory-workflows/archon/`, so that it uses this change's pack. A separate agent session, with the plugin loaded from the worktree, runs `review-run` while the tester plays the person. Send feedback on round 1. Review round 2 and merge. Usage on every role, and about an hour or more. One run opens one public pull request, may file one follow-up issue there, and merges into the trial repository's `main`. Clean up by reverting the merge with an ordinary push, checking that `main` has its earlier content, closing the issue, and running `bun run live-trial cleanup <branch>`.
  - **Setup trial with a workflow.** `bash .claude/skills/setup-trial/scripts/trial-claude.sh --workflow <pushed branch> <new folder>`. It installs the plugins from the pushed branch and the released pack. It checks that the changed `implement-on-archon` launches a run on a new machine, and that the trial's script sees its merge answer and follows the run to its end. Claude usage on every role, and 30 to 90 minutes on top of the setup cases. One run opens and merges one public pull request, and the script reverts the merge and deletes the branch. Remove the container afterwards.
- **Live runs:** at most 6 in all, 3 of the live trial and 3 of the setup trial. One of each is expected. The rest are for a failure or a recheck after a fix.
- **Off limits:**
  - filing a real factory issue, because it would be public in `Codagent-AI/agent-workflows`. In the live trial, skip every factory problem;
  - other sessions' runs, servers, browsers and containers;
  - `~/.archon/config.yaml` and its role bindings;
  - force pushes, and any repository other than the trial repository.
- **Permitted substitutes:** the fake `archon` from INTEG-1 for what a live run cannot be made to do: filing a factory issue, a failed archive, an answer from the page during the conversation, a server that cannot start, and a round with no data file, where `review-run` must give the page's address.
- **Known risk areas:**
  - A wrong item code is silent. The run drops the response entry, and the item comes back.
  - Earlier sessions missed factory problems and Low items, and did not say where they went against the page. Check that the conversation covers every item in the data file and shows both recommendations.
  - The setup trial installs the released pack, and never runs `review-run`. It checks only launching, stopping at the page and following the run.
  - The trial change is small, so its page may have few items. Judge the order of presentation from what it has, or from a saved run's data.
  - A person who merges on the page and says nothing gets no report. This is accepted.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| review-page: Each round's page data is kept as a file | INTEG-1 | - | - |
| pack-settings-and-run-files: The review rounds keep their files | INTEG-1 | - | - |
| conversational-review: An answer is checked before it is sent | INTEG-1 | - | - |
| conversational-review: Feedback is complete | INTEG-1 | - | - |
| conversational-review: A merge is sent only when the page would offer it | INTEG-1 | - | - |
| conversational-review: A merge does not silently drop requests | INTEG-1 | - | - |
| review-response: The skill does not wait for the review | INTEG-2 | - | - |
| review-response: The skill follows the run after an answer | INTEG-2 | - | - |
