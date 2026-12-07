## DECIDE-1: Verification scope for shell and skill behavior

- Step: implementation and checklist evidence.
- Question: How should failure scenarios be verified when the approved plan rules out a shell unit suite and live agent testing?
- Requirement: Use the checklist's named verification, observe the approved automated test scope, and avoid testing static content or running acceptance.
- Decision: Use the specified code and file inspections as evidence for shell and skill rows. Run targeted automated server cases for the dynamic TypeScript branches and run INTEG-1 in the broader server check. An inspection is not an automated test or an acceptance result.
- Alternatives: Add a shell suite, test skill instructions as text, or drive live setup and serve. Each would violate a constraint on this step.
- Rationale: The approved test plan reserves shell runtime and live skill behavior for independent acceptance. The checklist expressly calls for inspection at those boundaries.
- What breaks if wrong: The verification gate could expect automated results from shell or live skill cases before the authorized acceptance pass.
- Evidence: `evidence/approved-boundaries.log`.

## DECIDE-2: Source Archon and supported provider installs

- Step: setup detection and install plan.
- Question: Which applicable providers and forge need receipts when Archon is installed from source?
- Requirement: Accept compatible source builds, use the fork's forge, and add or refresh providers for the onboarding CLIs.
- Decision: Treat Claude and Codex as installable maintained providers for onboarding. Treat agy as a reviewer because the fork has no agy provider. Source builds use maintained providers and forge from their checkout, and setup checks the source forge version without attempting a binary plugin install. For a fork binary use the running release tag for provider and forge compatibility.
- Alternatives: Run provider add on source, or infer another provider from whichever CLIs happen to be on PATH. The source command rejects binary provider installation, and the specified onboarding CLIs are Claude, Codex and agy.
- Rationale: The supported Archon release exposes the provider IDs, source behavior, forge metadata, and replacement contracts.
- What breaks if wrong: A supported source checkout can be incorrectly blocked, or an installed binary provider can fail to match the running release.
- Evidence: `evidence/archon-contracts.log`.

## DECIDE-3: Setup probes and manual tool installs

- Step: setup detection and install plan.
- Question: How does setup determine compatibility and defer work when jq, Node, package metadata, or write permissions are absent?
- Requirement: Check before approval, install only compatible versions, provide commands for manual work, and preserve existing reviewer config.
- Decision: Use bounded read-only package metadata where available, and hand off installs when there is no usable candidate or needed privileges. Use a POSIX scalar JSON fallback for CLI version fields. Let the skill inspect the actual crosscheck YAML list after the script reports config-file presence and available CLIs. Probe origin via a non-interactive dry-run push with push hooks disabled. Recognize Archon-home GitHub credential presence via the forge's read-only host check, discarding its output.
- Alternatives: Invoke package installation or cache updates as a probe, read auth files, or treat arbitrary user YAML as line-oriented data in the POSIX script.
- Rationale: These checks work before approval without adding a parser dependency or exposing user credentials.
- What breaks if wrong: Setup can propose an old or privileged install, leave a required push login undetected, or overwrite existing YAML.
- Evidence: `evidence/setup-choices.log`, `evidence/archon-contracts.log`.

## DECIDE-4: Detached serve and process identity

- Step: server management.
- Question: How should serve handle source predownload and stop the process named in the record?
- Requirement: Detach and reuse one healthy server for the home, predownload release assets, and stop only the confirmed server process.
- Decision: Predownload for release installs. For source, let the fork's normal serve command check its local web build. Use a new POSIX session via setsid or Perl and serialize starts in one home. Check store identity in both discovery and health. For stop, accept the confirmed serve listener process, including the fork's recorded server child after verifying its serve parent and the unchanged home record.
- Alternatives: Always run download-only on source, signal the launcher irrespective of the record, or use a background job in the original session.
- Rationale: The minimum fork release refuses downloads for source checkouts and publishes the child PID. A separate session with redirected streams keeps serve independent of the launching agent.
- What breaks if wrong: Source serve can fail before it starts, the server can disappear when the agent ends, or stop can signal the wrong process.
- Evidence: `evidence/archon-contracts.log`, `evidence/CHECK-24.log`, `evidence/CHECK-26.log`.

