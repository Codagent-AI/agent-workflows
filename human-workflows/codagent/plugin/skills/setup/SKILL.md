---
name: setup
description: Check this machine and install or configure the prerequisites for defining, implementing, and reviewing changes with Codagent. Run when getting started or when a prerequisite is missing.
---

# Set up Codagent

## How to show the plan

Show the user one plan and nothing before it: no summary of the checks, no list of what is missing, and no separate explanation of the crosscheck. Open with one line saying the steps run one at a time and stop at the first failure. The user knows common tools such as git and npm, but probably not Archon, acpx or Codagent. Leave out anything already fine and anything that does not need to happen, such as a plugin with nothing to remove, a server with nothing to restart, plugins only another CLI needs, or providers an earlier Archon install may have kept. Do not describe the checks, their timeouts or retries.

Show the plan as a table with one row per step and the columns Step, What, Why and How:

- **Step:** a number and what is being done, starting with a verb such as Install, Upgrade, Add, Connect, Remove or Sign in. The verb carries the item's state, so add no state such as "not installed".
- **What:** what the item is. For a well-known tool, only its name. For anything else, say what it actually is.
- **Why:** what Codagent uses it for, in one short sentence.
- **How:** the command setup will run, or the one the user must run, and where it installs. Leave out bookkeeping such as the refresh marker and version checks.

Give Archon's providers, GitHub connection, pack and skill their own rows after Archon. Put anything that cannot fit in a cell, such as the reviewer list's YAML, below the table, and point to it from the row. End with one question asking to approve the plan, which also invites changes to the reviewer entries. Use these for What and Why:

| Item | What | Why |
| --- | --- | --- |
| git | git | Codagent works on branches of your repository. |
| jq | jq, a command-line JSON tool. | The workflows use it to read Archon's output. |
| cloc | cloc, a line counter. | Counts the changed lines for a pull request's size. |
| curl | curl | The Archon installer and review pages need it. |
| Node and npm | Node 22 or later, with npm. | Runs the define plugin and installs openspec and acpx. |
| openspec | The OpenSpec command-line tool, which keeps each change's proposal, specs, design and tasks as files in the repository. | Defining a change writes and checks those files. |
| acpx | A command-line tool that starts a coding agent, such as Claude Code or Codex, and talks to it over the Agent Client Protocol. | The crosscheck runs through it: a second coding agent reviews your work, without editing it, using your own login. |
| Archon | An open-source engine that runs coding agents through multi-step workflows, each run on its own branch in a separate worktree. This is Codagent's build of it. | It runs the Codagent workflow that builds a change, tests it and opens its pull request. |
| Archon providers | Archon plugins that let it use Claude Code or Codex as the agent in each workflow step. | The workflow's steps are done by these agents, signed in as you. |
| GitHub connection | Archon's GitHub plugin. | Lets Archon push branches and open and update pull requests. |
| Codagent workflow pack | The Codagent workflows, packaged for Archon. | They are what Archon runs when you implement a change. |
| archon-cli skill | A skill that teaches Claude Code and Codex the Archon commands. | Lets your coding agent start, watch and answer Archon runs for you. |
| Crosscheck reviewers | The list of coding agents the crosscheck uses, kept in `~/.agent-workflows/config.yaml`. A crosscheck reads the work and never edits it. | Each agent on the list reviews your work using your own login. With another vendor's agent on the list, work done in one CLI is reviewed by the other. |
| Claude Code or Codex sign-in | Your login for that CLI. | Archon's agents and the crosscheck run with it. |
| GitHub credential | A GitHub token or `gh` login. | Lets Archon open pull requests. |
| Push access | Write access to this repository's `origin`. | Runs push their branches there. |
| Codex plugins | The define and implement plugins for Codex. | Give Codex the skills to define and implement changes. |
| `codagent@agent-skills` | An old, retired plugin with the same name. | It conflicts with this one, and you remove it yourself. |
| Server restart | The Archon server, still running the old release. | It runs the old code until you restart it. |

## Check and plan

1. Run `sh <this skill's folder>/check.sh <claude|codex|other>` in the directory where the user invoked setup. Use `claude` in Claude Code and `codex` in Codex. The script and minimum version file are bundled next to this skill. Detection needs neither Node nor jq. Treat a failed inventory check as an item to resolve and never make changes while checking. For a Codex list timeout, use the explicitly marked cache results to plan missing companion installs. A cached copy is only a hint. On other inventory failures, include the conditional companion installs in the plan and defer them until the inventory can be read. Do not read credential files, print tokens, or launch a sign-in. Only the origin push-access check may inspect the current repository.
2. Inspect only the `human-workflows.crosscheck` list in `~/.agent-workflows/config.yaml`, if it exists. Use the detected `reviewer-claude`, `reviewer-codex`, and `reviewer-agy` items to recommend one entry per installed CLI. New entries have only `cli` (one of `claude`, `codex`, `agy`) and `effort: high`. Show any existing entry beside its recommendation as already configured and keep it, including its model and effort, unless the user requests an edit. Keep existing entries for other CLIs. If the config cannot be parsed or has duplicate or invalid entries, flag it for correction and preserve the file until the user approves a well-defined fix. For no installed or usable reviewer, report what to install or correct and leave setup incomplete. The plugin reads a YAML mapping like this:

   ```yaml
   human-workflows:
     crosscheck:
       - cli: claude
         effort: high
   ```

