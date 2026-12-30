# Proposal

## Why

This change is for the maintainer of this repository. It adds internal tooling in `.claude/skills/` and ships nothing to users of the plugins or the Archon pack.

Dependencies, security fixes, the outside tools the pack relies on, and the Codagent fork of Archon are updated only when the maintainer remembers. Dependabot updates only the GitHub Actions. The define plugin's audit runs only when that plugin changes, and the pack has no audit.

The outcome: every two weeks these are checked and updated without the maintainer starting anything. Routine updates merge on their own. The maintainer hears the result from a Claude session they already have open, and is asked only when something is unusual or risky.

## What Changes

- A launchd job runs a small script every morning on the maintainer's Mac. When 14 days have passed since the last maintenance cycle started, or a cycle was interrupted, the script submits a prompt to an open Claude session through herdr, the terminal manager the sessions run in. On other days it exits at once.
- The prompt goes to the `scheduled-maintenance` tab in the `agent-workflows` workspace. If that tab is missing or has no Claude running, it goes to the first tab in that workspace with a free Claude session. If the `scheduled-maintenance` session is busy or waiting on a question, or no session can take the prompt, the maintainer gets a macOS notification and the script tries again the next morning.
- A new `scheduled-maintenance` skill in `.claude/skills/` coordinates a cycle. It checks what is new, launches factory runs on Archon, follows them, decides whether each result is routine, and reports to the maintainer. The maintainer can also run it by hand.
- Every code change comes from a factory run. The session makes none itself. It writes the requests, runs checks that change no code, and updates Archon on the Mac.
- The skill carries the maintainer's standing approval to merge routine results, and lists what must go to the maintainer.
- A record of the current cycle, kept outside the repository, stops two sessions from running the same cycle.

## Capabilities

### New Capabilities

- `scheduled-maintenance`: when a maintenance cycle is due, which session receives it, what happens when none can, what a cycle covers and in what order, which results merge without the maintainer, and what the maintainer is asked and told.

### Modified Capabilities

None.

## High-Level Approach

### Waking a session

- launchd only delivers a prompt. The Claude session starts and follows all the work, so no run starts that a session does not know about.
- The job runs daily because launchd has no two-week calendar schedule, and its interval timer starts over at each login. The daily check is also what retries a missed morning.
- The session records the cycle as started, not the script. A prompt that arrives and is not acted on is sent again the next morning.
- When a cycle was interrupted, for example by a restart, the next morning's prompt has the session pick it up where it stopped.
- When a cycle is only waiting on the maintainer, a macOS notification reminds them once a week.
- An open cycle is always finished or closed before a new one starts.

### What a cycle does

1. Check for new upstream Archon commits, package updates, security advisories, and new OpenSpec and acpx versions. When nothing is new, say so and end the cycle. Update Codex on the Mac when no run is active. Claude Code updates itself. Neither counts as something new, because everyday factory runs already use the installed versions.
2. Set aside the updates that need the maintainer's decision, using the list below, and report them separately. They are not part of any run, so they cannot hold up the routine ones.
3. Sync the fork first, because this repository's CI tests against the fork's `dev` branch. The session writes a short no-spec change definition for the sync and launches the pack's `codagent-implement-change` workflow on the fork. The run merges a pinned commit from the head of upstream's `dev`.
4. Before the sync merges into the fork's `dev`, test this repository's pack against the synced version. A bad merge there could break the factory that would have to fix it.
5. Update Archon on the Mac after the sync merges. Wait until no run is active or paused, stop the server, back up the Archon home, update the checkout, rebuild the web UI, and start the server again.
6. Launch a `codagent-implement-maintenance` run on this repository. It updates packages, fixes advisories, rebuilds `human-workflows/openspec/plugin/server.mjs`, tests against the newest OpenSpec and acpx, makes any fixes the new Archon version needs here, and updates the tested versions in the docs.
7. Run the setup trials for Claude Code and Codex from the session, each with its trial workflow, against that run's pushed branch, before it merges. They need the maintainer's credentials file and change no code. A failure caused by the branch goes back to the factory run as feedback. Any other failure goes to the maintainer.
8. Report once at the end: what merged, what the session decided for the maintainer, and what was left out and why.

