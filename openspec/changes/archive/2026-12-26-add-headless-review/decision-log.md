## DECIDE-1: Match the page's handling of empty comments
- Step: implement
- Question: Does a whitespace-only comment in the choices JSON request work or block Merge?
- Requirement: Feedback and merge follow the page's rules and never silently drop a request.
- Decision: Validate the file and uniqueness of a supplied comment. Treat a whitespace-only body as an empty field, just as the page does. It neither counts as work nor blocks Merge. A nonblank comment is preserved in feedback and listed in a merge refusal.
- Alternatives: Reject whitespace-only comments or count every submitted comment field as a request.
- Rationale: The page serializes only comments whose body survives trimming, so an empty field carries no request.
- What breaks if wrong: The sender would disagree with the page either by accepting a merge that discards a request or by refusing a merge with only empty fields.
- Evidence: evidence/check-16-tests.log and evidence/check-18-tests.log.

## DECIDE-2: Use the pause to distinguish a missing answer from a reopened round
- Step: implement
- Question: If the ordinary wait returns to the same round number after submission, is the answer missing or did the run reopen the review?
- Requirement: Report an unanswered original pause and otherwise give the page at the next review stop.
- Decision: Compare pause IDs when available. If the answer reopened the same round under a new pause, report its page. Use the round number as the fallback when the earlier pause ID is unknown.
- Alternatives: Always classify by round number, or demand an earlier pause ID before following.
- Rationale: The waiter already reports the occurrence, and a run can reopen the review at the same round after refusing an answer.
- What breaks if wrong: A refused merge could look like a submission that never arrived, or a later-session handoff could fail for lack of the previous pause ID.
- Evidence: evidence/check-21-inspection.txt and evidence/check-23-inspection.txt.

## DECIDE-3: Verify skill instructions by the approved inspection method
- Step: implement
- Question: How should failure branches expressed only in skill instructions be checked when static-content tests and acceptance runs are out of scope?
- Requirement: Verify the approved checklist, add automated failure coverage for executable behavior, and leave live skill acceptance to the independent acceptance step.
- Decision: Inspect the static skill branches and automate their executable boundaries using the named fake-Archon tests.
- Alternatives: Assert prompt wording in tests or add a new end-to-end conversation runner.
- Rationale: Static-content tests are prohibited, and the test plan specifies only the two automated integration checks and no automated end-to-end skill test.
- What breaks if wrong: Treating instruction inspection as an executed conversation could overstate the evidence, and adding conversation tests would duplicate the independent acceptance step and expand scope.
- Evidence: evidence/release-and-coverage-inspection.txt and evidence/targeted-review.log.

## DECIDE-4: Document the migration without making a release
- Step: implement
- Question: Where should users learn about the new page handoff before a new release exists?
- Requirement: Explain how to continue after answering and include the migration in the eventual release notes. Only the release PR adds its versioned changelog section.
- Decision: Document the behavior in the review guide and plugin README now and leave the versioned release notes to the release PR.
- Alternatives: Edit the notes for the already released version or add a future version section early.
- Rationale: The release script takes its notes from the section matching the new version.
- What breaks if wrong: Users could see a migration note attached to a release that does not contain the behavior.
- Evidence: evidence/release-and-coverage-inspection.txt and evidence/check-27-inspection.txt.