3. Show one plan with each missing, outdated, incompatible, or waiting-for-sign-in item. Leave compatible items out of the action list. On Codex, list only the missing companion plugins and never reinstall one that is there. Give the exact commands, including handoffs, in each step's How, in dependency order. Include every installed maintained provider in the reinstall plan when installing or upgrading Archon, including Pi and providers whose CLI is off PATH. Include any newly detected onboarding providers. When planning an Archon install or upgrade, also plan to refresh the user-scope skill with `archon skill add "$HOME"` even if both copies already exist. If a server is running on the old release, include the manual restart in the handoff. Never uninstall a retired plugin, overwrite stock Archon, install beside a source build, or attempt a binary install on an unsupported target. For an old source build, tell the user to update the checkout.
4. Ask once to approve the whole plan. Allow the user to correct an existing reviewer entry as part of that approval. A decline or absent approval ends setup without installs or writes. There are no per-item opt-outs or confirmations. If checks already show everything ready, report that with no changes.

### Manual items in the plan

- Review pages and the Archon release installer require `curl` on PATH. When it is missing, put the detector’s manual command before the Archon release install or upgrade in the plan. Mark that operation and its dependent provider, forge, pack, and skill work as deferred until the user makes `curl` available. Use the OS-specific manual command if no supported package manager was detected. Setup never installs `curl` and stays incomplete while it is missing.
- Use the detected package manager's exact commands. If it cannot supply Node 22 or later, give an exact manual command for a user-managed Node 22 or later. For an available nvm, use `nvm install 22 && nvm use 22`. Otherwise give the commands to install the matching official Node 22 LTS binary and put its `bin` directory on PATH. The official directory is `https://nodejs.org/dist/latest-v22.x/`. Select a matching `node-v22.*-<platform>-<arch>.tar.gz` from `SHASUMS256.txt`, download it, verify its SHA-256, and unpack it to a user-writable directory. Fill in the archive name, destination, and PATH command in the plan.
- When there is no usable package manager, give the installation commands appropriate for the named OS and tools as manual handoffs. Do not install a package manager. Any install that needs `sudo`, including an elevated global npm install, is a manual item. Show the exact command. Use the detector’s npm item. If the selected Node package supplies npm, use that copy. If the manager packages npm separately, show its install command and combine the Node and npm packages into the same approved package-manager transaction when both are needed. Check global destinations for write access before a global npm install.
- For a protected destination for a fork release upgrade, give the installer command for the user's terminal. Upgrade the active fork binary in its current directory; do not shadow it with a second copy. Use the Codagent fork's release installer at `https://github.com/Codagent-AI/Archon/releases/latest/download/install.sh`. For a fresh install, prefer a user-writable bin directory on PATH. If a PATH change is needed, include the command to add the chosen bin directory to PATH.
- Give the exact sign-in commands for detected providers (`claude auth login` and `codex login` where applicable). For GitHub, give `export GH_TOKEN='<your GitHub token>'` or `export GITHUB_TOKEN='<your GitHub token>'`, using placeholders only, or `gh auth login --hostname github.com` if `gh` is installed. If the origin access probe fails, give its exact dry-run command (keep `--dry-run`) and the login or SSH key setup command appropriate to its origin. GitHub forge credentials and Git push access are separate checks. Ask the user to run the handoff commands themselves and rerun setup.
- For a retired `codagent@agent-skills`, show the inventory's exact remove command for the affected CLI. Wait for the user to remove it themselves. If an incompatibility or manual prerequisite affects later items, defer those dependent items and list them in the report.

## Apply the approved plan

Run only the applicable planned installs, in this order. Leave the `curl` handoff to the user even if the package manager can install it without elevation. Recheck a prerequisite as needed before relying on it. Run one install or write at a time, never several in parallel, and check that it succeeded before starting the next. Do not pipe its output through `head` or `tail`, which hides its exit status. Stop at the first failed install or write. An install that still leaves the wrong version on PATH has failed. Report the failure, completed items, and everything still to do. A rerun starts from a fresh check and skips work that succeeded.

