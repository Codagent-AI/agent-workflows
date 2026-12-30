## DECIDE-1: Checklist verification for session instructions

- Step: implementation and evidence.
- Question: How should checks of the skill's judgment and live Mac behavior be verified here?
- Requirement: Keep the planned checks intact, automate script behavior using the approved stand-ins, and leave user-style acceptance to the independent tester. The repository and approved plan forbid tests of static skill content.
- Decision: Run the three named subprocess integrations for executable behavior, including their failure branches. Use the planned source inspections for skill instructions and configuration guarantees. Inspect launchd's documented calendar semantics and use a parsed property list in the automated test.
- Alternatives: Add automated tests of the skill's text, or exercise the live integrations during implementation.
- Rationale: Source inspection can verify the shipped instructions and test boundaries without duplicating acceptance or causing live effects. See `maintenance-targeted.log`, `check-02-inspection.md`, and the remaining row-specific inspection files under evidence.
- Consequence if wrong: Treating an inspection as runtime evidence could conceal a session or platform integration problem. The checklist describes each inspection as such.

## DECIDE-2: Recipient selection in a split named tab

- Step: morning check.
- Question: Which Claude pane receives the prompt if the named tab contains multiple Claude panes with mixed availability?
- Requirement: Prefer the named tab when it has a free Claude, and only fall back to other tabs when the named tab is absent or has no Claude.
- Decision: Prefer a free Claude within the named tab. If it contains Claude panes and none is free, report that the prompt could not be delivered.
- Alternatives: Consider only the first Claude pane in the named tab, or fall back to a different tab when the named tab is occupied.
- Rationale: The named tab itself is the preferred destination and the specification distinguishes no Claude from unavailable Claude. See the mixed-pane test in `maintenance-targeted.log` and the Herdr fields in `herdr-contract.txt`.
- Consequence if wrong: The prompt could be sent to an unexpected pane within the maintenance tab, or a maintainer could receive an unnecessary retry notice despite a free pane.

## DECIDE-3: Unobservable cycle owner outside herdr

- Step: manual start and recovery.
- Question: How can a second session take over a known session that was started outside herdr?
- Requirement: A manual cycle counts normally, only one cycle can open, and a session can take over a live owner only with approval.
- Decision: A named session started without a herdr pane can resume its own cycle. A different session must use explicit takeover because herdr cannot verify whether the owner is still open.
- Alternatives: Treat every owner without a pane as gone, or require all manual cycles to start inside herdr.
- Rationale: Neither herdr nor the state record can establish liveness outside a managed pane. The latter alternative prevents an approved entry point. See `herdr-contract.txt` and `check-06-inspection.md`.
- Consequence if wrong: Automatic takeover could cause two sessions to steer the same factory runs, while requiring confirmation can delay recovery of a departed external session.

## DECIDE-4: Factory launch settings

- Step: fork and repository launch instructions.
- Question: How should maintenance enforce availability of a review page when pack settings can be overridden per project?
- Requirement: The session judges each run at the review page and applies the approved merge gates.
- Decision: Set the pack's existing `stop_after=finish` and `review_page=true` for these launches. The sync also sets `review_strategy=none` as approved.
- Alternatives: Inherit project settings and handle a run that stops without a review page.
- Rationale: The maintenance flow depends on the page and its reviewed head. The existing pack explicitly supports run-level inputs. See `check-15-inspection.md` and `check-19-inspection.md`.
- Consequence if wrong: An inherited early stop or disabled page could leave a change without the data and answer channel required for a routine merge.

## DECIDE-5: Age eligibility in existing setup trials

- Step: repository update trial preflight.
- Question: How should the cycle handle a fresh OpenSpec or acpx release when the existing setup path installs the latest release?
- Requirement: The seven-day policy covers both tools, the update must pass the existing Claude Code and Codex workflow trials, and this change must leave shipped setup code alone.
- Decision: Check the resolver's versions before each trial and record the installed versions. Defer trial proof when the existing setup path would install an ineligible release, or when it actually did so during a registry change. Keep the branch waiting on valid trial proof.
- Alternatives: Count a pass on an ineligible release, change shipped setup, or substitute an installation path in the trial.
- Rationale: The checked-in setup detector requests @latest, as shown in `setup-tool-resolver.txt`. The preflight preserves the real setup path and prevents a pass from overriding the age gate. See `check-13-inspection.md`, `check-20-inspection.md` and `check-21-inspection.md`.
- Consequence if wrong: The cycle could certify an ineligible dependency or hold an otherwise routine update until the published tool release becomes eligible.

