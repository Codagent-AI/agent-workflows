---
name: scheduled-maintenance
description: Start or resume the maintainer’s scheduled maintenance cycle for agent-workflows and the Codagent Archon fork. Use for the scheduled start or continue prompt, or when the maintainer asks to run, take over, or close the cycle.
---

# Scheduled maintenance

Run this internal skill from the main agent-workflows checkout. Use the absolute path in the scheduled prompt when the session is in another directory. The skill's sibling `maintenance.mjs` uses Node 22 or later. A morning prompt may have submitted a draft already in the input box. If so, repeat the preceding draft to the maintainer, leave it unacted on, and handle the scheduled request.

## Open or resume the cycle

- Run `maintenance.mjs begin`, or use the cycle-specific `begin --resume-orphan <cycle ID>` command when the morning prompt supplies it. Use the returned cycle ID, log path and list of merge kinds still needing supervision. If the action is `owned`, identify the owning tab when available and stop unless the maintainer explicitly requests takeover. Then run `begin --take-over`. For a manual start outside herdr, notifications have no tab.
- Read the cycle log before doing anything. Record each step's inputs, intended branch, run ID, results, decisions and outstanding questions as they occur. Record approval and the exact head before answering Merge. On resumption use `archon workflow get <run> --cwd <target> --json` for recorded runs. If a launch may have succeeded before the ID was recorded, find it by its cycle branch using `archon workflow runs --cwd <target> --json` and run metadata. Resolve an uncertain lookup before launching again. Keep an ongoing wait or restore it with the existing `wait-run.sh`. Resume interrupted runs using `archon workflow resume --run <run> --cwd <target> --json`. Carry on from the first unfinished step, checking an uncertain merge or local update against the PR and installed state before repeating it.
- When an answer is needed, post the question in the session tab. Run `maintenance.mjs wait --keep-working "<what>"` while independent work remains. When only answers remain, run plain `wait "<what>"` with the outstanding questions so the morning job can remind the maintainer. When work can resume, run `maintenance.mjs continue`. Record any answers before acting.
- If the maintainer requests early closure, inventory unfinished work and go to the report. The session writes definitions, requests and cycle records and performs checks and the local installation operations below. The factory owns all code changes and the upstream merge. When a run fails or triage refuses it, ask the maintainer what to do and record the outcome. Independent work can continue while awaiting an answer.

## Survey and stage requests

1. Fetch `origin` and `upstream` in `~/codagent/archon` and examine `git log origin/dev..upstream/dev`. Leave its branch and working files alone. In agent-workflows, compare installed or locked versions using `npm outdated`, `npm audit`, `bun outdated`, `bun audit` and the repository's Dependabot alerts. Check the published OpenSpec and acpx versions too. Distinguish a failed survey command from a result showing no updates.
2. Select versions published at least seven days ago using registry or release publication dates. Include a recent version only if it fixes an advisory affecting this repository. Apply this to direct and indirect packages, OpenSpec and acpx. Choose an eligible older release when appropriate. Classify known risks using the review rules below. Keep them out of routine requests and ask about them separately so routine work can proceed. In the records folder, track exact declined component/version pairs in `declined.md`. Suppress those versions on subsequent surveys, and reconsider newer versions on their merits.
3. Check Codex separately and record its current version. Use the installer that owns it to update to its latest version once `archon workflow status --all` confirms no factory run is active. If a run is active, defer and check again during the cycle. Report both versions after an update, or why it was deferred if there was no opportunity. Claude Code updates itself. A Claude Code or Codex release alone does not start any factory run or setup trial. If the survey finds no eligible maintenance updates or questions, report that nothing was new and close the cycle.

## Sync the fork first

Skip the sync when upstream has nothing new. Record the old `origin/dev` and the pinned `upstream/dev` SHA. Review the incoming change for known sync risks and ask before including an already identified risky sync in a routine run. If the sync fails or waits on the maintainer, keep going with independent repository work against the fork as it stands. Return to the sync after that work.

Create `merge/upstream-dev-<cycle ID>` from the recorded fork `origin/dev` in a temporary worktree. In it, commit the definition `openspec/changes/merge-upstream-dev-<cycle ID>/`, with `.openspec.yaml` declaring `schema: spec-driven` and `skip_specs: true`, plus a proposal, design and test plan. Put the pinned upstream SHA and the following constraints in the definition.

