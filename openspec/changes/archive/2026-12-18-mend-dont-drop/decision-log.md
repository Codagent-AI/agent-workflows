## DECIDE-1: Implementation and verification — ambiguous response item
- Step: Feedback response normalization.
- Question: How should a bare page ID be treated if it also matches the beginning of a note?
- Requirement: A note's text or its start can be recovered, and a response that names a page ID while a note is unanswered must be set aside.
- Decision: Give the page-ID rule precedence. An existing literal note entry also takes precedence over text recovery.
- Alternatives: Treat any prefix as a note, or accept a second normalized entry alongside an existing literal note entry.
- Rationale: Either alternative could close an unanswered note accidentally. The page-ID-alone and note-already-answered cases in `targeted-records.log` show the implementation's boundary.
- What breaks if wrong: An implementor who deliberately uses a bare page ID as the entire note item would have to use the literal note item instead.

## DECIDE-2: Implementation and verification — executable coverage for agent instructions
- Step: Checklist checks involving static instructions.
- Question: How should instructions-only failure cases be verified in an automated implementation pass?
- Requirement: The repository prohibits tests of static content and the approved design specifies instruction-level allowances. The implementation pass cannot run the interactive acceptance trials.
- Decision: Inspect setup, exhaustion, timeout and related instructions as planned and test executable branches in the named automated tests. Leave behavioral execution of the instructions to the approved acceptance step.
- Alternatives: Add script enforcement, assert the instruction text in an automated test, or operate the product during implementation.
- Rationale: Those alternatives would change approved scope or violate a test boundary. `check-06.md`, `check-07.md`, `check-10.md` and `check-12.md` record the inspections.
- What breaks if wrong: Inspection can establish that the rules are present and consistent but cannot show that a live agent follows them.

## DECIDE-3: Implementation — prior links on edited review findings
- Step: Shared ranking placement and page edits.
- Question: Should replacing a stored finding's valid file link add the old link back as a required fact?
- Requirement: An edit changes only the named fields, and placement fills required records' missing or broken links.
- Decision: Preserve a page edit's usable finding links. Use the stored finding's links to recover when none remain usable. Continue filling links to any other required records the item covers.
- Alternatives: Always append the previous finding links, or never recover a finding's prior links.
- Rationale: Prior file links are editable evidence for that finding. Appending them silently changed the stored finding basis and kept links that an edit intentionally replaced. The accepted replace and move tests in `targeted-link-mends.log` show the difference.
- What breaks if wrong: A valid link could omit a supporting target someone expected to retain, or a finding could keep stale evidence and fail to close on the next page.

## DECIDE-4: Implementation — automated test file limits
- Step: Acceptance log, page edit and verdict integration coverage.
- Question: Where should the named tests live when adding them to the listed files exceeds the pack's 500-line limit?
- Requirement: Use the existing Archon test suite and keep the pack's lint limits.
- Decision: Put the additional cases in acceptance-history.test.ts, page-review-mends.test.ts and review-verdicts.test.ts inside the same tests directory. Leave the existing cases and test command in place.
- Alternatives: Shorten or remove existing cases, raise the limit or create a separate suite.
- Rationale: The pack's AGENTS.md explicitly allows companion test files when needed. The new files execute in `targeted-records.log` and `targeted-link-mends.log`, and the unchanged suite command includes them.
- What breaks if wrong: A caller targeting only the original filename would miss the added integration cases.

## DECIDE-5: Verification — three-page closure timeout
- Step: Broader automated run and targeted rerun.
- Question: How should the three-page fake-forge case be covered after it exceeded Bun's five-second default under the broader run?
- Requirement: Keep the named integration assertions, the default tier limits and one broader run.
- Decision: Give that integration case ten seconds and rerun the affected case group only.
- Alternatives: Skip the missing-response case, rerun the whole suite, or shorten the three-page path.
- Rationale: `tier-2-bun.log` records a timeout during the final Git read. The unmodified case passed in isolation in `check-17-closure.log`, and the complete case group passed again in `post-tier-2-placement-and-closure.log`.
- What breaks if wrong: Ten seconds could mask a small runtime regression in this test, though the test still checks each page and remains within the approved tier limit.