## DECIDE-6: Audit: recovery when the cycle owner was started outside herdr

- Step: implementation audit.
- Question: May `begin` keep refusing a session-only owner (no pane) when the morning check has already treated that owner as gone and sent the continue prompt elsewhere?
- Requirement: "An interrupted cycle is picked up the next morning" (scenario "Session is gone"); "Only one cycle is open at a time" (a hand run takes over from another open session only if the maintainer says so); design.md, "Who the owner is".
- Decision: No. This replaces the consequence accepted under "Unobservable cycle owner outside herdr" for the scheduled path only. A scheduled continue prompt for an owner with no pane that herdr does not list must let the receiving session take the cycle over (for example, the prompt tells it to run `begin --take-over`). A hand run still asks before taking over. A test should cover both.
- Alternatives: Treat every unlisted owner as gone in `begin` too, as design.md literally says; or keep the current refusal.
- Rationale: The current pair of rules delivers a prompt each morning that the recipient must refuse, so the cycle never finishes and no later cycle can start. The design counts an owner herdr does not list as gone.
- Consequence if wrong: A session still working outside herdr could be taken over by the morning prompt, and two sessions could steer the same runs.

## DECIDE-7: Audit: seven-day rule and the setup trials' latest-version installs

- Step: implementation audit.
- Question: Does "New versions wait 7 days" require deferring the setup trials while the unchanged setup would install an OpenSpec or acpx release younger than 7 days?
- Requirement: "New versions wait 7 days"; "Setup is tried before this repository's update merges"; "Routine results merge without the maintainer"; design.md, "Running a cycle" step 7.
- Decision: No. The age rule governs the versions a cycle takes (lockfiles, documented tested versions, tools on the Mac). Trials run as setup installs, the installed versions are recorded, and a version younger than 7 days is not written down as tested. This replaces "Age eligibility in existing setup trials".
- Alternatives: Keep the deferral; keep it but ask the maintainer instead of waiting.
- Rationale: The approved design expects trials to meet new outside releases and sends only a resulting failure to the maintainer. The deferral is a merge blocker nobody approved, asks no one, and can hold a cycle open for as long as new releases keep arriving.
- Consequence if wrong: A trial can pass on, and expose its container credentials to, a release younger than 7 days.

## DECIDE-8: Audit: tests for failure cases that only the skill's instructions carry out

- Step: implementation audit.
- Question: Do failure and cleanup cases performed by the session following `SKILL.md` need automated tests?
- Requirement: test-plan.md, "Coverage Strategy" ("No test checks the text of `SKILL.md`") and "Acceptance Testing Envelope".
- Decision: No. Automated failure tests are required for `maintenance.mjs` behavior; skill-only rows stand on source inspection, with behavior left to acceptance.
- Alternatives: Report every inspected failure case as untested.
- Rationale: The approved plan excludes such tests and assigns those situations to acceptance.
- Consequence if wrong: A skill-only failure path reaches the first real cycle unexercised if acceptance does not cover it.

## DECIDE-9: Scheduled recovery of an owner outside herdr

- Step: resolve findings for CHECK-6 and CHECK-8.
- Question: How can the morning handoff continue a cycle whose owner was started outside herdr while preserving the confirmation for manual takeover?
- Requirement: A gone owner must allow scheduled continuation, and a manual start must ask before taking over a live owner.
- Decision: The scheduled fallback prompt carries a cycle-specific resume command when the stored owner has a session ID but no pane. The command requires the matching working cycle and a herdr caller, and checks again for a live owner. Ordinary manual begin retains the explicit takeover requirement. This supersedes the earlier outside-herdr decision for scheduled recovery only.
- Alternatives: Always require explicit takeover for outside ownership, or give the morning recipient an unconditional takeover command.
- Rationale: The first option stranded open cycles. Unconditional takeover could displace an owner who has since returned. See `resolve-findings-targeted.log` and `resolve-check-06.md`.
- Consequence if wrong: A delayed maintenance prompt could disrupt an ongoing cycle, or a departed outside owner could prevent automatic recovery.

## DECIDE-10: Age policy at the boundary of setup trials