## DECIDE-5: Review settings and continuation timing

- Step: launch and review watch integration.
- Question: How does the skill know when to start serve and preserve a fresh wait across a watch restart?
- Requirement: Use serve for review waits and give answered runs another ten minutes after serve succeeds, while warning once if needed.
- Decision: Resolve the effective settings for the actual run worktree and selected pack, starting serve only for finish with the review page enabled. Resume the watch with an explicit Unix timestamp captured after serve succeeds, retaining that timestamp across command restarts. Quiet continuation is used after the single warning.
- Alternatives: Infer settings from the current checkout alone, restart the timer every time the watch command is reissued, or delay the warning from the original answer indefinitely.
- Rationale: The worktree can start on another ref and shell command lifetimes can be shorter than the watch window. The timestamp makes the second deadline stable.
- What breaks if wrong: A headless run can start a server unnecessarily, a review run can launch without one, or an answered run can warn too early or repeatedly.
- Evidence: `evidence/approved-boundaries.log`, `evidence/review-continuation-choices.log`.

## DECIDE-6: Fork installer's interactive provider selection

- Step: setup application.
- Question: How can the fork installer run in a terminal without requesting another onboarding choice?
- Requirement: The whole plan takes one approval and installs providers in their own stage.
- Decision: Pass an explicit empty `--providers` selection to the fork installer, including in manual handoff commands, then install the applicable providers in the next stage.
- Alternatives: Let the installer infer whether a terminal is interactive or assign providers through both installers.
- Rationale: The fork installer can prompt when no explicit selection is supplied. The empty selection opts out of that internal picker without skipping the approved provider stage.
- What breaks if wrong: Setup could require a second interactive decision or install providers twice.
- Evidence: `evidence/archon-installer-contract.log`.

## DECIDE-7: Audit: push access in a repository with no origin

- Step: implementation audit.
- Question: Should a repository with no `origin` leave setup incomplete, as `check.sh` does?
- Requirement: `codagent-setup`, "Sign-ins are handed to the user": check push access to `origin` when run inside a repository, and check no other repository state.
- Decision: Accept the current behavior. Inside a repository, a missing `origin` means push access to it is not in place.
- Alternatives: Skip the push check when there is no `origin`, so setup can report ready.
- Rationale: The only condition the requirement states is being inside a repository, and a pack run pushes to `origin`.
- What breaks if wrong: Setup run in a local-only repository says incomplete although the machine is ready.

## DECIDE-8: Audit: listing an installed Codex companion in the plan

- Step: implementation audit.
- Question: When one Codex companion is missing, may the plan also list the installed one?
- Requirement: "Setup installs the other plugins on Codex" says both are in the plan; "Each item shows its state" says a compatible item is not.
- Decision: Accept the current skill text: list both, mark the installed one satisfied, and reinstall nothing.
- Alternatives: List only the missing plugin, or reinstall both.
- Rationale: It meets the specific Codex scenario without adding an action for a compatible item.
- What breaks if wrong: The plan shows one entry that needs no work.

## DECIDE-9: Audit: which providers an Archon upgrade adds again

- Step: implementation audit.
- Question: Does "every provider" cover only providers for `claude` and `codex` on `PATH`?
- Requirement: "An Archon upgrade carries its dependents": add every provider again, because an installed provider must match the CLI version.
- Decision: No. It also covers every maintained provider already installed (including `pi`), whatever CLI is on `PATH`. Reported as a finding.
- Alternatives: Only the onboarding CLIs' providers, as implemented.
- Rationale: The stated reason applies to every installed provider, and the design says the same.
- What breaks if wrong: Setup re-adds a provider the person no longer uses.

## DECIDE-10: Audit: another home's server when this home has no record

- Step: implementation audit.
- Question: Must `serve` say what holds the port when this home has no `server.json` pointing at it?
- Requirement: `archon-serve`, "Another home's server": a server answering on the port for another home is not reused, and the skill says what it found.
- Decision: Yes. When a start cannot get the port it would use, the report says what answers there. Discovery for reuse stays based on this home's record. Reported as a finding.
- Alternatives: Treat the scenario as covering only a stale record of this home.
- Rationale: Another home writes its record in its own folder, so the record-only path misses the ordinary case the scenario describes.
- What breaks if wrong: One extra health read on a failed start.

