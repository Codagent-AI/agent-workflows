## DECIDE-1: Preserve the forge’s comment order

Step: Maintenance intake, CHECK-5.
Question: How can intake put comments oldest first if the forge does not expose timestamps?
Requirement: Save every comment oldest first with its author.
Decision: Preserve the order of the returned collection. The forge contract requires oldest-first results and does not include timestamps. Test generated output with distinct comments in the order the contract supplies.
Alternatives: Sort on an optional timestamp or on comment IDs. Neither field is a portable chronology key under this contract.
Rationale: `forge-comment-contract.txt` shows both the order guarantee and the response fields.
If wrong: A forge plugin that violates its contract could produce incorrectly ordered comments.

## DECIDE-2: Keep issue default branches distinct across repositories

Step: Launch skill, CHECK-31.
Question: How should the branch name distinguish different hosts or owner and repository names that flatten to the same slug?
Requirement: Default branch identity must reuse the same issue's branch and distinguish issues of different repositories.
Decision: Keep the design's readable issue-owner-repo-number stem and add 16 hex digits of SHA-256 of the canonical item.
Alternatives: Use only the design's stem, or use only a digest.
Rationale: `issue-branch-identity.txt` shows that the stem alone collides for a-b/c and a/b-c and for identical repo paths hosted on different forges. The suffix keeps the branch readable and derived from the canonical issue.
If wrong: A branch name could collide and a new issue could reuse an unrelated branch.

## DECIDE-3: Apply the skill rename to live files and let archive merge the spec delta

Step: Skill rename verification, CHECK-37.
Question: Should implementation edit the active baseline specs so the search outside archived changes has no former skill name?
Requirement: The new skill fully replaces the former skill. Existing approved spec deltas change the current requirements during archive.
Decision: Rename all operational references now and leave the baseline spec updates to the archive step. Keep the broad search result and a scoped implementation search.
Alternatives: Edit baseline specs during implementation or skip reporting their search hits.
Rationale: `check-37.txt` shows that only the baseline requirements retain the former name and that the corresponding approved deltas update them. Editing those specs now would duplicate the normal archive merge.
If wrong: The old skill name could remain in baseline docs after archive if a delta misses a requirement.

## DECIDE-4: Retain no-delta archive failures without a spec repair

Step: Archive routing, CHECK-27.
Question: How should a marked change report an archive failure when it has no delta to repair?
Requirement: A marked change uses the normal archive command and does not run a delta repair.
Decision: Preserve the failure detail for the round report and route the marked failure past the delta repair. Ordinary archive failures still use the existing repair route.
Alternatives: Send the failure to a delta repair anyway, or turn the failure into a fatal node error that prevents the review package.
Rationale: `check-27.txt` exercises a fail from OpenSpec validation and verifies the retained reason. The maintenance graph fixture checks the no-delta route without changing the existing workflow's fixtures.
If wrong: The review package could lose the cause of an archive failure, or an agent could be asked to create a spec delta for maintenance.

## DECIDE-5: Require a clean triage starting checkout

Step: Triage guard, CHECK-15.
Question: Can triage safely start on a worktree with changes already present?
Requirement: Triage may change only its new change folder and a stop leaves the checkout untouched.
Decision: Reject pre-existing Git changes for the triage checkout observation. Normal launch uses a new worktree. This also protects shared definition commit when a direct launch uses the existing checkout.
Alternatives: Ignore changed paths already listed in the observation, or capture and compare additional filesystem state.
Rationale: Ignoring dirty paths can hide later changes to the same files. The focused guard test in `check-15.txt` covers refusal of an already dirty start.
If wrong: A direct launch on a dirty checkout might fail even when its changes were unrelated.

## DECIDE-6: Detect empty change directories relative to triage start

Step: Audit resolution, CHECK-15.
Question: How can the stop guard detect an empty change directory that Git cannot see?
Requirement: Triage must leave no new change folder when it stops.
Decision: Snapshot the OpenSpec change directories before the agent and compare them on stop.
Alternatives: Rely on Git or reject every empty folder.
Rationale: The two regression cases in `audit-check-15.txt` show that Git omits the added directory and that the guard preserves an empty directory already present.
If wrong: A stop could leave a new definition directory behind or reject a clean, unchanged checkout.