- Step: resolve findings for CHECK-13, CHECK-20 and CHECK-21.
- Question: Does a newly published tool version discovered by the real setup path block a trial or invalidate a passing trial?
- Requirement: The setup trials must exercise the pushed branch, the seven-day policy governs updates, and outside-release trial failures must be escalated.
- Decision: Run and judge the existing trials regardless of the age of the OpenSpec or acpx release setup installs. Record the actual versions in the trial evidence and keep releases younger than seven days out of tested-version documentation. This supersedes the earlier trial deferral decision.
- Alternatives: Defer or invalidate the trial, or pin the version by modifying the setup path.
- Rationale: The approved trial covers real setup, including outside releases. The approval gate governs trial outcomes and what the update documents. See `resolve-check-13.md`, `resolve-check-20.md` and `resolve-check-21.md`.
- Consequence if wrong: A release could strand routine work, or maintenance documentation could endorse an ineligible version.

## DECIDE-11: Launchd install source and working directory

- Step: resolve findings for CHECK-2.
- Question: Should `install` invoked from a different checkout fail or silently switch to the checkout holding the script?
- Requirement: Install from the main checkout and create a job that invokes the real script from there. A linked worktree must be refused.
- Decision: Refuse before touching launchd unless the working checkout is the main checkout containing the invoked script.
- Alternatives: Always derive the checkout from the script path and let callers install from any directory.
- Rationale: The design explicitly runs install from the main checkout. Comparing the actual script to the expected path prevents a job from targeting a missing or unrelated file. See `resolve-findings-targeted.log` and `resolve-check-02.md`.
- Consequence if wrong: The command could report success with a job that never invokes maintenance, or install a job for a checkout the caller did not intend.

## DECIDE-12: LaunchAgent interpreter path after a Node upgrade

- Step: before-PR review, REVIEW-1.
- Question: Which interpreter path should the LaunchAgent store when Node is available through a package manager symlink?
- Requirement: The calendar job must continue running from the main checkout with absolute paths.
- Decision: Store the first executable Node entry in the job's PATH without resolving it. Fall back to the invoking Node binary only when there is no executable PATH entry.
- Alternatives: Keep the resolved binary in every case, or resolve Node again through a shell at each launch.
- Rationale: The package manager can retarget a stable entry on upgrade, while the job remains independent of shell startup files. The fallback preserves installation from an explicitly invoked binary. See `before-pr-review-check-02.md` and the INTEG-3 calendar-job case in `before-pr-review-targeted.log`.
- Consequence if wrong: A PATH entry that points directly into a removed version directory can still require reinstalling the job.

## DECIDE-13: Review finding REVIEW-3, before the pull request: Morning job hands a cycle to a second session while the outside-herdr owner may still be running

- Question: Must this finding be fixed before the change is accepted? (.claude/skills/scheduled-maintenance/maintenance.mjs:168, medium quality)
- Requirement: the quality review instructions.
- Step: before the pull request review handoff.
- Decision: Declined to fix: Requiring confirmation would delay automatic recovery for departed outside-herdr owners, which the prior audit explicitly required. The current handoff is cycle-specific and rechecks for a returning owner. An outside session that is still running remains a risk because herdr cannot observe it. Changing that recovery policy needs a requirement decision. The reviewer accepted it.
- Alternatives: fix or leave the finding open.
- What breaks if wrong: A cycle started manually outside herdr has `owner.pane = null`, so herdr can never list that session, whether it is alive or not. At 09:00, if the cycle is `working`, `findOwner` returns nothing. The job sends another session a `begin --resume-orphan` command, and `adopt` skips the ownership guard without any takeover request. If the original terminal is still working, for example while following a factory run, two sessions now drive the same cycle. They can both launch runs, answer review pages or update the Mac install. The original only finds out when its next `maintenance.mjs` command is rejected.
- Rationale: suggested fix: Do not let an unverifiable owner be taken over automatically. Change the recovery text to have the new session ask the maintainer to confirm the outside session has ended before running the `--resume-orphan` command, and leave the cycle untouched until then. Say the same in SKILL.md's open-or-resume step.; fixer declined: Requiring confirmation would delay automatic recovery for departed outside-herdr owners, which the prior audit explicitly required. The current handoff is cycle-specific and rechecks for a returning owner. An outside session that is still running remains a risk because herdr cannot observe it. Changing that recovery policy needs a requirement decision.; reviewer accepted: Automatic recovery of a departed owner outside herdr is a deliberate requirement, according to the fixer's account of the prior audit. The code cannot tell whether such a session is still alive, and asking for confirmation would change that policy. The risk remains that two sessions drive one cycle if the original terminal is still open at 09:00. The fixer acknowledges this, and the maintainer should be told so they can decide whether to change the requirement.. Result: review/before-pr.md

