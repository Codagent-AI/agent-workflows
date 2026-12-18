---
name: implement-on-archon
description: Implement an approved OpenSpec change or maintenance work with the Codagent pack on Archon. Accepts a change name, issue URL, issue number from the checkout repository, or a text request. Launches the run in its own worktree, reports triage stops and review rounds, and watches through the final outcome.
---

# Implement on Archon

Launches a run from the installed Codagent pack or a checkout of agent-workflows and reports its outcome.

For general Archon CLI use (run states, reading a run and its artifacts, answer forms, resume, end-turn, cancel versus abandon, logs, worktree cleanup), use Archon's `archon-cli` skill. This skill adds only what is specific to the pack. If `archon-cli` is not installed or `archon doctor` fails, point the user to the Setup page of the docs, https://github.com/Codagent-AI/agent-workflows/blob/main/docs/setup.md (install `codagent` and run its `setup` skill) before launching.

Never print tokens or read credential files.

## Inputs

- **Target** (required). Use a committed change name, an issue URL, `#N` in the checkout repository, or a text request containing a space.
- **Repository**: a local checkout of the target repo. Default: the repo of the current directory. Use its main checkout (the parent of `git rev-parse --path-format=absolute --git-common-dir`) as the launch checkout.
- **Implementation branch**. The user can name one. Otherwise use the change name, a repeatable issue branch, or a unique branch for a text request.
- **Base branch**. The starting branch for a new implementation branch. Ask for it when a change needs a new branch and no base was supplied.
- **PR target**. The branch the run's pull request targets. The user can name one. Ask for it when none was supplied and a new branch starts from a branch other than the default branch (preflight step 2), or an existing branch with no open pull request is reused (preflight step 9).
- **Pack checkout** (optional): a local checkout or worktree of agent-workflows that the user explicitly wants to run, edits included.

Choose the entrypoint from the target value. Read any explicit repository, implementation branch, base branch, PR target or pack checkout as separate inputs. A target starting with `http://` or `https://`, a full match for `#[0-9]+`, or other text containing a space uses the maintenance entrypoint with that value as `target`. Treat every other single word as a change name. Start the change entrypoint only if the change is committed. Report a missing change and stop when it is absent.

For issue and text targets, skip the committed-change check in preflight step 2. Without a named starting branch, omit `--from`: the new branch starts from origin's copy of the branch its pull request targets. Use `--from <local-start-branch>` when the person names a starting branch. When that starting branch is not the default branch and no PR target was named, ask for one as in preflight step 2. Check any PR target on origin as in preflight step 2.5.

## Pick the pack

Apply these rules in order and stop at the first match.

1. If the user names a pack checkout, use its `factory-workflows/archon` folder. If `factory-workflows/archon/archon-plugin.json` is missing there, name the checkout, report that it holds no pack and stop the launch.
2. Find the root of the project worktree with `git -C <Repository> rev-parse --show-toplevel`. If that root has `factory-workflows/archon/archon-plugin.json`, use that worktree's pack folder, even if a pack is installed. The pack folder identifies development in agent-workflows or a fork.
3. Run `archon plugin list`. If it fails or the list cannot be read, report the error and stop the launch. Match the entire install ID `Codagent-AI/agent-workflows/factory-workflows/archon` ignoring case. If its entry is unavailable or unreadable, report the entry and Archon's fix note and stop the launch. Select the matching entry of kind `workflow-pack`. Take `<owner>` from the first segment of the ID exactly as printed. Keep the third column (tag, or `-`) and fourth column (commit) for the launch report. Skip entries from other locations or of other kinds.

   A receipt can still be listed after the installed workflow files go missing. Before launching a listed pack, run `archon workflow list <entrypoint> --cwd <main> --json` with the exact installed name selected for the target. Continue only if the command succeeds and `workflows` contains that exact name. Otherwise, name the install ID and requested entrypoint, report Archon's error and any load diagnostic for that install, and stop without trying the sibling checkout.

   If Archon reports missing or unreadable files for this install, identify it as broken and relay any repair guidance Archon gives. If it gives none, tell the user to run `archon plugin remove <install-id>` and then `archon plugin add <install-id>@<tag>`, preserving the listed ID and tag. For an install whose tag is `-`, explain that adding without a tag takes the current default branch head and may change its commit. Leave these commands to the user.

