## DECIDE-1: Implementation — carried finding with a deleted target
Step: Implement page-review finding inventory.
Question: How can a previously linked finding appear again after its last target is deleted?
Requirement: A later round requires the finding again when its linked file no longer exists. Page file links point to the current head.
Decision: Compute the finding’s comparison value from its original targets, including missing-file markers, and omit unresolved targets from its current item. Allow this persisted finding to retain its original tier when its last link disappears.
Alternatives: Drop the finding because its file no longer exists, or attach a link to a different revision.
Rationale: The target’s disappearance must reopen the finding without creating a dead or misleading link. Verification is the deleted-target case in `evidence/check-12-findings.log`.
What breaks if it is wrong: The later ranking could either silently lose the finding or fail deterministic placement when every target is gone.

## DECIDE-2: Audit — whether indented code blocks count as code in the archive link rewrite
Step: Audit of fix-review-page-items.
Question: The design names fenced blocks and inline spans as skipped. Must the rewrite also leave indented code blocks alone?
Requirement: change-archive, "The archive keeps relative links working": the script MUST NOT change links inside the folder, full URLs, links starting with `/`, or code.
Decision: Yes. An indented code block is code, so rewriting a link in it is a violation. The design's list does not narrow the spec.
Alternatives: Treat the design's two forms as the whole meaning of "code".
Rationale: The spec states the rule without exceptions, and the design does not say indented blocks may be changed.
What breaks if it is wrong: The implementor does extra parsing work for a form the user did not mean to protect.

## DECIDE-3: Audit — a key evidence pick that names only unknown files
Step: Audit of fix-review-page-items.
Question: Does a `pick-evidence` edit whose non-empty file list holds no known id empty the key evidence?
Requirement: review-handoff, "The script limits what an edit can do" (an edit the script cannot apply is skipped) and "A script writes factory items" (the card names each edit skipped or undone); design.md, "Applying the edits".
Decision: No. Such an edit is skipped and listed on the card, and the picks stay. Only an explicitly empty list empties them. Unknown ids dropped from a partly valid list are listed too.
Alternatives: Treat it as a deliberate emptying, as the current code does.
Rationale: The reviewer asked for other evidence, not for none, and a silent wipe hides the mistake.
What breaks if it is wrong: A page keeps picks the reviewer meant to remove by naming nonexistent files.

## DECIDE-4: Audit — requiring a file link to promote a factory item
Step: Audit of fix-review-page-items.
Question: May the script refuse to promote a factory item into a tier when the new item links no file?
Requirement: review-handoff, "Concerns the page review adds have their own source"; design.md states the file-link rule for `add` only.
Decision: Accept the implementor's rule and raise no finding. The review command already asks for a linked file on every new or promoted concern, and the cause being traced is in the pull request.
Alternatives: Allow a commit or log link alone on a promoted concern.
Rationale: A promoted concern is a new finding source and is held to the same rule as an added one.
What breaks if it is wrong: A promotion that cites only a commit is skipped and the item stays in factory, listed on the card.

## DECIDE-5: Audit resolution — existing issue links in prepared feedback recaps
Step: Resolve the feedback recap link finding.
Question: How should prepared data represent a previously filed issue when the recap also contains git links?
Requirement: Prepared links identify their target and whether git resolves it at the head. Published recaps preserve filed issue links.
Decision: Keep an issue URL as the prepared target with resolved set to false. Keep its existing forge href in the published recap.
Alternatives: Omit the link from prepared data, or mark the recorded issue URL resolved without a corresponding git object.
Rationale: The reviewer retains the issue context and the flag remains about git resolution. The feedback recap test in `evidence/audit-targeted.log` exercises both a recorded issue and local commit targets.
What breaks if it is wrong: The reviewer could mistake a saved issue for an unresolved repository link and omit useful recap context.

## DECIDE-6: Before-PR review — explicitly fixed page finding after linked lines change
Step: Resolve REVIEW-1.
Question: Should a change to the originally linked lines reopen a page finding after a fixed response?
Requirement: Later rounds track each finding’s answer and linked content. CHECK-12 calls for dismissal when fixed and reopening when linked content changes after a no-work answer.
Decision: An explicit fixed response closes the existing finding source even if the fix changed its linked lines. No-work answers still reopen when linked content changes. A later recurrence can be raised as a new finding.
Alternatives: Reopen the fixed source on any changed print, or add a separate post-fix snapshot to distinguish the repair from later edits.
Rationale: The original print predates the repair, so it cannot distinguish a successful fix from a recurrence. The definition already provides a fresh page review in later rounds. The unit case in `evidence/before-pr-review-unit.log` exercises a fix answer and changed linked lines alongside changed and unchanged no-work answers.
What breaks if it is wrong: If acceptance expects an old fixed source to reopen automatically after a separate later edit, the recurrence will rely on the page reviewer noticing it and creating a new finding.