## DECIDE-14: Acceptance round 1 — Recovery when a manual owner is unobservable

- Step and round: acceptance round 1, additional ownership exploration.
- Question: how should the morning check distinguish a departed outside-herdr session from a live one, and what should happen when that distinction is unavailable?
- Requirement: the scheduled-maintenance spec requires preserving a working owner, only one cycle runner, and recovery after interruption.
- Reading tested: manual use carries the same ownership protection as scheduled use. A caller's absence from herdr is insufficient evidence that a manual session outside herdr departed.
- Alternatives: establish an observable liveness signal, or record an explicit policy for an owner whose liveness cannot be established. A policy that pauses for the maintainer can delay recovery after a genuine interruption.
- Rationale: the behavior reproduced in ACCEPT-1 is clear. The desired recovery policy for an unknowable owner remains a maintainer decision. The earlier REVIEW-3 entry records the implementation tradeoff.
- What breaks if wrong: automatic handoff can create two drivers for factory or local Archon work. A gate without a recovery path can strand a departed owner's cycle.
- Evidence: `acceptance-commands/round-1/scheduler-cli.txt`.

## DECIDE-15: Acceptance round 1 — Installed tool age inside a setup trial

- Step and round: acceptance round 1, reading the age rule and setup trial instructions.
- Question: does exercising a fresh tool in an isolated trial establish that a differently aged version in tested-version documentation was exercised?
- Requirement: seven days for outside-tool adoption, with a security exception, and a passing trial before the update merges.
- Reading tested: the current skill records the tool version actually installed inside the trial and excludes too-recent releases from tested-version documentation.
- Alternatives: explicitly test the selected eligible version as a separate action or document the trial and selection as distinct facts.
- Rationale: `SKILL.md:54–60` deliberately follows both operations with different version selection; this pass ran no actual setup trials.
- What breaks if wrong: documentation can imply evidence about an eligible version the trial never ran.
- Evidence: approved design's setup-trial section and implementation `session-report.md`, assumption 2.

## DECIDE-16: Acceptance round 1 — Identity when both owner fields are absent

- Step and round: acceptance round 1, isolation and ownership review.
- Question: are commands without either a Claude session ID or a herdr pane intended to represent a single user or to provide cross-session ownership guarantees?
- Requirement: manual starts count the same as scheduled starts and ownership prevents concurrent control.
- Reading tested: the code deliberately permits the identity-free manual invocation. `maintenance.mjs:224–225,276–283` treats two absent identities as equal.
- Alternatives: reserve identity-free commands for a single manual caller, or require a stable identifier for ownership-sensitive commands.
- Rationale: the approved design defines pane- and session-based matching but does not say how two identity-free callers should be distinguished.
- What breaks if wrong: an unrelated invocation lacking both fields can act as the original owner. Requiring a stable identity would change the supported invocation behavior.
- Evidence: `session-report.md`, assumption 3, and `factory-workflows/archon/tests/scheduled-maintenance.test.ts:383–392`. Two identity-free callers were not exercised.

## DECIDE-17: ACCEPT-1 outside ownership and positive liveness evidence

- Step: acceptance repair, round 1.
- Question: How can the morning check distinguish a departed manual Claude session from a working one when herdr does not manage its pane?
- Requirement: A working owner stays in control and receives no morning prompt or notification. A departed owner can be replaced so the existing cycle continues.
- Decision: Fix the reproduced takeover. When the caller is outside herdr, record the process ID and start time of an identifiable Claude ancestor. Preserve ownership and send nothing while that process is live. Permit scheduled recovery when the recorded process is gone, including when its PID was reused, and recheck ownership at begin. When liveness is unverifiable, including cycles recorded before this fix or wrappers with no identifiable Claude ancestor, leave the cycle untouched. The maintainer can confirm the earlier session ended and use explicit takeover. Supersedes the previous assumption that absence from herdr was enough.
- Alternatives: Require confirmation for all external recovery, allow transfer after a time-based lease, or continue treating every unlisted outside session as gone.
- Rationale: The acceptance tester reproduced outside-owner displacement. A positive process identity retains automatic recovery for verifiable departures without introducing a lease that could expire during factory work. The existing INTEG-1 and INTEG-2 boundaries provide regression coverage with a process-table stand-in, including live, exited, reused, unreadable and missing identities and a returning herdr owner. A separate live end-to-end regression is unnecessary for the handoff decision and is outside the approved automated plan. See `acceptance-fix-targeted.log`, `acceptance-fix-owner-retest.log`, and `acceptance-fix-process-format.log`.
- Consequence if wrong: If a launcher cannot be identified or ps cannot verify it, automatic recovery waits for the maintainer instead of transferring a potentially live cycle. Supporting automatic recovery for such records would need a reliable published owner identity or a requirement decision about handling unknown owners.