4. If the list has no eligible install, look beside the project's main checkout for `agent-workflows/factory-workflows/archon/archon-plugin.json`. Use the parent of the main checkout from the Repository input above, even when working in a linked worktree elsewhere. If the sibling holds the manifest, use its pack folder on disk without asking.
5. If no rule found a pack, stop the launch. Read `version` from this plugin's `.claude-plugin/plugin.json` or `.codex-plugin/plugin.json` in the plugin root two directories above this skill folder. Give the user `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<version>` with that version filled in. Point to `codagent:setup` and explain that they can also name a checkout or place an `agent-workflows` checkout beside the project's main checkout.

## 1. Preflight

Stop and tell the user at the first problem. Do not work around one by pushing, switching branches, or freeing a checkout yourself.

1. `git -C <main> fetch origin`. Find the default branch with `git -C <main> symbolic-ref --short refs/remotes/origin/HEAD`. For a change, if that record is absent, use the symbolic HEAD reported by `git -C <main> ls-remote --symref origin HEAD`, if available. An existing implementation branch or an explicit local base can be checked even when the default branch is unknown.
2. For an approved change, resolve the implementation branch and start ref before looking for the definition:
   1. Start with the supplied implementation branch name, or the change name if none was supplied. If that branch exists under `refs/heads/`, use its head and omit `--from`. First ask whether to reuse it or choose another name if the name was chosen by default or if a base was supplied. Wait for the answer before checking the definition.
   2. For every candidate with no local branch, including supplied, default and replacement names, run `git -C <main> ls-remote --heads origin "refs/heads/<branch>"` before resolving the base. If origin has that branch, say so and ask for a different name. If the query fails, report the error and stop. Whenever the user chooses another name, repeat the local and origin checks as applicable and keep any base they supplied.
   3. To cut a new branch, use the supplied base. If absent, ask which branch to start from, offering the default branch and the branch checked out in the user's repository (`git -C <Repository> branch --show-current`) when available. Wait for the answer. For a non-default base, use its local branch ref and pass `--from <base>`. When the base is not the default branch and no PR target was supplied, ask whether the pull request should target the base or the default branch, and wait for the answer.
   4. For the default branch as base, compare its local ref with the fetched origin ref using `git merge-base --is-ancestor`. If the local copy contains origin's copy, use the local ref and pass `--from <default>`. If origin's copy contains the local copy and is ahead, use the origin ref and pass `--from origin/<default>`. When they have diverged, ask which copy to use and wait for the answer. If only one ref exists, use it with the same argument rule. If neither exists, report the missing base and stop.
   5. For a PR target, run `git -C <main> ls-remote --heads origin "refs/heads/<target>"`. If origin lacks the branch, say so and ask the user to push it or choose another target; do not push it yourself. If the query fails, report the error and stop.

   Check only the selected ref with `git -C <main> cat-file -e <ref>:openspec/changes/<name>/proposal.md`. If the file is absent, report that the change is not committed on the selected branch or base and stop. Use the same start ref for pack settings and launch. A new implementation branch carries any commits on its chosen base that have yet to reach the PR target.