- Use `git merge` and preserve the merge commit. Use `docs/archon-fork.md` from agent-workflows to inventory fork changes. Where upstream already provides equivalent behavior, take upstream and remove the duplicate fork implementation. Otherwise preserve the fork change.
- Regenerate generated files using their scripts. Leave upstream formatting and unrelated code alone. Show that `git diff <pinned upstream SHA> HEAD` contains only the retained fork changes and the change documents.
- Follow the fork's checks with `bun run check:changed` and format staged files before each commit. Use a throwaway Archon home for tests and avoid running `bun test` from the fork root. CI and acceptance still run.
- Refer to upstream pull requests in plain words, without hash-prefixed numbers or URLs that would link back. Post nothing upstream. Include no AI attribution in commits or the pull request.

Validate the definition with `openspec validate --type change <name>`. Remove the temporary worktree even on failure once the definition is committed or the failed preparation has been recorded. Keep the prepared branch for Archon. If preparation fails, report the failure and skip launch until resolved.

Use the checkout launch and background wait mechanics in `human-workflows/archon/plugin/skills/implement-on-archon/`. Use the fork as the target and this checkout's `factory-workflows/archon` as the source. Launch `codagent-implement-change` with the prepared branch, `--base dev`, `--input change_name=<name>`, `--item <name>` and `--input review_strategy=none`. For both factory launch types, ensure the review server is available and set `stop_after=finish` and `review_page=true` so the cycle receives a review page. Use the launch helper's empty config, `--no-queue`, and JSON acknowledgment. Record the returned run ID; follow the run to its review pause or failure.

Before merging, use a clean temporary checkout of agent-workflows `main`. From its `factory-workflows/archon` directory run `bun run test:fixtures` with `ARCHON` pointing to the CLI in the sync run's worktree, using `ARCHON="bun <sync worktree>/packages/cli/src/cli.ts"` for a source checkout. The runner uses a throwaway Archon home. Record the tested sync head and fixture output, then remove the temporary checkout. A failed check blocks the sync merge. A changed sync head needs new fixture evidence. Apply the review rules below, using a merge commit for the sync.

## Update Archon on the Mac after a merged sync

Follow the sync workflow through completion and verify its merge. Check that `archon workflow status --all` shows no active or paused run, upstream lists no manual upgrade steps, and `~/codagent/archon` is clean, on `dev`, and can fast-forward to the fetched fork `dev`. If any gate fails, ask the maintainer and leave the installation alone pending their decision. Set aside blocked work as appropriate.

Record the old commit and intended backup path in the cycle log. Use `human-workflows/archon/plugin/skills/serve/serve.sh stop`. Wait for the recorded server process to fully exit before backing up; the stop command only sends a signal. If it fails to exit, ask the maintainer before continuing.

Back up `~/.archon` to the recorded path outside that folder, excluding `workspaces` and keeping the backup private to the maintainer. Open the copied `archon.db` read-only with SQLite and check `PRAGMA quick_check;` before changing the checkout. A failed or unverified backup blocks the update. After a successful backup, run `git pull --ff-only`, `bun install`, `bun run build:web` and `archon skill add "$HOME"`, then restart with the same serve helper. Verify the new version, that the web UI serves the new build, and that the pack workflows load. Only after those checks pass, record first-sync supervision with `maintenance.mjs supervised sync` if this was the supervised first sync.

If any step after the server stopped fails, leave the installation where it is, start no further runs, and notify the maintainer with the old commit, backup path and whether the backup succeeded. Wait for the maintainer's next instruction.

## Update agent-workflows

Skip this run if there are no repository changes to make. Launch `codagent-implement-maintenance` on `maintenance-<cycle ID>` using the same checkout launch and wait mechanics with a plain text `--input "target=<request>"`. Give the exact approved versions and applicable security fixes, request the server bundle rebuild at `human-workflows/openspec/plugin/server.mjs`, testing against the newest allowed OpenSpec and acpx, simple compatibility fixes, and updates to the tested versions in the docs. Include `docs/archon-fork.md` if the sync changed what the fork carries. Give a complex compatibility fix its own run so routine updates can pass triage separately.

In the request, require `npm install --min-release-age=7` and `bun install --minimum-release-age=604800` for their respective packages, with the package manager's exclusion option limited to packages receiving the specified advisory fix. Check the resulting transitive versions too. Use a temporary installation of the allowed OpenSpec version for plugin checks. Cover acpx through setup trials. Keep set-aside versions out of the request.

When the update reaches review, run the setup trials on the pushed review branch. Follow the repository's `.claude/skills/setup-trial/SKILL.md` for prerequisites and case verdicts, using the maintainer's credentials file through the existing scripts. Never read or print its contents. Record the OpenSpec and acpx versions that setup installs from the trial output or the container. Judge the cases using the criteria below regardless of those releases' ages. Keep versions younger than seven days out of the repository's tested-version documentation.