## DECIDE-6: Implementation — detached required record links
- Step: Ranking placement after the broader test run.
- Question: What happens to a link filled from a required record when placement removes that record from the item?
- Requirement: Keep links belonging to the sources an item covers and preserve other valid links.
- Decision: Remove links belonging exclusively to detached records, keeping links also owned by a remaining record.
- Alternatives: Leave all filled links, or discard every link and rebuild the item.
- Rationale: `tier-2-bun.log` showed unrelated decision links left on factory items after source trimming. The factory observation, overlapping item and detached-commit tests pass in `post-tier-2-placement-and-closure.log`.
- What breaks if wrong: An old link could imply coverage the item no longer has, or source trimming could remove an unrelated valid link.

## DECIDE-7: Audit: CI report wording about requesting work
- Step: Implementation audit of mend-dont-drop.
- Question: Is the statement under design.md "Risks / Trade-offs" that the CI report says to use a review thread or a requested-changes review a requirement?
- Requirement: design.md, Risks: "The docs and the CI report say to use a review thread or a requested-changes review."
- Decision: Treat it as part of the approved design. The CI report lacks that sentence, so it is reported as a finding.
- Alternatives: Treat the heading "Informational Conversation Comments" as enough, or treat the Risks section as non-binding.
- Rationale: It is the design's stated mitigation for ignoring a person's top-level comment when the review page is off, and adding it changes no approved behavior.
- What breaks if wrong: The CI report gains one line the user did not ask for.

## DECIDE-8: Audit fixes — blank label on a usable link
- Step: Resolve audit findings for CHECK-18 and CHECK-26.
- Question: How should placement handle a link with a usable target and no label when the ranker or page reviewer supplied no record label?
- Requirement: Mend the broken field and retain usable items and edits. Drop a link only when it cannot be kept or repaired.
- Decision: Give the usable target the label Source. Discard targets that are empty or fail resolution, and recover record links as usual.
- Alternatives: Discard every unlabeled link or skip the entire item or edit.
- Rationale: The target supplies the link's destination. Inventing a descriptive label would make a claim about its contents, and dropping the link could discard the only usable target. The blank-label ranking and page-edit cases in `audit-fixes-targeted.log` exercise both affected entry points.
- What breaks if wrong: A generic label could be less helpful than what the ranker would have written, but the link and its item remain available.

## DECIDE-9: Audit fixes — live effects with leading punctuation or text
- Step: Resolve CHECK-33.
- Question: What distinguishes an explicit no-effects declaration from a description whose value is empty on its first line or begins with None?
- Requirement: A live test receives CI credit only when its plan says CI runs it.
- Decision: Treat a present effects field as live unless its value is the standalone word None, with an optional period. Continue reading CI permission from its first word.
- Alternatives: Classify only by the first word, or treat a field with no inline value as absent.
- Rationale: Both alternatives could credit a live test whose actual effects are described after that word or on the next line. The two INTEG-8 cases passed in `audit-followup.log`.
- What breaks if wrong: A malformed no-effects declaration may leave a row red until the plan is corrected.

## DECIDE-10: Before-PR review — associating live tests with file citations
- Step: Resolve REVIEW-1 and REVIEW-2 in the before-PR cycle.
- Question: Which references should associate a file-only citation with an excluded live test when the plan has no dedicated file field?
- Requirement: A live test outside CI receives no CI credit. A local test and a CI-approved live test retain their normal credit.
- Decision: Use normalized test file paths explicitly named in the entry's prose, including its Execution line. A matching excluded path vetoes credit even alongside a different CI citation. Ignore fenced examples when interpreting the plan's headings, fields and named paths.
- Alternatives: Add a required plan field or infer paths from the invoked scripts and test commands.
- Rationale: The existing format already supports naming the file and can be read without executing commands or requiring a migration. Unit cases in `before-pr-review-ci-unit.log` cover file-only and mixed citations and both fence styles.
- What breaks if wrong: A file-only citation cannot be associated with a live entry that never names the path in prose. A file named in an excluded entry also vetoes credit when the same file contains another test that runs in CI.