3. Determine the item and default implementation branch.
   - For an approved change, use its name as the item and keep the implementation branch selected in step 2.
   - For an issue URL, call `archon forge resolve` with JSON `{"remote":"<issue-url>","web":true}`. Read `.result.value.repo` and `.result.value.subject` from the successful envelope. Require a resolved issue.
   - For `#N`, read the checkout branch's configured remote (fall back to `origin`), resolve its URL with `archon forge resolve` and JSON `{"remote":"<remote-url>"}`, then qualify the number with the resolved repository. Call `archon forge workitem.view` with JSON `{"ref":{"repo":<resolved repo>,"number":<N>}}` and require an issue. A pull request can share the number space. Pass JSON through `--data-file` and report any failed resolution or read before launching.
   - For either issue form, lowercase the entire `<host>/<repo.path>#<number>` item. Use the forge's canonical owner/repo and the numeric issue number, including when `#N` has leading zeroes. Use the item as-is. The default branch is lowercase `issue-<owner>-<repo>-<number>-<key-digest>`, where `<key-digest>` is the first 16 hex digits of SHA-256 of the exact canonical item as UTF-8 bytes. Including the digest keeps different hosts and ambiguous owner/repo slugs distinct.
   - For plain text, skip forge resolution, use no item, and use a short slug with a unique suffix such as a UUID for the default branch. Tell the person that nothing holds another run on the same text.
4. Run `archon project add --cwd <main> --json` to register the repository. Stop with the error if registration fails. When there is an item, run `archon workflow runs --item <item> --cwd <main> --json`.
   - Only `error: "not_found"` means the item has no runs. Stop and report other read failures, including a `degraded` entry with `reason: "run_unreadable"`. The plugin needs Archon's database store and a registered project.
   - A pending, running or paused run holds the item under any workflow name. Refuse the launch and name the holding run and its state. Leave its state and answer to the user.
   - Completed, failed and cancelled runs allow a fresh launch.
5. For a checkout, note its folder, branch, commit, and whether it has uncommitted edits (`git -C <checkout> status --short`). `--workflow-source` runs the files as they are on disk, edits included, and Archon freezes them for the run when it starts. Use these details for the launch report.
6. Check what else is working locally: the tester may drive a browser, and every agent needs memory. List other Archon runs with `archon workflow runs --all --status running --json` and the same for `pending` and `paused`. Ask the user before launching if one of them is doing local work: an agent or browser node in progress (see its nodes in `archon workflow get <id> --json --verbose`), or a pause for a person's answer, which starts local work again once answered. A run that only sleeps between polls of remote work, such as one waiting on remote machines or on its own sub-runs, does not count; name it in the launch report.
7. If the implementation branch already exists, check who holds it: `git -C <main> worktree list --porcelain`. A checkout outside Archon's workspaces (`~/.archon/workspaces`) that holds the branch makes Archon fail with `branch_checked_out`; tell the user which path holds it. An existing branch is reused at its head, never reset.
8. Check that `@implementor`, `@reviewer`, `@tester` and `@lead` resolve before launch.
   - Run `ARCHON_TELEMETRY_DISABLED=1 archon ai alias list --json`, keeping stdout, stderr and the exit status. Count a role with a non-null `effective` binding. The command sees the Archon home and the user's own preferences.
   - Read the `aliases` mapping in `<main>/.archon/config.yaml` as it is on disk for both launch modes. Use the launch checkout passed with `--cwd`, including local edits, even when `--branch` reuses a worktree. A missing file supplies no project bindings.
   - If the alias command fails, its JSON is unreadable, or stderr contains `(could not read your per-user prefs`, stop and report the read failure unless the target config alone binds all four roles. Do not rely on partial results from a failed read.
   - After a successful read, a role can be supplied by either source. If any role is unbound, stop before launch, name it, give `archon ai alias set <role> <provider> <model> --effort <effort> --scope install` with its alias filled in, and point the user to `codagent:setup`.
9. When the launch reuses an existing implementation branch, settle its PR target.
   - Look up the branch's open pull request. Resolve the repository of the branch's configured remote (fall back to `origin`) as in step 3, then call `archon forge pr.view` with JSON `{"selector":{"kind":"head","repo":<resolved repo>,"headRepo":<resolved repo>,"head":"<branch>"}}` through `--data-file`. `.result.value` is `null` when there is none. Report a failed read and stop.
   - An open pull request keeps its base, `.result.value.pr.base`: pass no `--base`. If the user named a different target, say so and ask whether to launch anyway or stop so they can retarget the pull request on the forge.
   - With no open pull request and no target named, an issue relaunch after a triage stop passes the stopped run's recorded base, `metadata.dispatch.base_branch` in `archon workflow runs --item <item> --cwd <main> --json`, as `--base`, without asking. Otherwise, or when that run recorded none, ask which branch the pull request should target, offering the default branch, and wait for the answer. Check the target as in step 2.5.