## DECIDE-7: Acceptance round 0 — live-trial project registration

- **Question:** Can the approved live change trial run from the caller-provided scratch clone while a different clone of the same repository is registered with Archon?
- **Requirement:** The test plan authorizes live change and maintenance trials; this pass must exercise their user-visible paths and clean their trial branches afterward.
- **Reading tested:** The run script’s actual `archon workflow run codagent-implement-change ... --cwd <scratch clone>` invocation failed before creating a run. Its retained output is [`acceptance-commands/round-0/live-trial-launch-failure.txt`](acceptance-commands/round-0/live-trial-launch-failure.txt). Excerpt: “Cannot run workflow: project registration failed. Error: Project `pacaplan/archon-live-trial` is already registered at `/Users/paul/.agent-workflows/live-trial/archon-live-trial`, a different clone ...”. Provenance: `bun run live-trial` invoked the real `archon workflow run` CLI against the scratch clone; gh/GH_TOKEN credentials were not used for this failure, and no run ID was returned.
- **Alternatives:** Use the already-registered clone; register or replace the project; create a worktree from that clone.
- **Rationale:** Those options touch or depend on another session’s registered checkout and fall outside the supplied scratch-only envelope, so the cause is attributed only to the observed Archon registration constraint.
- **What breaks if wrong:** The live page review, generated page, live push path, maintenance page-off ending and browser behavior remain unobserved. Cause is confirmed for this launch failure; no product cause is implicated.

## DECIDE-8: Acceptance fix — ACCEPT-1 isolated trial registration

- **Step** — Repair the live acceptance environment.
- **Question** — How can the scratch checkout register while the same remote is already registered in the shared Archon home?
- **Requirement** — Exercise the approved two live trials with scratch resources and preserve the existing checkout, config and shared registry.
- **Decision** — Provision a dedicated scratch Archon home with a fresh SQLite registry and a clean clone of the trial repository. Reuse the required role bindings and local assistant settings in the scratch config. Keep launcher and cleanup commands in the same scratch environment, with DATABASE_URL and the GitHub token overrides unset.
- **Alternatives** — Reuse or alter the existing project registration, or change the launcher’s defaults for all users.
- **Rationale** — The launcher already accepts LIVE_TRIAL_DIR and inherits ARCHON_HOME. Explicit isolation resolves the conflicting registration before launch and scopes the repair to acceptance. The local clone and Archon project registration succeeded. See `evidence/acceptance-1-isolated-registration.log`. The retest reason records the exact environment.
- **What breaks if it is wrong** — A live trial started with a different Archon home or an inherited database URL can hit the original registration collision or make later commands look in a different registry. The next acceptance round verifies the live workflow launch and resulting behavior.

## DECIDE-9: Acceptance round 1 fix — ACCEPT-1 use the caller-provided scratch directory

- **Step** — Repair the acceptance setup after round 1.
- **Question** — Where can the isolated registry and clone live so the acceptance tester can use them?
- **Requirement** — The acceptance command binds scratch_dir to the run artifacts’ .archon/scratch/acceptance-test directory and prohibits the worktree and system temp directory.
- **Decision** — Provision a new trial subdirectory within the bound scratch directory. Use it for both ARCHON_HOME and LIVE_TRIAL_DIR. If the caller changes the scratch binding, use the new allowed directory rather than any fixed path from this round.
- **Alternatives** — Keep the first isolated environment in system temp, or use the shared registered checkout.
- **Rationale** — Round 1 exposed that the first retest note pinned disallowed paths. The new canonical paths are under the allowed scratch directory. A clean clone of the trial repository registered successfully in the new isolated SQLite database. The reproduction is in `evidence/acceptance-1-permitted-registration.log`.
- **What breaks if it is wrong** — Reusing the old paths would stop the tester before launch again. Using the shared registry could reproduce the original clone collision. The next acceptance round still needs to exercise the live launch and both workflow paths.