Run `trial-claude.sh --workflow <branch> <new output folder>` and then `trial-codex.sh --workflow <branch> <new output folder>` from the repository root using the scripts under that skill. Verify the pushed head before and after, record the tested SHA, and remove each trial's container when the trial ends, including on failure. Use separate output folders for retries. Repeat both trials whenever feedback changes the branch.

Judge each case from `trial.log` and reply files even if the script exits zero. Require every case to pass and the workflow to show `workflow: REVIEW-PAGE`, `workflow: ENDED completed`, a verified merged pull request and `fixture: RESTORED`. On `fixture: NOT-RESTORED`, `fixture: UNVERIFIED`, `cancel: FAILED`, `merge: SKIPPED` or any failure to restore or release the fixture, stop further trials and ask the maintainer. For other failures, send branch-caused failures as feedback within the two-round budget. Ask about failures caused by new outside releases. Retry a trial fault such as a network failure once, then ask if it persists. The update cannot merge without passing trials on the reviewed head.

When the maintainer approves an update that was set aside, launch a separate run in the same cycle on `maintenance-<cycle ID>-<name>`, with only the approved work. Apply the checks for the kind of run, and get separate approval of the result before merging. Record when the first repository update has been approved and actually merged with `maintenance.mjs supervised update`.

## Judge and answer factory results

Read the numbered `review-page-round-<n>.json`, the run and logs, and the PR's current head, CI and conflict state. Read the acceptance result in `acceptance-preparation-status.txt` and cross-check failures in `step-results.json`. Use `acceptance-tested-revision.txt` and any recorded retests to establish that passing acceptance covers the reviewed implementation, accounting for archive and other bookkeeping commits that did not change it. Use the review data and choices format described in `human-workflows/archon/plugin/skills/review-run/SKILL.md`. Read the actual diff. For an update, verify publication dates for newly introduced lockfile versions. For a sync, inspect the diff against the pinned upstream SHA for fork changes. Separately read the incoming log and relevant diff from the recorded old fork head to the pinned upstream SHA for database files, migrations, upgrade notes and breaking changes. Search neighboring Codagent repositories for uses of each upstream breaking change and leave those repositories untouched.

A routine result requires a review page and passing CI and acceptance on the current head, a conflict-free PR, no High items, agreement with every Medium and Low recommendation with no further work needed, passing fixtures or setup trials as applicable, and a reviewed diff with no risks below. An acceptance failure blocks the routine merge even if the page offers Merge. A stale page cannot authorize a merge. Request a current result and repeat head-dependent checks if the branch changed.

Ask the maintainer before merging or acting on any of the following:

- Changes to user-visible plugin or pack behavior, a higher minimum version, a bundled package's major version, a new direct dependency, permission or install script, or a weakened security check. A server rebuild with minor or patch updates and new tested-version documentation alone are routine.
- A lost fork change, upstream database changes even if taken unchanged, upstream manual upgrade steps, or an upstream breaking change used by another Codagent repository.
- A fork release, proposed only if the minimum supported Archon version has to rise. Explain the minimum version change and why the release is needed.
- A public issue the answer would file, a failed or triage-refused run, or a result that is still nonroutine after permissible feedback.

For each kind's first merge, show the verdict and get approval even if routine and even after earlier cycles that merged nothing. Use the independently recorded supervision for that kind. For a clear factory-recommended fix, send feedback without asking if fewer than two such rounds have been used by that run. Count branch-caused trial feedback in the same budget. Reassess each new result and escalate if it remains nonroutine after two rounds or requires a maintainer decision now. When CI has simply outlasted the pack's wait, let CI finish and then send empty feedback to refresh the failed-step check. That refresh does not use a fix round.

Write the choices file and run `send-answer.sh <run-id> <launch-checkout> <choices.json> --check` before sending. If the preview shows a public issue, present it and get approval before sending. For an already supervised routine result, the maintainer's standing approval authorizes the current-head merge once all gates pass. Use the same script without `--check` to send the selected answer, follow the run again as the launch helper describes, and verify the actual PR merge before recording a merge. If the page is already answered, re-read the run rather than sending again.

For a sync with failing CI only, if the maintainer explicitly approves merging that SHA despite the failure, confirm the archive step passed and the other applicable gates are satisfied. Use `gh pr merge --merge --match-head-commit <approved SHA>` for that PR. Once the merge is confirmed, end the waiting run with `archon workflow abandon`. A new head needs a fresh decision.

## Report and end

After all work and questions are resolved or the maintainer directs an early close, give one final report in the session tab and keep it in the cycle's Markdown log. Include what merged, which decisions were made on the maintainer's behalf, what was left out or unfinished and why, and the Codex update outcome. Run `maintenance.mjs end` to archive the state and notify the maintainer.