## DECIDE-7: Run every fixture of both affected entry workflows

Step: Audit resolution, CHECK-16, CHECK-27 and CHECK-36.
Question: How should the audit refresh the complete archive-gate coverage within the targeted-run instruction?
Requirement: The existing entry's fixtures must still pass. The audit-resolution step calls for a targeted run and excludes rerunning the whole suite.
Decision: Use the pack fixture command in a scratch copy with both affected entries' entire fixture sets and all workflow definitions retained. Assert stop routing and the saved terminal reason from the dry-run JSON trace because the fixture declaration cannot assert either negative reachability or output.
Alternatives: Rerun only the previously identified archive fixtures or rerun every fixture suite.
Rationale: `audit-fixtures.txt` shows the global workflow validation and all 81 cases in the affected entries, including the trace assertions. Leaving the unrelated fixture sets out keeps the run targeted.
If wrong: An archive consumer could be missed, or future changes to the trace format could break the additional assertions.

## DECIDE-8: Acceptance trial, round 0 — source of PR 16 merge

Step: Maintenance proceed with `stop_after: acceptance`.
Question: Why did the trial PR show as merged at run completion when the approved scenario requires a draft PR and an unarchived change?
Requirement: `pack-settings-and-run-files`, “Stop after acceptance”; the PR must remain draft and the change unarchived.
Reading tested: The run record shows `stop_after: acceptance`, `review_wait: true`, successful acceptance, skipped `review-rounds`, and a completed `end-after-acceptance`. Its `pull-request.json` recorded `draft: true`. GitHub later reported PR 16 merged at `2026-12-02T04:48:13Z` by `pacaplan`, with `autoMergeRequest: null`, no review decision, and zero reviews. The run log did not contain a merge operation. Evidence: `acceptance-commands/round-0/issue-number-proceed-trace.txt`, `issue-number-pr-at-open.txt`, `issue-number-pr-attribution.txt`, and `issue-number-pr-events.txt`.
Alternatives: The workflow or its completion hook merged the PR; an unrelated process or actor using the same owner credentials merged it.
Rationale: The run record and GitHub event prove the resulting state but do not identify the initiating process. The cause remains unconfirmed, so this is recorded as an assumption rather than a product finding.
What breaks if wrong: The reviewer could overlook a workflow path that merges a PR before the person reviews it, or attribute an external action to the pack.

## DECIDE-9: Archive exploration, round 0 — initial scratch fixture validation

Step: No-delta archive exploration.
Question: Why did the first scratch fixture report that it had no delta when its change folder included `skip_specs: true`?
Requirement: A marked maintenance change archives without merging or creating specs.
Reading tested: The retained report at `acceptance-commands/round-0/initial-scratch-archive-failure.json` contains `Change 'archive-retry-demo' has issues` and `Change must have at least one delta`. The provenance was the real OpenSpec 1.17.0 CLI invoked through the archive module’s `Exec`; a direct `openspec validate --type change archive-retry-demo` produced the same message. The fixture did not provide a valid retry observation.
Alternatives: The marker could have been malformed or not recognized by the CLI; the scratch change setup could have been incomplete; the CLI invocation could have read a different folder.
Rationale: The retained output does not establish which alternative applies. Cause unconfirmed. I replaced this fixture with a real Git-absence fault, restored Git and observed a successful later-round retry. I did not record the initial attempt as a product defect.
What breaks if wrong: Treating a malformed fixture as a product failure or as evidence that the no-delta path passed would misstate archive behavior.

## DECIDE-10: ACCEPT-1 — Give a completed triage stop its own outcome