## DECIDE-10: Acceptance round 2 — trial workflow helper reads failed without retained output
Step: The sample run's round-1 acceptance preparation and round-2 feedback response.
Question: Why did two local helper commands fail while those agents were reading trial artifacts and source files?
Requirement: Read retained failure evidence before attributing a failed run to the environment or out of scope; when the cause is not established, record the failure and keep its cause unconfirmed.
Reading tested: The isolated trial transcript at `acceptance-evidence/round-2/change-helper-failed-events.jsonl` records a failed `find artifacts -maxdepth 1 -type f 2>/dev/null` subtask at the acceptance-test step and a failed `cat src/{cli,cli.test,config,config.test}.ts ...; rg ...` subtask at feedback response. The retained provider events say `"status":"failed"` but include no stdout or stderr for either command. The feedback agent then continued and stated the selected answers.
Alternatives: A wrong working directory or missing path; shell expansion or command construction; a transient command execution failure. The available transcript does not distinguish these.
Rationale: The available artifacts name the commands and their agent steps but retain no failure output. Provenance: both commands ran as local shell subtasks of run `782596e3-17c0-475e-a8a7-273604a880fe`, from the isolated trial worktree, through Codex-bound agents; they did not use GitHub credentials or a remote endpoint. The cause remains unconfirmed.
What breaks if wrong: A required trial input may have been missed if the failed read was consequential; if the agents recovered from a transient read issue, there may be no user-facing effect. No external or product cause is asserted.


## DECIDE-11: Acceptance round 2 — local helper command rejected by host cat

- **Step and round:** Maintenance page-off retest, round 2.
- **Question:** Did the maintenance workflow stop because its local agent could not read the fixture, or because its target lacked a requested outcome?
- **Requirement:** Before classifying a failed run, inspect retained failure evidence, request, and provenance; do not blame the environment without evidence.
- **Reading tested:** Transcript `acceptance-evidence/round-2/maintenance-cat-failed-event.json` records the helper failure excerpt `cat: illegal option -- A` / `usage: cat [-belnstuv] [file ...]`. The same run's retained `triage.json` says the target only named `src/greet.ts` and provided no requested outcome.
- **Alternatives:** The failed read might have hidden a useful defect; the target may be too vague independently of the read; or this could be a shell portability issue.
- **Rationale:** Provenance identifies a local Codex agent shell subtask in the scratch worktree. The host's BSD `cat` rejected `-A`; the separately retained triage reason states the actual stop condition. The failure is attributed to the local helper command/platform and is not a product finding.
- **What breaks if wrong:** A useful maintenance request could have been missed if the failed read contained it; the retained target itself contained no task beyond the path.


## DECIDE-12: Acceptance round 2 — trial handoff mismatch attribution

- **Step and round:** Inspecting the round-1 live page during the round-2 retest.
- **Question:** Does the trial page's `factory:handoff-decision-mismatch` indicate a defect caused by `fix-review-page-items`, or does it describe a pre-existing sample-run handoff problem outside this change?
- **Requirement:** Exclude defects brought in by the base branch unless the change caused them; preserve ambiguity when attribution cannot be established.
- **Reading tested:** `acceptance-commands/round-2/review-page-data-items.txt` and `acceptance-commands/round-2/feedback-submitted.txt` show the item. The trial's acceptance handoff says “Three review decisions remain unresolved” and then lists four numbered assumptions in `acceptance-evidence/round-2/trial-acceptance-handoff.md`. The pack diff changes acceptance round wording and push bookkeeping; it does not modify the handoff's prose instruction. The page left the item in Factory.
- **Alternatives:** Treat it as a pre-existing sample-workflow/model-output defect; treat it as a regression in this change's acceptance path; treat the new page review's Factory classification as the expected handling of an issue whose cause is outside the target PR's code diff.
- **Rationale:** The handoff mismatch is observable, but the retained run does not establish causal attribution to this change. No ACCEPT finding is assigned pending human scope review.
- **What breaks if wrong:** If caused by this change, accepting the branch leaves human-facing acceptance summaries that misstate the number of unresolved assumptions; if pre-existing, assigning it to this change falsely expands its scope.


## DECIDE-13: Acceptance round 2 — live-trial count exceeded the authorized envelope

- **Step and round:** Running the selected live maintenance retest, round 2.
- **Question:** Did the maintenance retries remain within the approved live-trial budget?
- **Requirement:** The approved test plan authorizes two live trials total, one change trial and one maintenance trial, with provider cost and public draft PR effects.
- **Reading tested:** The change trial was run once (`782596e3-17c0-475e-a8a7-273604a880fe`). Four maintenance runs were started: `0b223179-e9d9-443d-b7ba-e32193defb21`, `071b180d-ff7f-4b7a-bc8c-087b6ecd8dae`, `7f0840d2-876e-4acb-8cf3-44626c077db0`, and `d12e5624-0d6e-4a93-a976-405795d37c81`. The first three stopped at triage; the last reached finalize and opened PR #22, which was closed and whose branch deleted. The saved run status outputs are in `acceptance-commands/round-2/`.
- **Alternatives:** Treat each corrective retry as part of one logical maintenance journey; treat the literal count of launched workflows as the budget; leave the consequence for human review.
- **Rationale:** The test plan says “two live trials, one at a time” and enumerates one change trial plus one maintenance trial. I exceeded that total by launching three additional maintenance workflows while trying to select a task. Their triage failures did not create remote PRs, but they did incur live workflow/provider use.
- **What breaks if wrong:** The run exceeded the authorized external cost and could invalidate acceptance evidence gathered after the extra launches. This is a testing-envelope impediment; the human acceptance session must decide how to proceed.