## DECIDE-11: Before-PR re-review — file paths inside command fences
- Step: Resolve REVIEW-3.
- Question: Should a fence suppress file references as well as headings and metadata?
- Requirement: A file-only citation of a live test outside CI must receive no CI credit.
- Decision: Supersede the prose-only path lookup. Use both prose and fenced text in the excluded entry to find file references. Keep headings and metadata in fences nonstructural.
- Alternatives: Require a path in prose or recognize paths only in one execution-block format.
- Rationale: Existing plans can show their entire execution command in a fenced block. The unit cases in `before-pr-round-2-review-ci-unit.log` cover a path named only in that block and verify that fake headings and fields in a fence remain ignored.
- What breaks if wrong: A test file shown only as an illustrative example in an excluded entry can also veto credit if the checklist cites that exact file.

## DECIDE-12: Acceptance round 1 — isolated home for the maintenance trial
- Step: Triage ACCEPT-1 and repair the acceptance environment.
- Question: Can the trial use a scratch clone and keep run output under scratch without altering the existing registration or shared role bindings?
- Requirement: The approved acceptance envelope permits scratch Archon homes, requires the live trial to use the supplied scratch area, and puts the shared Archon installation and its role bindings off limits.
- Decision: Prepare a clean clone and a separate Archon home under the caller's scratch directory. Register the clone there. Use the documented Claude model-size defaults for the four roles in that isolated home. Retest with that absolute ARCHON_HOME carried through all trial commands. Leave the live trial to acceptance.
- Alternatives: Rebind the shared project registration, use the shared installation with only a scratch cwd, or change the pack or launcher for this machine's setup.
- Rationale: The two launch attempts cited by ACCEPT-1 show that cwd isolation did not isolate registration or output storage. Installed Archon resolves project storage and detached child output from its home. The local registration and isolated aliases are in `acceptance-1-scratch-preflight.log`. A read-only forge check passed using the existing gh login in `acceptance-1-isolated-forge-check.log`. No shared settings or tracked files changed.
- What breaks if wrong: An invocation that loses ARCHON_HOME can hit the same registration collision or write output into the shared installation. If a provider login cannot be reused from the isolated home, the trial will stop at provider startup. Check the actual launch receipt paths and provider startup in the next round.

## DECIDE-13: Acceptance round 2 — second review page completion

**Question:** Does the review workflow complete and expose a second-round review page after the first page's submitted feedback?

**Requirement:** The round-2 retest instructions require checking the next review page and what came back/closed after the selected feedback.

**Reading tested:** The first review form response was submitted successfully over the isolated HTTP server. Afterward, the run remained at `review-package__review-page`; its receipt reported an unfinished execution. I stopped the server and abandoned the scratch run to satisfy the required process and trial cleanup.

**Alternatives:** Treat the stalled page generation as a product failure; treat the run as incomplete with cause unconfirmed; restart the workflow and continue the next page.

**Rationale:** The retained receipt and transcript prove that page generation had not completed, but do not establish whether the delay came from the page provider, environment, or product. Restarting would no longer be the same retest journey and would leave additional work beyond the authorized trial.

**What breaks if wrong:** A product defect here would leave the reviewer without the follow-up page needed to inspect the result of requested feedback. The second-round page and its post-feedback state remain unverified.

**Evidence:** `acceptance-commands/round-2/inspect-nested-run-after-server-restart.txt`; scratch transcript `.../.archon/scratch/acceptance-test/isolated-archon-home/workspaces/pacaplan/archon-live-trial/logs/cf5a0463-3f31-4039-9972-fecbe01b4a8f.jsonl`.

## DECIDE-14: Acceptance round 2 — live feedback trial ended before its second page
- Step: Triage the ACCEPT-1 retest.
- Question: Does the incomplete second page warrant a pack fix, and is another live attempt authorized?
- Requirement: The approved envelope allows one live maintenance trial and asks acceptance to observe the next page after submitting feedback. The round supplied no CI report for the outer change.
- Decision: Close the scratch-isolation impediment on the tester's confirmation. Record second-page publication as incomplete. The available execution record does not identify a reproducible pack failure to fix.
- Decision needed from the user: Authorize another live trial with time for second-page review and publication, or accept that the live second-page observation remains incomplete and assess the existing automated coverage.
- Alternatives: Change the page-review timeout or path based solely on the cancellation, or launch another trial on the original allowance.
- Rationale: The authorized trial used isolated paths, reached PR review, classified the top-level comment as informational, and accepted feedback. The read-only nested-run query in `acceptance-2-trial-status.log` shows successful response validation, finalize, ranking placement, and page preparation. The run was cancelled at 19:44:51 UTC while the second page's review was still running, about 105 seconds after it started. The first page's publish record predates the feedback, so it does not verify a second page. No base merge, environment change, or tracked change was needed in this fix round.
- What breaks if wrong: A latent problem during page review, edit application, or publication could have survived the cancellation. Treating the cancellation as a defect would change the workflow without evidence, and another fresh trial would exceed the approved live allowance.