## DECIDE-18: Legacy external owner fingerprints after UTC normalization

- Step: acceptance review, REVIEW-4 and REVIEW-5.
- Question: How should the scheduler handle persisted process start times recorded before the time zone was fixed?
- Requirement: A live owner keeps the cycle. A departed owner may hand off when the process status establishes departure.
- Decision: Mark new process fingerprints as UTC. When an older unmarked fingerprint differs from the current start time for an existing PID, treat the state as unverifiable. The owner refreshes its record through normal commands, and the maintainer receives an undelivered-prompt notification when no matching herdr session can be found.
- Alternatives: Assume older records are UTC, or discard their process information even when the PID has exited.
- Rationale: A legacy timestamp can mismatch solely because of its original time zone. Preserving the unknown state prevents an unverified takeover without preventing recovery after a verified process exit. See `acceptance-review-ps-time-zones.log` and the legacy fingerprint and cross-zone cases in `acceptance-review-targeted-final.log`.
- Consequence if wrong: A reused PID from a legacy record can require one manual confirmation before handoff. Automatically interpreting a mismatch instead could displace a live owner.

## DECIDE-19: Require evidence of maintenance ownership

- Step: PR fixes, thread PRRT_kwDOVpnmKM7JaMOg.
- Question: How should a manual Claude session prove ownership when it has no session or pane ID?
- Requirement: Manual cycles count like scheduled ones, and only the owner or an explicitly authorized successor may drive the open cycle.
- Decision: Accept an existing nonempty session or pane match, or a matching live Claude PID and start time for an outside caller. A session mismatch stays authoritative. A caller with no usable identity cannot create, claim, or act on a cycle. An identifiable replacement can use confirmed explicit takeover for a legacy unidentifiable record. This resolves the ambiguity in DECIDE-16.
- Alternatives: Treat missing fields as a shared owner, or require an environment-provided ID even when the Claude process can be identified.
- Rationale: The shared identity allowed unrelated commands to end the same cycle. The existing process fingerprint preserves supported manual Claude usage without a herdr pane or a session environment variable. See the manual-start case in `fix-pr-scheduled-maintenance-final.log`.
- Consequence if wrong: A wrapper that provides neither ID and hides the Claude ancestor must use a session with an observable identity before it can manage the cycle.

## DECIDE-20: Serialize maintenance cycle state changes

- Step: PR fixes, thread PRRT_kwDOVpnmKM7JaMOi.
- Question: How can independent commands validate ownership and change cycle state without racing?
- Requirement: The open cycle must have one controlling session, and a completed takeover must survive older commands.
- Decision: Use a kernel advisory lock on one persistent file in the records directory. The CLI uses the Mac's lockf and the Linux test environment's flock on an inherited descriptor. Check the current state inside the lock and keep it through mutation and archival. Prompt dispatch runs outside the lock. The OS releases the lock when its holder exits.
- Alternatives: Keep the pre-write reread or use a removable PID lock with stale cleanup.
- Rationale: A separate read and write still races. The built-in lock utilities need no installed package, retain the existing cycle records, and avoid stale lock recovery logic. See `fix-pr-contention-retest.log` and `fix-pr-lock-recovery.log`.
- Consequence if wrong: A host without its platform's advisory lock utility cannot run state commands. Lock contention times out rather than proceeding with stale ownership.

## DECIDE-21: Report notice failure after archive succeeds

- Step: PR fixes, thread PRRT_kwDOVpnmKM7JaMOl.
- Question: What should end report if it archives the cycle but macOS rejects the completion notification?
- Requirement: Send the end notification after successful closure.
- Decision: Archive first, attempt the notification, and report any notification error on stderr without changing the successful closure exit status.
- Alternatives: Return failure after closure, or notify before closure.
- Rationale: Archive failure must stop the command before it announces closure. After archive succeeds, the completion notification is a separate outcome. See the archived-cycle case in `fix-pr-scheduled-maintenance-final.log`.
- Consequence if wrong: A caller checking only the exit code can miss the notification warning. The archived cycle remains available and no false closure is announced.