## DECIDE-11: Audit resolution for installed Archon plugins

- Step: audit findings 1 and 4.
- Question: Which command should act on installed receipts, and what provider inventory survives a binary upgrade?
- Requirement: Use the versioned pack and fork forge, and re-add every installed maintained provider after an Archon install or upgrade.
- Decision: Use a pinned update when the target ID already has a receipt, including one the CLI reports as broken, and a pinned add when the ID is absent. An upstream-only forge uses the fork add path so Archon replaces the upstream receipt. Discover previously installed maintained providers from both fork and upstream receipt IDs for Claude, Codex and Pi, independent of PATH. Refresh the inventory after a new binary install to catch receipts left by an earlier installation.
- Alternatives: Use add for both modes, or infer provider selection from PATH. Add refuses existing receipts and PATH omits providers that are already installed.
- Rationale: The minimum release distinguishes add, update and provider replacement and declares exactly the three maintained provider IDs. Reinstalling the existing Pi provider preserves its operator-managed sign-in.
- What breaks if wrong: A forge or pack upgrade stalls on each rerun, or an installed provider remains on the old release.
- Evidence: `evidence/audit-fork-plugin-actions.log`, `evidence/CHECK-18.log`, `evidence/CHECK-19.log`.

## DECIDE-12: Audit resolution for Git and npm prerequisites

- Step: audit findings 2 and 3.
- Question: How can setup check receive access without accepting branch state as a login signal, and how should split Node packages be planned?
- Requirement: Only check origin push access in a repository and plan all prerequisites in installation order.
- Decision: Use a fixed synthetic deletion refspec exclusively with dry-run and no verification hooks, so it reaches the receive endpoint without evaluating a local commit or modifying refs. Record npm explicitly and use the OS package manager for a separate npm package where needed. Inspect apt candidate metadata for a bundled npm and verify Node and npm before global installs.
- Alternatives: Force a dry-run push of HEAD, which still requires a local commit, or assume every Node package includes npm.
- Rationale: The dry-run probe succeeds with unborn, behind and diverged branches. npm installation differs between distro packages and bundled distributions.
- What breaks if wrong: Users get false login handoffs, or setup fails repeatedly at its first npm-dependent install.
- Evidence: `evidence/audit-git-probe.log`, `evidence/CHECK-12.log`.

## DECIDE-13: Audit resolution for an occupied port without a home record

- Step: audit finding 5.
- Question: How should status identify an existing listener when this home has no discovery record?
- Requirement: Describe foreign listeners and never reuse or stop a server for another home.
- Decision: Keep a matching discovery record as the proof needed to reuse or stop a server. Otherwise probe the requested or default port and use the peer address and health store ID to describe what occupies it. Refuse to start on an occupied port. Launch from the Archon home to use the normal home server default regardless of the caller's worktree.
- Alternatives: Attempt to start first and report a timeout, or treat a matching health response without a valid record as an owned process.
- Rationale: The fork uses a worktree-specific port when started in a worktree. Probing the stable home server port catches pre-existing listener conflicts, while keeping process identity separate from reachability.
- What breaks if wrong: A listener conflict is mistaken for a slow start, or an unverified process is reused or stopped.
- Evidence: `evidence/audit-fork-port.log`, `evidence/audit-curl-probe.log`, `evidence/CHECK-23.log`.

## DECIDE-14: Acceptance round 1 coverage impediment