## 2. Launch

Before running a launch command, resolve `stop_after` and `review_page` the way the chosen pack will read them. Use explicit run inputs first, then the matching owner-qualified `.archon/packs/<owner>.codagent.yaml` under `settings:`, then the selected pack's `.pack/pack.yaml` defaults (`finish` and `true` in the released Codagent pack). Check the project file that will reach the run worktree: use the existing implementation branch's head when reusing it, otherwise the selected start ref. Include local files that Archon's effective `worktree.copyFiles` will copy. For an installed pack use its recorded install tag and owner. If a setting is invalid or cannot be determined, report the problem before launching.

If the effective values are `stop_after=finish` and `review_page=true`, use the sibling `serve` skill (read `../serve/SKILL.md` relative to this skill) to ensure a server for this Archon home. Launch only if it succeeds. If it fails, report one reason from `serve` and launch nothing. For `stop_after=acceptance` or `review_page=false`, skip `serve` and launch normally.

For an approved change from a checkout:

```sh
archon workflow run codagent-implement-change \
  --cwd <main> \
  --branch <implementation branch> \
  [--from <start branch>] \
  [--base <PR target>] \
  --workflow-source <checkout>/factory-workflows/archon \
  --input change_name=<name> \
  --item <name> --no-wait \
  --config <this skill's folder>/empty-config.yaml \
  --detach --json
```

For an approved change from an install:

```sh
archon workflow run <owner>/codagent:implement-change \
  --cwd <main> \
  --branch <implementation branch> \
  [--from <start branch>] \
  [--base <PR target>] \
  --input change_name=<name> \
  --item <name> --no-wait \
  --config <this skill's folder>/empty-config.yaml \
  --detach --json
```

For maintenance, substitute `codagent-implement-maintenance` from a checkout or `<owner>/codagent:implement-maintenance` from an install. Pass the original target value as the single `--input "target=<target>"` value, and pass `--item <item>` for issues only. Keep `--no-wait`, `--detach` and `--json`. Pass the arguments as data, keeping the target quoted and out of shell evaluation.

- Pass `--from` for a new branch as chosen during preflight. Without it, a new worktree starts from origin's copy of the branch the pull request targets. Archon rejects `--from` for an existing branch. For an issue relaunch after triage stopped, drop `--from` and reuse the same branch at its head without resetting it, asking for a branch name or requiring cleanup. The new run reads the issue again. Keep the preflight's branch-holder check. For other maintenance launches that selected a start branch and find the implementation branch already exists, ask whether to reuse it or pick another name.
- Pass `--base <PR target>` whenever the user named or chose a PR target, or preflight step 9 took a recorded base, for a new or an existing branch. The pack opens the pull request against it. Without `--base`, the pull request targets the branch the repository's Archon config sets in `worktree.baseBranch`, else the default branch. `--base` sets only the target of a pull request the run opens: an open pull request for a reused branch keeps its base.
- Pass the empty config next to this skill on every launch. Archon then reads the install's current role bindings instead of inheriting the item's last run config.
- The worktree lands in `~/.archon/workspaces/<owner>/<repo>/worktrees/<branch>`. The launch leaves the original checkout where preflight found it.
- Read `runId`, `transcriptPath` and `logPath` from the JSON acknowledgement. If the launch is refused because the item is held, name the holding run and report the item as held. Other refusals are reported with their error.
- A detached acknowledgement can arrive before Archon checks the item. For item-backed launches, re-read `archon workflow runs --item <item> --cwd <main> --json` and inspect the new run. If it was cancelled with `heldBehind.runId`, report that run as the holder and stop before starting the watch. If the follow-up read still showed a live run and the watch later returns cancelled, do the same check before reporting the run's outcome.