## DECIDE-14: PR review — stop publication on a failed ranking placement

Step: Address PR thread PRRT_kwDOVpnmKM6_5IbY.
Question: Should a failed deterministic placement continue to page preparation?
Requirement: Final placement covers the current round’s required failures and open disputes before page review.
Decision: Treat an exception or unsuccessful result from place-ranking as a failed node. The existing workflow dependencies then stop page preparation and publication.
Alternatives: Clear the previous ranking and assemble a fallback without the current placed result.
Rationale: The check and repair have already failed when placement runs. A page from another round cannot demonstrate coverage for the current one. The placement failure regression passed in `evidence/fix-pr-targeted.log`.
What breaks if it is wrong: A recoverable placement problem can delay publication until the placement reruns successfully.

## DECIDE-15: PR review — limit linkless ranking to the existing finding exception

Step: Address PR thread PRRT_kwDOVpnmKM6_5Ibi.
Question: Which linkless candidates may placement keep when they carry a basis?
Requirement: Review items use valid committed links. A carried finding may reopen when its last linked file disappears, as recorded in DECIDE-1.
Decision: Apply the same finding-source-and-basis test in checking and placement. Keep the separate failed-step handling.
Alternatives: Accept any item with a basis and no links, or discard the existing exception for findings.
Rationale: A basis alone does not explain the absence of a required source link. Broadening the exception would let broken links disappear from ordinary concerns. The linkless non-finding regression and the carried finding test passed in `evidence/fix-pr-targeted.log`.
What breaks if it is wrong: An ordinary item could be dropped during placement if it depended on a basis as its only evidence.

## DECIDE-16: PR review — preserve the nonfatal archive path when restoration fails

Step: Address PR thread PRRT_kwDOVpnmKM6_5IbS.
Question: What should the archive do when the filesystem refuses to restore one document?
Requirement: Restore document contents after a failed rewrite and let the archive record the problem and continue.
Decision: Attempt every restoration and return both the original write error and any path-specific restoration errors to the archive step.
Alternatives: Stop at the first failed restoration or escalate the rollback error out of the archive step.
Rationale: A failure on one file should not prevent recovery on another file or hide the diagnostic from the archive state. The injected write and rollback failures passed in `evidence/fix-pr-final-targeted.log`.
What breaks if it is wrong: A document that the filesystem will not restore can still have changed bytes. The reported path identifies that file for review.

## DECIDE-17: PR review — stop a blocked draft push repair before the push

Step: Address PR thread PRRT_kwDOVpnmKM6_5Ibl.
Question: Should a pushable branch proceed when its repair reports a decision needed from a person?
Requirement: A blocked draft step fails with the repair reason. The script owns draft pushes.
Decision: Use the shared check wrapper to honor the blocked result before invoking Git, preserving the existing person-required push failure behavior.
Alternatives: Push first and then fail, or proceed when the push succeeds.
Rationale: The blocker is a decision about the draft and is independent of whether Git can push it. The script regression verifies the reported reason and absence of any Git calls. See `evidence/fix-pr-targeted.log`.
What breaks if it is wrong: A partial repair that used to reach the remote remains local until the blocker is resolved.

## DECIDE-18: PR review — retain original targets on a tier-only finding move

Step: Address PR thread PRRT_kwDOVpnmKM7AJpEf.
Question: Which links should a move without replacement text persist when some targets no longer resolve?
Requirement: A finding carries forward at its tier and reopens if linked content changes or is deleted.
Decision: For a tier-only move, preserve the targets from its stored finding records and hash those targets at the current head. Save the moved tier and keep unavailable links out of the displayed ranking. A content edit still supplies replacement targets.
Alternatives: Save the displayed links as the durable record, or skip saving the move and retain the previous tier.
Rationale: The displayed links describe what a reviewer can open now. The durable targets let a later round detect a restored file. See the tier-only move regression in `evidence/feedback-fix-pr-targeted.log`.
What breaks if it is wrong: A stale target can reopen a tier-only finding on a later restore when someone intended to retire the target. An explicit content edit replaces targets in that case.