1. Install system tools (`git`, `jq`, `cloc`, Node) through the detected package manager. Verify Node 22 or later and a working `npm --version` on PATH before the Node-based tool installs. If npm is a separate planned package, install it in this stage even when Node itself already meets the minimum.
2. Install or upgrade `openspec` and `acpx` with the detector’s npm commands. If npm was missing or could not report its global prefix at planning time, include the conditional prefix selection in the approved plan and rerun the detector once npm works. Before each install, verify that the selected prefix’s bin directory is on PATH and that the bin and package destinations are writable. If the default bin directory is off PATH, use the planned command with `npm_config_prefix="$HOME/.local"` when its bin directory is already on PATH and the destinations are writable. Set the prefix for that command only. For a manual PATH handoff, tell the user to add the bin directory to the startup file for their shell, run the planned install, and start the coding CLI from a new terminal before rerunning setup. Leave the tool pending until its executable is on PATH.
3. Before a planned Archon release install or upgrade, check that `curl` is on PATH. If it is missing, skip the installer, leave the refresh marker untouched, and defer steps 4–7 that depend on this install or upgrade. Continue with the approved independent steps, including the Codex companions and reviewer configuration. List the deferred work in the incomplete report so it can resume on a rerun. A compatible Archon installation can still be used for work that does not require `curl`.

   After approval and once `curl` is available, record the pending skill refresh before running the installer with `mkdir -p "$HOME/.agent-workflows" && touch "$HOME/.agent-workflows/archon-cli-refresh-pending"`. Include this step in a manual install handoff as well. Download the installer to a temporary file, run it only if the download succeeded, and remove the temporary file afterward. Run `VERSION=latest INSTALL_DIR="<chosen directory>" bash "<temporary installer file>" --providers ""`. The explicit empty provider selection skips the installer's interactive provider question and leaves provider installation to step 4. Use the same arguments for a manual install handoff. Verify the binary on PATH with `ARCHON_TELEMETRY_DISABLED=1 archon version --json`. A compatible source build stays in place and is reported as a source build.
4. Add the planned providers with `archon provider add <provider>`, one command per provider. After a binary install or upgrade, refresh the receipt inventory. Re-add every installed maintained provider, including Pi and providers whose CLI is off PATH, along with any newly detected onboarding providers. On a rerun the receipt for each successful reinstall is already at the running release tag, so resume at the first still pending. A compatible source build supplies its maintained providers from the checkout.
5. For a release binary, use the detector’s command for the GitHub forge. Use `archon plugin update <fork-forge-id>@v<archon-version>` when a receipt for that fork ID already exists, or `archon plugin add <fork-forge-id>@v<archon-version>` when it does not, including when only an upstream receipt exists. Use the running binary’s version after step 3. Archon replaces the upstream forge in place. A source build supplies its forge from the checkout.
6. Use the detector’s pack command. It uses the installed setup plugin’s version from its bundled manifest. Use `archon plugin add <pack-id>@v<plugin-version>` for a missing receipt or `archon plugin update <pack-id>@v<plugin-version>` for an existing mismatched or broken receipt.
7. Run `archon skill add "$HOME"` if the user-scope `archon-cli` skill is missing or a refresh is planned or pending. After that command succeeds, remove `$HOME/.agent-workflows/archon-cli-refresh-pending` if it exists. Keep it after any failure or interruption so the next run still plans the refresh. Do not install the skill into the current repository.
8. On Codex, install the missing companion plugins using the planned `codex plugin add <name>@agent-workflows` commands. If the initial inventory could not be parsed without jq or Node, recheck after installing those prerequisites. Claude Code receives both through the marketplace dependencies.
9. Write only the approved reviewer list under `human-workflows.crosscheck` in `~/.agent-workflows/config.yaml`, creating the directory or mapping if needed. Preserve the rest of the existing file. Use a targeted edit of the YAML list and replace the file only after confirming the result is valid YAML and preserves the other keys. Skip the write if the list is already correct.

## Report

Recheck using the detector and the reviewer list. Any unresolved `missing`, `outdated`, `incompatible`, or `needs-signin` item makes the result **incomplete**, including a retired `codagent@agent-skills` installation. Say **ready** only if every required tool is usable at its minimum version, the correct Archon runs, its applicable providers and forge are available, the matching pack and required skills and plugins are installed, the reviewer list is configured, all required sign-ins are satisfied, and no server restart remains. Otherwise say **incomplete** and list each remaining item with the command or action to resolve it. Identify an accepted source build in either report. Name any providers re-added from an earlier Archon install.

In Codex, if companions were installed or the plugin list timed out, tell the user to start a new Codex session. Stay incomplete while Codex registrations are unverified and ask the user to rerun setup in the new session. Confirm a cache-only retired plugin is still registered before recommending removal. If a running server needs a restart after an upgrade, leave it running and tell the user to restart it through the `codagent-archon:serve` skill. Setup never starts or stops a server, installs Bun or `gh`, runs the Archon setup wizard, or asks about telemetry.