For a launched run, tell the user in one or two lines which change or target started, the branch and its start point, the PR target when `--base` was passed or a reused branch's open pull request keeps its base, the pack it uses, and the run ID. When the define handoff detached the user's checkout for this launch, tell them it is detached and to switch back to the implementation branch after the run. Say that you will report when it stops. For an install, say "installed pack at <tag>", or give the listed commit if the tag is `-`. For a checkout, give its folder, branch and commit, and say "with edits" if the checkout is dirty.

## 3. Wait

Run `wait-run.sh`, in the folder that holds this file, in the background, with its record in a temporary folder:

```sh
<this skill's folder>/wait-run.sh <runId> <main> --out <temp folder>/archon-<runId>.json
```

In Claude Code, run it as a background Bash command; you are notified when it exits, so do not poll its output. On a CLI without background commands, run it in the foreground with the longest timeout the CLI allows, and run it again if that timeout ends first; the run is unaffected.

The ordinary wait stops for a run outcome, a pause asking for an answer, a lost owner or a tool call silent for 65 minutes. It waits through provider usage limits and answered review pauses. It needs `archon` and `jq` on PATH. On exit 1, investigate the repeated read failure. On exit 2 (the default ceiling is 24 hours, set by `--max-hours`), immediately start the same wait with the same arguments without notifying the user. That applies to both wait modes, including the watched pause ID in answer mode.

## 4. Review pages and run outcome

When the ordinary wait stops at an attention message beginning `Review round <n>:`, use the sibling `serve` skill to ensure a server for the run's Archon home before giving a page address. Use the address it reports to give `<archon address>/api/artifacts/<run id>/review-page.html`. Use this same procedure whenever giving a page address, including lookup. If `serve` fails, report its reason and give the run ID and file name so the user can find the artifact. Keep watching. Never stop a server from this skill.

The page sends feedback or a merge request. Archon's CLI or UI can also submit a note or `merge`. The host that continues the run needs the forge and provider logins, plus cloc if it reports the optional size count. A fork release binary includes the Bun runtime for the pack’s script steps. A source build uses the Bun on PATH. Leave the answer to the user and immediately start the wait script in the background again with `--answer --pause <id>`. Use the pause printed by the ordinary wait, which identifies the pause in the saved run record even if a new pause has appeared. Follow the same foreground fallback as step 3.

- On `ANSWERED feedback` or `ANSWERED note`, acknowledge the kind and say you are watching round n+1. On `ANSWERED merge`, say you got the merge request and are watching the merge. On `ANSWERED unknown`, acknowledge the answer. Then start the ordinary wait again. Give each new review round's page and watch its answer the same way.
- On the first `STOPPED not-continued` for an answer, use the sibling `serve` skill to ensure a server for this home. If successful, record the current Unix time with `date +%s` and immediately restart the ordinary wait with `--continuation-since <that time>`. Keep the same timestamp if the watch command itself needs restarting. This gives the answer a further ten minutes.
- If `serve` fails, or that restarted wait returns `STOPPED not-continued` again, tell the user once that the answer was submitted and the run needs `archon serve` or `archon workflow wake` to continue. Include the failure reason when there is one. Restart the ordinary wait with `--quiet-continuation` so this notice is given once. Use the ordinary wait's standard arguments for the next round after this one continues.
- On a terminal stop from either mode, first read `.terminal_record.returns.value.reason` from the saved run record. If it starts with `TRIAGE_STOPPED:`, give the complete reason after that prefix. Tell the person to edit the issue and launch again, or update the text and launch again for a text target. End the watch there. This is a triage stop, with no PR lookup or resume.
- For other terminal outcomes, report how the run ended. Read `review/outcome.json` for a recorded merge or close and `pull-request.json` for the PR URL. After a merge, name each factory issue the run could not file and point to its title and body in `review/unfiled-issues.md`. With `stop_after: acceptance`, report whether acceptance converged and the draft PR, and summarize open findings from the handoff. With `review_page: false`, report the outcome and PR. Investigate failures, cancellations, lost owners and stalls as described below. For a just-launched run cancelled by an item hold, use the hold report in step 2.