## DECIDE-15: Keep required setup and cleanup within an admitted acceptance check

- Step: Finalize review thread `PRRT_kwDOVpnmKM7GTEA2`.
- Question: Does the allowance stop required teardown when a check uses the final available run?
- Requirement: The approved live-test allowance requires the step to do the named setup, count its effects as part of the run, and undo it afterwards. Each retry counts as a new run.
- Decision: Clarify the acceptance instructions so a check is recorded once before its first outside effect. That run includes its named setup and required cleanup. Keep separate charges for retries and independent exploratory actions. Leave the approved specification intact.
- Alternatives: Charge setup and teardown separately or expand the allowance unit for all exploratory activity.
- Rationale: Separate charges can consume the last run during setup or prevent authorized teardown after a failed check. Grouping independent exploratory actions could allow work beyond the approved envelope. The inspection is in `finalize-live-allowance-inspection.md`.
- What breaks if wrong: Misclassifying a separate action as setup can undercount live usage. Required cleanup stays bounded by the approved plan and envelope.

## DECIDE-16: Apply live-test settings to unnumbered plan entries

- Step: Review round 2, checklist feedback.
- Question: How should CI credit identify a live test when a maintenance plan uses a descriptive heading without a test ID?
- Requirement: A row naming a live test receives CI credit only when its plan entry explicitly permits CI to run it.
- Decision: Apply explicit live metadata under unnumbered headings. Associate an unnumbered test with the paths its entry names. Keep headings inside fences nonstructural and keep numbered entries' subsections attached to their parent.
- Alternatives: Require numbered entries for live settings, or grant credit for arbitrary heading text.
- Rationale: The live fields already declare the restriction. A file reference associates the checklist row without expanding automatic test-ID credit. The unnumbered-plan and numbered-subsection regressions passed in `feedback-2-check-33.log`.
- What breaks if wrong: A path named in an excluded live entry vetoes credit even if that file also contains a separate test that CI runs. An unnumbered entry with no identifiable file path cannot veto a file-only citation.

## DECIDE-17: Prefer frozen acceptance count and omit an unknown count

- Step: Review round 2, acceptance handoff feedback.
- Question: Which count belongs in a failed acceptance handoff after an early stop, regeneration, or later retest?
- Requirement: Report how many acceptance rounds ran. Keep the original acceptance outcome distinct from later review retests.
- Decision: Use the round already recorded with the acceptance failure, or the latest acceptance round marker when the failure is first written. Omit a count when neither is available.
- Alternatives: Use the configured ceiling, or use the current marker even after a retest has advanced it.
- Rationale: The ceiling is a limit, and a later retest can change the marker. The early-stop, missing-count, rerun and retest cases passed in `feedback-2-acceptance-handoff.log`.
- What breaks if wrong: A missing or incorrect failure record could hide the count or display a count from the wrong round. Neither case should be repaired by guessing from the ceiling.

## DECIDE-18: Keep execution and allowance subsections with unnumbered tests

- Step: Finalize review thread `PRRT_kwDOVpnmKM7GxQ2Q`.
- Question: How should the parser distinguish explanatory subheadings from separate tests in a plan without IDs?
- Requirement: Paths named by an explicitly excluded live test must receive no CI credit. Neighboring local and CI-approved tests retain their credit.
- Decision: Keep nested execution, setup, teardown, cleanup, and allowance headings with the current unnumbered test. Use distinct test headings to start new entries and preserve the existing numbered-entry hierarchy.
- Alternatives: Split at every heading, or fold every nested heading into its parent.
- Rationale: Splitting disconnected the test path from its live settings, as reproduced in `fix-pr-live-subsections-reproduction.log`. Folding all descendants would mix tests under a group heading. The regression and other CI-inventory cases passed in `fix-pr-live-subsections-check-33.log`.
- What breaks if wrong: A custom subsection title outside the recognized set may be treated as a separate entry, so a path and live setting split across unrecognized headings can still be disconnected.