Step: Acceptance fixes, round 0.
Question: How should the run report needs attention while retaining the design's terminal result and avoiding a pause?
Requirement: A triage stop ends as needs attention, preserves its reason, releases the run for relaunch, and leaves no change or delivery work. The design keeps `succeeded: false` and `TRIAGE_STOPPED:` in the saved result.
Decision: Use a maintenance-only authored enum outcome. A stop writes `needs_attention` to Archon's `completed_outcome`, retains the boolean and full reason in the saved payload, and leaves the item open for a new run. Ordinary maintenance outcomes retain their succeeded or failed meaning. The existing implementation workflow keeps its boolean outcome.
Alternatives: Retain the boolean as the authored verdict, report a stop as success, or pause the workflow.
Rationale: `accept-1-outcome-contract.txt` shows that Archon's boolean outcome admits only succeeded and failed and that the typed outcome supports a separate terminal value. `accept-1-terminal-unit.txt` verifies the wiring and result branches. `accept-1-watcher-unit.txt` verifies the new display field and legacy fallback. The existing stop fixture and JSON trace regression now expect the distinct outcome. They were not executed during the unit-only fix round.
If wrong: An external consumer that reads only the legacy `outcome` column can miss the authored outcome on maintenance runs. A consumer must prefer `completed_outcome` and fall back to `outcome`.

## DECIDE-11: ACCEPT-2 — Escalate the unconfirmed merge of live-trial PR 16

Step: Acceptance fixes, round 0.
Question: What initiated the merge of PR 16 at the terminal timestamp?
Requirement: `stop_after: acceptance` leaves a draft PR and an active change for review or cleanup. The acceptance envelope requires closing the trial PR.
Decision needed: The repository owner needs to identify the action using the `pacaplan` credentials, or determine that the available audit data cannot establish its source. Retest on a fresh authorized issue and PR. The merged PR cannot be closed as a draft.
Alternatives: A pack or engine completion action initiated the merge, or a separate automation or person used the same credentials.
Rationale: The acceptance report confirms the merge and reports no tester merge command, but cannot attribute the initiating process. `accept-2-pack-routing-inspection.txt` shows that acceptance-only bypasses the review loop that contains the pack's merge path. That inspection does not establish what happened at GitHub. No product change or retrospective repository mutation is justified on this evidence.
If wrong: A pack-triggered merge could be overlooked, or an external merge could lead to an unnecessary change to the approved delivery behavior.

## DECIDE-12: Acceptance setup, round 1 — scratch clone registration refusal

Step: Live-trial setup before the selected retests.
Question: Why did the first launch attempt against a scratch clone not start?
Requirement: Run the authorized live trial while keeping disposable clones under the supplied scratch directory.
Reading tested: Retained CLI output says `Cannot run workflow: project registration failed.` It identifies `pacaplan/archon-live-trial` as already registered at `/Users/paul/.agent-workflows/live-trial/archon-live-trial` and refuses a second clone. The provenance is `bun tests/live-trial.ts` invoking `archon workflow run ... --cwd <scratch clone>`; the command returned before any run or agent started. Evidence: `acceptance-commands/round-1/plain-trial-registration-failure.txt`.
Alternatives: Replace the registered project path; use the existing registered trial checkout; or configure a separate Archon home and repeat its model/forge bindings.
Rationale: I used the existing registered trial checkout through the repository's authorized live-trial helper. The required stop and proceed retests completed, and I closed all created issues/PRs and removed the created branches and worktrees. No registration was changed.
What breaks if wrong: Replacing the registered project or using a separate empty Archon home could disrupt the existing user's project registration or omit approved credentials and role bindings.

## DECIDE-13: Acceptance PR-state retest, round 1 — no recurrence

Step: Fresh maintenance proceed journey with `stop_after=acceptance`.
Question: Does the pack again change the PR state after opening a draft PR?
Requirement: The change remains active and the PR remains draft and open until tester cleanup.
Reading tested: Run `2388ab7e-fcdb-4b0d-bb53-f9bb5ab905c1` ended successfully at acceptance. PR #20 was open, draft and unmerged before tester cleanup; the authorized cleanup then closed it. Evidence: `acceptance-commands/round-1/proceed-trial-observed.txt`, `proceed-pr-before-cleanup.txt`, and `proceed-cleanup.txt`.
Alternatives: A workflow or completion action changes the PR; another process or actor changes it; the prior PR #16 event was an isolated external change.
Rationale: The prior PR #16 initiating process remains unknown, but no state change recurred in this fresh run. Keep the original attribution question open as historical ambiguity; no new defect is established by this retest.
What breaks if wrong: An intermittent or externally initiated merge could be missed if a future acceptance run changes state again.