## DECIDE-22: Treat command-mode drafts as undelivered

- Step: review feedback round 2.
- Question: How should the morning check handle drafts Claude can interpret before the maintenance instruction reaches the agent?
- Requirement: Leave the draft unacted on and report delivery accurately.
- Decision: Inspect the current Claude input region before submitting. Leave slash or shell input in place, and report an undelivered prompt if the composer is unavailable or unsafe. Keep ordinary draft delivery with the original instruction to repeat the draft without acting on it.
- Alternatives: Submit every draft with the maintenance text or clear the composer before sending.
- Rationale: The isolated Claude session interpreted the first baseline slash draft as an unknown command. The repaired check leaves slash and shell input untouched, and Claude repeated an ordinary pasted draft. See `review-2-check-04.md` and `review-2-targeted.log`.
- Consequence if wrong: A changed Claude composer layout can defer delivery until recognized. The screen read and herdr submission are separate calls, so input edited in that interval can still change what reaches Claude.

## DECIDE-23: Install the verified Archon merge revision

- Step: review feedback round 2.
- Question: What revision should the Mac install use if fork dev advances after the sync?
- Requirement: Fast-forward safely after a verified sync, with no active or paused run at server stop.
- Decision: Check and record the fetched merge SHA, stop only after a fresh workflow status check, and fast-forward to that SHA without fetching again. Ask the maintainer if the fork tip already differs during preflight or the final run-status check fails.
- Alternatives: Pull the current fork branch after backup, or install an intervening revision without rechecking it.
- Rationale: The age of the preflight says nothing about a later ref or a run that starts during preparation. Pinning the SHA prevents pulling unchecked commits. See `review-2-check-17.md` and `review-2-check-18.md`.
- Consequence if wrong: Ref movement can defer a safe update. An Archon run admitted after the final status query remains outside the scope of this preflight.

## DECIDE-24: Scope scheduled continuation to its named cycle

- Step: review feedback round 2.
- Question: How should a delayed continue prompt distinguish the intended cycle from a later one?
- Requirement: Resume the interrupted cycle and preserve existing ownership checks.
- Decision: Name the cycle in the prompt and reuse the existing cycle-specific begin command. It declines a stale, closed, or non-working cycle and still applies the ordinary ownership guard.
- Alternatives: Display the ID as context while still using unrestricted begin, or add another resume command.
- Rationale: The existing command validates the cycle ID inside the state lock. See `review-2-targeted.log` and `review-2-check-09.md`.
- Consequence if wrong: A prompt that arrives after the cycle stopped working discards the continuation rather than touching the wrong cycle.

## DECIDE-25: Require executed checks for tested-version claims

- Step: review feedback round 2.
- Question: Is installation or selection sufficient evidence to list a tool version as tested?
- Requirement: Preserve eligible version selection and setup-trial behavior while reporting actual compatibility results.
- Decision: Require the exact version and the passing check that exercised it before documenting it as tested. Exclude versions under seven days old from that documentation and send unsupported claims back as factory feedback.
- Alternatives: Publish the selected or installed version when the trial passes in general.
- Rationale: The setup resolver and branch request can name different versions. An installation alone need not exercise the behavior the documentation claims. See `review-2-check-19.md`, `review-2-check-20.md`, and `review-2-check-23.md`.
- Consequence if wrong: An otherwise eligible version can remain absent from the tested list until the factory has passing evidence.

## DECIDE-26: Verify the Archon backup home before stopping

Use the same effective home for status, backup, stop and restart. The serve helper's status must verify the selected store before maintenance stops it. This supports overrides without changing the shipped helper's interface. If the home cannot be confirmed, stop before changing the installation.

## DECIDE-27: Require successful trial acceptance before a merge answer

Read the trial run's acceptance status artifact. Missing or failed acceptance blocks the merge answer even when the run reached review. Capture versions at exit and record the created container ID so cleanup cannot target an unrelated container merely because it has the expected name.

## DECIDE-28: Record deferred public issues without filing them

Show the title and body before asking about publication. Save undecided text with the cycle and choose an answer that leaves it unfiled. This lets unrelated cycle work finish while preserving the publication gate.