## DECIDE-5: Treat the recommendation marker as a fact review-run must be told
- Step: implementation audit
- Question: Design lists the facts `review-run/SKILL.md` gives and says it gives no others that matter. Must it also say that a question's first option is the page's recommendation?
- Requirement: conversational-review, "Both recommendations are shown" and "The person approves what is sent" (report where the answer differs from the page's recommendations).
- Decision: Yes. The data file has no recommendation field, so the skill must be told that the first option is the recommendation. Reported as a finding against CHECK-9 and CHECK-11.
- Alternatives: Rely on the agent to infer it from option order, or add a recommendation field to the data file.
- Rationale: The design allows facts the agent cannot guess, and only the page script and pack source state this one. One sentence in the skill satisfies it without changing the data contract.
- What breaks if wrong: The skill gains one unneeded sentence. Left unfixed, the agent can omit or misattribute the page's recommendation and misreport where its picks differ.

## DECIDE-6: Use the page's Low follow-up defaults on merge
- Step: before-pr review fix for REVIEW-1
- Question: Should omitting a Low question from a merge keep the page's preselected follow-up?
- Requirement: A conversational answer can carry everything the page sends, and a merge keeps follow-up and factory filings while the complete answer is presented for approval.
- Decision: Use the same recommended Low follow-up as the page unless the choices explicitly override it. Show the filing in the checked preview before approval.
- Alternatives: Require an explicit choice for every merge filing, or apply every Low recommendation as a merge decision.
- Rationale: The design spells out defaults in the feedback section and specifies only issue choices for merge. Filtering the completed choices to filings matches the page without treating omitted Low work as a new request.
- What breaks if wrong: An agreed Low follow-up is lost when the reviewer merges in conversation, or an unanticipated filing is omitted from the approval summary.
- Evidence: evidence/review-1-targeted.log and evidence/review-1-approval-inspection.txt.

## DECIDE-7: Live acceptance scratch routing, round 1

- **Question:** Can a live Archon run for this acceptance pass keep generated files and worktrees inside the supplied scratch directory when started from a scratch `--cwd`?
- **Requirement:** Acceptance scratch space requires all temporary files, clones, build outputs, and server working directories to stay under the supplied scratch directory; the test plan authorizes the public trial repository.
- **Reading tested:** Start the approved `codagent-implement-change` workflow with `--cwd` set to a new scratch worktree, the registered trial project, and the changed pack as `--source`; then list the run artifacts.
- **Alternatives:** Continue the run and inspect outside-scratch files; use the setup-trial wrapper; stop the run and classify the live floor as blocked.
- **Rationale:** Verbatim artifact-listing excerpt: `Artifacts for run a2e0c731-49df-47f9-9757-144bb9abe870 (/Users/paul/.archon/workspaces/pacaplan/archon-live-trial/artifacts/runs/a2e0c731-49df-47f9-9757-144bb9abe870):`. Provenance in `acceptance-commands/round-1/inspect-live-artifacts.record` is `archon workflow artifacts a2e0c731-49df-47f9-9757-144bb9abe870 --cwd '/Users/paul/.archon/workspaces/Codagent-AI/agent-workflows/artifacts/runs/d7eda09b-9c96-4f01-b4ec-434f1d1fa24e/.archon/scratch/acceptance-test/trial-worktree'`. The run was cancelled and its worktree and generated artifact folder were removed. The setup-trial wrapper also contains hard-coded `/tmp` working paths. The retained output is `acceptance-commands/round-1/inspect-live-artifacts.txt`.
- **What breaks if wrong:** Treating this as a general Archon workspace-routing rule could hide a way to isolate the run safely, or wrongly attribute an acceptance-environment constraint to the change. Cause remains unconfirmed; no further live run was started.

## DECIDE-8: Isolate the Archon installation for the live review retest

- Step: acceptance fix, round 1, ACCEPT-1.
- Question: Can the next tester exercise the approved live review journey within scratch while keeping the installed Archon project and role bindings untouched?
- Requirement: Keep temporary checkout and run output inside caller-provided scratch. Use only the approved trial repository and existing authorized logins. Preserve the approved workflow and do not touch the host Archon configuration or other sessions.
- Decision: Resolve the test setup by starting a fresh Archon home and SQLite store under scratch, with the trial clone and project registration belonging to that home. Set the repository-documented role defaults at install scope in that disposable home. Use it for launch, review, follow and cleanup. There is no tracked product fix or applicable product unit regression for this finding.
- Alternatives: Move the registered host project, use the existing home with only a different checkout path, or leave the live review untested.
- Rationale: The reported artifact path is consistent with Archon's registered-project storage rooted under the active Archon home. A local script-only probe confirmed that directing the home into scratch confines both worktree and artifact paths. The probe completed, and its read-only frozen workflow snapshot was cleaned after restoring owner-write permissions on its own directories. An isolated forge preflight passed on the trial repository, and the scratch role bindings and both existing provider logins passed preflight. The probe used no providers or forge mutations. The live review journey is still untested.
- What breaks if wrong: If the launch or follow uses the host home, the run can write outside scratch or become invisible to the reviewing agent. If the scratch home lacks provider or forge access, the run stops before it reaches a review page.
- Allowance: The first two recorded attempts are marked no outside effect. One of the three live review trials is charged, leaving two. The local probes and read-only checks did not start another live trial.
- Evidence: The original finding and cancellation are in acceptance-findings.md. The initial probe setup attempts are in evidence/acceptance-1-scratch-routing.log and evidence/acceptance-1-scratch-routing-retest.log. The completed probe and separate cleanup are in evidence/acceptance-1-scratch-routing-verified.log and evidence/acceptance-1-scratch-cleanup.log. The isolated forge, roles and login preflight results are in evidence/acceptance-1-isolated-live-preflight.log and evidence/acceptance-1-scratch-role-preflight.log.

## DECIDE-9: Setup trial remains outside the round-one retest

- Step: acceptance fix, round 1.
- Question: Can the separate fresh-container setup trial also be named as runnable under the current scratch and session boundaries?
- Requirement: The approved setup trial uses a pushed ref and its specified container flow. The tester's scratch restrictions and the prohibition on touching other sessions still apply.
- Decision: Leave the separate setup trial out of this retest. Its launch, answer polling and ordinary wait are still untested in the live container. This step received no CI failures or base conflict to resolve.
- Alternatives: The person can explicitly allow the reviewed container-owned paths and authorize an isolated container instance for this test, or provide a scratch-contained setup harness that preserves the same test. The pushed ref must be available before either option.
- Rationale: The as-written wrapper uses a fixed Docker container name and fixed in-container paths, including /tmp. The local Archon routing probe does not verify containment and isolation for that wrapper. No setup-trial attempts were charged.
- What breaks if wrong: Running the wrapper as-is could remove a container from another session or generate files outside the assigned scratch boundary.
- Evidence: The wrapper uses a fixed container name in .claude/skills/setup-trial/scripts/trial-claude.sh and removes that name before starting in .claude/skills/setup-trial/scripts/common.sh. Its workflow helper uses fixed /tmp output paths. See evidence/acceptance-1-scratch-routing-verified.log for the narrower home-routing verification.