- Step. Acceptance triage for round 1 at commit `2dec935a6e18d48be9f3fac190ef30ccb75d54ff`.
- Question. Does the `NOT_READY` result require a product fix or a separate acceptance follow-up?
- Requirement. Required acceptance journeys must be exercised. Product defects and actionable CI or environment findings must be addressed before the next round.
- Decision. Carry forward the tester's coverage impediment to independent acceptance with no product change. The report records no reproducible product defect and supplies no specific environment repair for this implementation step. No CI finding was supplied.
- Alternatives. Make a speculative product change or repeat acceptance in the implementation session.
- Rationale. Neither alternative resolves an identified cause in the acceptance report, and the tester's exploration and handoff are reserved for the human acceptance session.
- What breaks if wrong. If a remaining journey exposes a product defect, acceptance will remain incomplete until it is reproduced and fixed.
- Evidence. `acceptance-findings.md`, `acceptance-round-status.txt`, and `acceptance-retest-reason.txt`.

## DECIDE-15: Acceptance round 2 verdict discrepancy

- Step. Acceptance and CI triage for round 2 at `2dec935a6e18d48be9f3fac190ef30ccb75d54ff`.
- Question. Should a clear findings report supersede the tester's explicit `NOT_READY` verdict?
- Requirement. The independent tester owns and records the verdict for the tested revision. The implementation step resolves actionable findings and leaves the verdict to the tester.
- Decision. Escalate the discrepancy for the independent tester to reconcile. Leave the recorded verdict, code, and PR state as they are. The round 2 findings clear the prior coverage impediment and identify no defect or environment repair.
- Alternatives. Infer readiness from the prose report or make a speculative product change to trigger another run.
- Rationale. The two tester artifacts disagree. CI has no actionable failure, the Archon pack job is skipped because the pack did not change, and PR #91 is mergeable at the tested head. The draft-only bot notice is informational.
- What breaks if wrong. Treating the prose alone as approval could advance a revision whose tester verdict is still negative. Treating the flag alone as a new product defect would trigger an unnecessary fix cycle.
- Evidence. `acceptance-findings.md`, `acceptance-round-status.txt`, `ci/round-2.md`, and `evidence/acceptance-round-2-pr-state.log`.

## PR review: Verify server availability separately from stop authority

- Step. Fix PR review findings.
- Question. What evidence permits reuse or stop when the listener is healthy but the discovery record is unavailable?
- Requirement. Reuse a healthy server for the selected home. Stop only a verified process after user confirmation.
- Decision. Reuse a responding listener when an HTTP health check succeeds and its store ID matches the selected home. Keep discovery record, health, and process verification mandatory before sending a stop signal. An unverified recorded server or known listener without a record yields a stop failure.
- Alternatives. Require a valid record for all actions, or allow a matching health response alone to authorize a stop.
- Rationale. Health establishes availability and home identity, while stop also needs a reliable PID. An API timeout does not establish that the process exited.
- What breaks if wrong. A usable server may be refused, or the stop flow may claim completion while the server remains running.
- Evidence. `evidence/fix-pr-shell-probes.log` in the run artifacts.

## PR review: Carry an unfinished Archon CLI skill refresh across setup sessions

- Step. Fix PR review findings.
- Question. How can a later setup run distinguish old skill files after an interrupted binary update?
- Requirement. Install the user-scope Archon CLI skill as planned and pick up incomplete setup work on a rerun.
- Decision. Record a user-scope pending refresh after approval and before the Archon installer, including in manual handoffs. Clear it only after a successful skill install. Existing user-managed skill installations without an interrupted setup update keep their previous readiness behavior.
- Alternatives. Rely on the current session's installer result, or require a permanent per-version receipt for every existing Archon CLI skill.
- Rationale. The pending marker survives the failure window without forcing a rewrite of all manually managed skills.
- What breaks if wrong. A rerun can report ready with the old skill, or request a needless refresh when no upgrade was attempted.
- Evidence. `evidence/fix-pr-shell-probes.log` in the run artifacts.

## PR review: Use registered Codex plugins for readiness

- Step. Fix PR review findings.
- Question. What should setup conclude from cached files when registration cannot be read?
- Requirement. Include missing companion plugins in the Codex plan and report unfinished work.
- Decision. Use installed plugin IDs returned by Codex. Report a failed inventory as incompatible on Codex. Do not infer that a plugin is available from cache files.
- Alternatives. Accept a cache directory when a plugin is absent from the list, or take a failed command to mean all plugins are missing.
- Rationale. Cache files do not establish which companions the next session can load, and an inventory failure needs a different handoff from a missing installation.
- What breaks if wrong. Setup could skip a missing companion or tell the user to reinstall a registered plugin without first resolving the inventory failure.
- Evidence. `evidence/fix-pr-shell-probes.log` in the run artifacts.