## DECIDE-19: PR review — decode Markdown destinations before rebasing

Step: Address PR thread PRRT_kwDOVpnmKM7AOsCY.
Question: How should the archive resolve and write a relative link with Markdown escapes, character references or URL query text?
Requirement: Every relative Markdown link leaving the old folder reaches the same path and anchor after archiving.
Decision: Decode destination escapes and entities for pathname resolution using Bun's existing Markdown entity handling. When rewriting, preserve the raw query or fragment suffix and escape pathname characters as needed. Keep the original source spelling when no rebase is needed.
Alternatives: Treat the raw destination as a filesystem path, or reserialize the entire destination including its suffix.
Rationale: Markdown decoding can reveal path separators and dot segments. Query and fragment text do not belong in the filesystem path. The cases for entities, escaped punctuation, root paths and query text passed in `evidence/feedback-fix-pr-archive-final.log`.
What breaks if it is wrong: An escaped delimiter could send a rewritten link to a different file or alter a query or anchor.

## DECIDE-20: PR review — use parsed blocks and labels to select archive edits

Step: Address PR threads PRRT_kwDOVpnmKM7AJpEV, PRRT_kwDOVpnmKM7AOsCb, PRRT_kwDOVpnmKM7AOsCd, PRRT_kwDOVpnmKM7AOsCf, PRRT_kwDOVpnmKM7AOsCh and PRRT_kwDOVpnmKM7AOsCk.
Question: How should the archive recognize the reported Markdown forms without changing surrounding source text?
Requirement: Rebase relative Markdown links, including reference definitions, and preserve code.
Decision: Keep the archive's source-offset rewrite and extend its block and inline recognition. Recognize list continuations and heading and fence boundaries before scanning. Use list content offsets for reference definitions. Recognize complete inline destinations from the innermost bracket outward, retaining links inside images and rejecting an outer link that encloses a valid inner link.
Alternatives: Rewrite any bracketed destination-like text, or render and regenerate complete Markdown documents.
Rationale: Destination-only edits keep surrounding code, labels and formatting intact. The cases for ordered lists, reference definitions, fences, incomplete links, nested links and setext headings passed in `evidence/feedback-fix-pr-archive-final.log`.
What breaks if it is wrong: A misclassified boundary can suppress a needed rebase or change a destination in example code.

## DECIDE-21: Finalize review — recognize the enclosing list on a dedent

Step: Address REVIEW-8.
Question: Which list may an ordered marker continue after the line leaves a nested item?
Requirement: The archive rebases relative links while preserving Markdown block boundaries.
Decision: Remember the indentation and marker kind of each active list level. A dedent can resume the matching enclosing list without allowing a different numeric marker to interrupt paragraph text.
Alternatives: Permit every ordered marker after any dedent, or continue using only the most recent list marker.
Rationale: The nested item and the next enclosing item are different paragraphs, while an unrelated marker can still be text. The unit regressions passed in `evidence/review-fix-finalize-nested-links-units.log`.
What breaks if it is wrong: A misclassified list boundary can hide a reference definition or let unmatched backticks pair across items.

## DECIDE-22: Finalize review — scan quoted links without their container prefixes

Step: Address REVIEW-9.
Question: How should the archive validate a link that wraps onto another blockquote line?
Requirement: Relative Markdown links keep their targets after archiving, and edits preserve the surrounding Markdown.
Decision: Scan the content of each line after removing its container prefix and translate destination offsets back to the original text before rewriting.
Alternatives: Treat quote markers as whitespace in the closing-delimiter pattern.
Rationale: The same offset mapping works when the destination, title or closing parenthesis wraps. The unit regressions passed in `evidence/review-fix-finalize-nested-links-units.log`.
What breaks if it is wrong: A bad offset can rewrite part of a quote marker or leave a relative target unrebased.

## DECIDE-23: Finalize review — keep visible links and carry only unavailable older targets

Step: Address REVIEW-10 and refine DECIDE-18.
Question: Which links should the durable finding use after a tier-only move when the current ranking retargeted its evidence?
Requirement: Changes to a finding's linked evidence can reopen it in a later round.
Decision: Keep the links from the current ranking and carry forward each prior unresolved target once for change detection. A content edit still replaces the targets.
Alternatives: Restore every prior target or save only the current links.
Rationale: A still-resolvable target that the ranking omitted should stay omitted. A missing target is hidden by rendering and may matter when restored. The finding-link and basis unit regression passed in `evidence/review-fix-finalize-nested-links-units.log`.
What breaks if it is wrong: Carrying the wrong target can reopen a finding on unrelated edits, while losing a current or unavailable target can hide a relevant change.