### Find a review page

For a change name or an issue reference, read `archon workflow runs --item <item> --cwd <main> --json` first. Use the change name or the issue item resolved in preflight. Report a failed read, including an unreadable run in `degraded`, and stop. Only `not_found` means the item has no runs. Among the item runs that have `review-page.html`, give the latest page from the newest run.

For a PR lookup, or when no run on a change-name item has a page, use the Archon CLI skill to scan recent runs of the pack in the target repository. Match the change input or the PR number and repository in the `pull-request.json` artifact. Verify that the selected run has `review-page.html` and give its URL. The numbered page links in a PR can help locate it. If the selected run is open, start the watch as below without repeating the page announcement.

### Resume a watch in a later session

Given a change name or an issue reference, look first for a pending, running or paused run on the item, even if it has no review page yet. If there is no open item run, find the run as for page lookup. Before resuming a watch on an open run that waits at a review page, use the sibling `serve` skill, even if the answer was already submitted. Use its reported address for the page, and avoid repeating the serve check when page lookup just ensured the same server. If it fails, report the reason and keep watching without guessing an address. For a paused run at an unanswered review page, give its page and start answer mode. Take the pause from `metadata.wait.pauseId`, or `legacy:<step>` for an old wait (use `nodeId.bodyWaitId` for a loop wait). For a pending, running or answered-but-paused run, start the ordinary wait. If the run has ended, report how it ended.

## 5. A failed or stuck run

Find the cause before changing anything. For the run itself (its reason, the failed node, its logs, a stalled turn), follow the `archon-cli` skill's `operate/troubleshooting.md`, passing `--cwd <main>`; the child process log is the launch's `logPath`. The pack adds its own evidence:

- `implementation-blocked.md` and any `REPAIR_BLOCKED: <reason>` text: these are questions only a human can answer.
- For a check script, its `{ok, problems}` output, and `evidence-problems.txt`.
- For a stall, the stalled call's node, provider and tool in the wait result.

Then act by cause:

- **Environment or transient** (network, provider outage, a provider's login expired, forge authentication, a missing tool such as `openspec`, a crashed process, a stall that `end-turn` can recover): fix what you can without secrets. For a login, ask the user to run it themselves (in Claude Code, `! codex login`, for example); never read or copy credential files. Then `archon workflow resume --run <runId> --cwd <main> --json` and go back to step 3. Resume at most twice for the same cause; after that, report.
- **A human question** (`REPAIR_BLOCKED`, `implementation-blocked.md`, an attention wait other than the review page): put it to the user. Never answer it yourself. Ask the user how to proceed once they have answered; the pack has no input for a late answer, so it usually means updating the change and starting a new run.
- **The change's own work did not converge** (a strict recheck still failing after its repairs, the evidence repairs exhausted): report the problems. Do not edit or push the implementation branch yourself unless the user asks.
- **A pack defect** (a script or workflow bug in agent-workflows) or an **Archon defect**: describe the cause with the evidence and ask the user before fixing. Offer to file an issue on the repository that owns it.
  - An Archon fix reaches a resume when `archon` runs from a source checkout.
  - A fix to the code in the run's worktree reaches a resume.
  - A pack fix does not, yet: Archon freezes the workflow, commands and scripts when a run starts, and a resume refuses a changed copy. Tell the user, and ask whether to start a new run. A pack-developer opt-in to resume on edited source is requested upstream in coleam00/Archon#5605; check it before assuming this is still true.

For `owner_lost`: confirm the run's process is gone before doing anything (`archon-cli`, `operate/managing-runs.md`, "Cancel vs abandon"), and ask the user before `archon workflow abandon --run <runId>`.

## Do not

- Merge the PR or push to the implementation branch without the user asking. The run marks the PR ready itself; leave its state alone.
- Abandon or cancel a run, or remove its worktree, without the user's say.
- Clean up worktrees after a merge unless the user asks.
- Touch another session's runs, browsers or servers.