A macOS notification tells the maintainer when a cycle ends and whenever the session needs an answer. It names the tab to open.

A sync that fails or waits on the maintainer does not stop the cycle. The maintenance run on this repository goes ahead against the fork as it is.

The sync does not use the maintenance workflow, because its triage stops on new features, changed behavior and large migrations, which an upstream merge usually contains. The pack's code review is off for the sync. The last two syncs brought in 666 and 2,074 changed files, all already reviewed upstream. The definition instead requires the run to show that the fork differs from upstream only by the changes meant to be kept. CI and acceptance testing still run.

New versions wait 7 days before a cycle picks them up, except security fixes, because no person reviews a routine update. This covers direct and indirect packages, OpenSpec and acpx.

### What merges without the maintainer

The session reads the ranked items behind the run's review page and sends the answer with the script the `review-run` skill already uses. The review page and `review-run` do not change, and still ask a person in ordinary use.

A result is routine when all of these hold:

- CI passed, there are no conflicts, and the review page covers the current commit.
- Acceptance testing passed. The session reads the acceptance result itself, because the review page can allow a merge when it failed.
- There are no High items. The session agrees with the factory's recommendation on every Medium and Low item, and none needs more work.
- The session has read the actual diff, and nothing in it is on the list below.
- For this repository's run, the setup trials passed.

When the factory recommends a clear fix, the session sends it as feedback, for at most two rounds, then checks again.

The session asks the maintainer when:

- a result is still not routine after those rounds, or a run fails or stops at triage;
- a package bundled in `server.mjs` has a major version update, or a minimum version goes up;
- something changes in how the plugins or the pack behave for their users. A rebuilt `server.mjs` with only minor or patch updates, and new tested versions in the docs, do not count;
- a new direct dependency, permission or install script appears, or a security check gets weaker;
- the fork would lose one of its own changes, or upstream changed Archon's database or lists manual upgrade steps;
- upstream lists a breaking change and another Codagent repository uses what changed;
- a fork release is needed, which is only when the minimum Archon version has to rise;
- answering the review page would file a public GitHub issue.

The first fork sync merge and the first merge of this repository's update need the maintainer's approval, whichever cycles they fall in, because these rules have never been used on a real run. The first sync counts only once Archon works on the Mac after it.

Updating Archon on the Mac needs no approval when no run is active or paused, the backup succeeded, and upstream lists no manual steps. Otherwise the session asks.

### Risks

- The pack has never done an upstream merge. If the run fails or does it badly, the session reports that and does not do the merge by hand. A dedicated workflow would be the next step.
- Waking a session depends on herdr running with at least one Claude session open in the workspace. When it is not, the maintainer is notified each morning until it is.

## Out of Scope

- Issue triage, refactoring and prompt cleanup.
- Releases of this repository.
- Changes to other repositories, except the fork.
- Any change to the shipped plugins, the pack, the review page or `review-run`.
- Machines other than the maintainer's Mac.
- A dedicated Archon workflow for fork syncs.

## Impact

- New files in `.claude/skills/scheduled-maintenance/`: the skill, and one script for the morning check, the cycle's state and installing the launchd job.
- Tests for the script in the pack's existing test suite, and one more path in the CI filter that runs it.
- On the Mac: one launchd job, and a folder for the cycle records at `~/.codagent/scheduled-maintenance/`.
- Relies on herdr, the `codagent-archon` plugin's launch, server and answer scripts, the pack's `codagent-implement-change` and `codagent-implement-maintenance` workflows, and the `setup-trial` skill.
- Each cycle with updates uses Claude and Codex usage for the factory runs and the setup trials.
- Each fork sync adds a small set of archived change documents to the fork.