## PR review: Present compatible installation and session instructions

- Step. Fix PR review findings.
- Question. How should the supported install commands be presented when an older client lacks a shorthand or an existing session lacks a newly installed skill?
- Requirement. Preserve the approved marketplace commands and direct refused callers to Codagent setup.
- Decision. Keep the approved Claude Code command with its documented in-session minimum. Include the separate market-add and install commands in the refusal hint for earlier plugin-capable versions. Direct Codex users to start a new session after installing Codagent and again after setup adds companions.
- Alternatives. Replace the approved shorthand throughout the docs, or leave the guidance without version and session prerequisites.
- Rationale. The instructions preserve the approved install routes and make the commands usable on the intended client.
- What breaks if wrong. A user may attempt an unavailable command or invoke the setup skill before the client can load it.
- Evidence. [Claude Code install documentation](https://code.claude.com/docs/en/plugins/install#add-and-install-in-a-session), `evidence/fix-pr-units.log`, and `evidence/fix-pr-bundle.log` in the run artifacts.

## DECIDE-16: Report curl as a manual review-page prerequisite

Settled in review round 1

- The reviewer chose a manual curl prerequisite check. The approved automatic setup inventory remains the same.
- Setup reports missing curl with a manual command and reports incomplete until curl is on PATH. This keeps setup readiness consistent with the existing serve dependency.
- The targeted detector cases are recorded in `evidence/review-round-2-curl-check.log`. The launching session owns the deferred Ubuntu trial and Paul owns the clean macOS checks.

## DECIDE-17: Require Codex registration confirmation after an inventory timeout

- Setup keeps the timeout fallback from the Ubuntu trial so it can plan installations in the first Codex session. Only a watchdog timeout opens that fallback. The detector requires a version directory, labels cached copies as unverified, and keeps setup incomplete until a fresh session confirms registration. A hard inventory or parser error supplies no cache-based install plan.
- The watchdog sends TERM and escalates to KILL after a two-second grace period. Its timeout marker distinguishes a watchdog timeout from a command returning the same exit code.
- Alternatives were to trust the cache as final evidence or disable it entirely. Cache alone can hide missing registrations. Removing the fallback would again leave the first Codex session unable to plan missing companions.
- The targeted shell probes covered jq and Node parsing, malformed and unexpected output, temp failures, exit statuses 124 and 143, normal timeout, TERM resistance, and empty cache directories. Evidence is in `evidence/feedback-round-3-codex-unit.log`.

## DECIDE-18: Bind an explicit stop port to the recorded server

- A stop request with `--port` applies only to a verified server on that port. If the recorded server listens on a different port, the stop reports both ports and sends no signal. Without `--port`, stop still uses the verified home record.
- The script also rechecks the recorded port together with the PID and store ID before signaling. This keeps the stop tied to the server that passed verification without changing how status or start selects a server.
- If the port comparison is wrong, an explicitly targeted stop could terminate a different healthy server in the same home. The targeted shell probes covered explicit match and mismatch, discovery-only stop, a port changed before signaling, unhealthy discovery, and an unrecorded listener. Evidence is in `evidence/fix-pr-round-3-stop-port.log`.

## DECIDE-19: Keep globally installed Node tools on PATH

Settled in review round 3

- The reviewer asked setup to choose a reachable npm bin directory after the Ubuntu trial installed OpenSpec outside PATH.
- Setup keeps the configured prefix when its bin directory is reachable. If the default bin is off PATH, it plans a command-scoped `$HOME/.local` prefix when its bin is reachable and the install destinations are writable. When the user needs to change PATH or permissions, setup gives a manual handoff and leaves the tool pending.
- The fallback does not persist npm configuration. The targeted shell checks covered the official-tarball layout, reachable and protected destinations, a symlinked bin path, and a missing npm prerequisite. Evidence is in `evidence/feedback-round-4-npm-prefix.log`.
