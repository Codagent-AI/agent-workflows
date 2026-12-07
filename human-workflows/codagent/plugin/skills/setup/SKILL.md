---
name: setup
description: Check this machine and install or configure the prerequisites for defining, implementing, and reviewing changes with Codagent. Run when getting started or when a prerequisite is missing.
---

# Set up Codagent

## Check and plan

1. Run `sh <this skill's folder>/check.sh <claude|codex|other>` in the directory where the user invoked setup. Use `claude` in Claude Code and `codex` in Codex. The script and minimum version file are bundled next to this skill. Detection needs neither Node nor jq. Treat a failed inventory check as an item to resolve and never make changes while checking. Do not read credential files, print tokens, or launch a sign-in. Only the origin push-access check may inspect the current repository.
2. Inspect only the `human-workflows.crosscheck` list in `~/.agent-workflows/config.yaml`, if it exists. Use the detected `reviewer-claude`, `reviewer-codex`, and `reviewer-agy` items to recommend one entry per installed CLI. New entries have only `cli` (one of `claude`, `codex`, `agy`) and `effort: high`. Show any existing entry beside its recommendation as already configured and keep it, including its model and effort, unless the user requests an edit. Keep existing entries for other CLIs. If the config cannot be parsed or has duplicate or invalid entries, flag it for correction and preserve the file until the user approves a well-defined fix. For no installed or usable reviewer, report what to install or correct and leave setup incomplete. The plugin reads a YAML mapping like this:

   ```yaml
   human-workflows:
     crosscheck:
       - cli: claude
         effort: high
   ```

3. Show one plan with each missing, outdated, incompatible, or waiting-for-sign-in item. Leave compatible items out of the action list. List both companion plugins when either is missing on Codex and mark the already-installed one as satisfied, with no reinstall. Include the exact commands, including handoffs, in dependency order. Include provider reinstalls when installing or upgrading Archon, even if a receipt is already present. If a server is running on the old release, include the manual restart in the handoff. Never uninstall a retired plugin, overwrite stock Archon, install beside a source build, or attempt a binary install on an unsupported target. For an old source build, tell the user to update the checkout.
4. In that same message, explain that the crosscheck gives an independent review of a change or approach. It reads the work without editing it. When another coding CLI is configured and available it runs there, using the user's own login.
5. Ask once to approve the whole plan. Allow the user to correct an existing reviewer entry as part of that approval. A decline or absent approval ends setup without installs or writes. There are no per-item opt-outs or confirmations. If checks already show everything ready, report that with no changes.

### Manual items in the plan

- Use the detected package manager's exact commands. If it cannot supply Node 22 or later, give an exact manual command for a user-managed Node 22 or later. For an available nvm, use `nvm install 22 && nvm use 22`. Otherwise give the commands to install the matching official Node 22 LTS binary and put its `bin` directory on PATH. The official directory is `https://nodejs.org/dist/latest-v22.x/`. Select a matching `node-v22.*-<platform>-<arch>.tar.gz` from `SHASUMS256.txt`, download it, verify its SHA-256, and unpack it to a user-writable directory. Fill in the archive name, destination, and PATH command in the plan.
- When there is no usable package manager, give the installation commands appropriate for the named OS and tools as manual handoffs. Do not install a package manager. Any install that needs `sudo`, including an elevated global npm install, is a manual item. Show the exact command. If npm only becomes available after Node is installed, include the manual command in the plan as a conditional handoff and check its global destinations for write access before attempting a global install.
- For a protected destination for a fork release upgrade, give the installer command for the user's terminal. Upgrade the active fork binary in its current directory; do not shadow it with a second copy. Use the Codagent fork's release installer at `https://github.com/Codagent-AI/Archon/releases/latest/download/install.sh`. For a fresh install, prefer a user-writable bin directory on PATH. If a PATH change is needed, include the command to add the chosen bin directory to PATH.
- Give the exact sign-in commands for detected providers (`claude auth login` and `codex login` where applicable). For GitHub, give `export GH_TOKEN='<your GitHub token>'` or `export GITHUB_TOKEN='<your GitHub token>'`, using placeholders only, or `gh auth login --hostname github.com` if `gh` is installed. If a repository's dry-run push fails, give its exact dry-run command and the login or SSH key setup command appropriate to its origin. GitHub forge credentials and Git push access are separate checks. Ask the user to run the handoff commands themselves and rerun setup.
- For a retired `codagent@agent-skills`, show the inventory's exact remove command for the affected CLI. Wait for the user to remove it themselves. If an incompatibility or manual prerequisite affects later items, defer those dependent items and list them in the report.

## Apply the approved plan

Run only the applicable planned installs, in this order. Recheck a prerequisite as needed before relying on it. Stop at the first failed install or write. An install that still leaves the wrong version on PATH has failed. Report the failure, completed items, and everything still to do. A rerun starts from a fresh check and skips work that succeeded.

1. Install system tools (`git`, `jq`, `cloc`, Node) through the detected package manager. Use Node 22 or later and verify the version on PATH before using npm.
2. Install or upgrade `openspec` with `npm install -g @fission-ai/openspec@latest` and `acpx` with `npm install -g acpx@latest` for items planned for automatic install. Check the global prefix, its bin directory, and package destination for write access as the current user. Leave the exact elevated command to the user when needed.
3. Install or upgrade the fork's Archon release binary when planned. Download the installer to a temporary file, run it only if the download succeeded, and remove the temporary file afterward. Run `VERSION=latest INSTALL_DIR="<chosen directory>" bash "<temporary installer file>" --providers ""`. The explicit empty provider selection skips the installer's interactive provider question and leaves provider installation to step 4. Use the same arguments for a manual install handoff. Verify the binary on PATH with `ARCHON_TELEMETRY_DISABLED=1 archon version --json`. A compatible source build stays in place and is reported as a source build.
4. Add the planned providers with `archon provider add <provider>`, one command per provider. Re-add all applicable providers after a binary install or upgrade, starting with the first that fails on a later rerun. A compatible source build supplies its maintained providers from the checkout.
5. For a release binary, install or upgrade the GitHub forge with `archon plugin add Codagent-AI/Archon/plugins/forge-github@v<archon-version>`, using the running binary's version from step 3 or the check. Archon replaces the corresponding upstream forge plugin in place. A source build supplies the forge plugin from the checkout.
6. Install the versioned pack with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<plugin-version>`. Read the plugin version from the bundled manifest two directories above this skill, and fill in the tag. Use that same tag for a missing or mismatched pack.
7. Install `archon-cli` at user scope with `archon skill add "$HOME"`. Do not install it into the current repository.
8. On Codex, install the missing companion plugins using the planned `codex plugin add <name>@agent-workflows` commands. Claude Code receives both through the marketplace dependencies.
9. Write only the approved reviewer list under `human-workflows.crosscheck` in `~/.agent-workflows/config.yaml`, creating the directory or mapping if needed. Preserve the rest of the existing file. Use a targeted edit of the YAML list and replace the file only after confirming the result is valid YAML and preserves the other keys. Skip the write if the list is already correct.

## Report

Recheck using the detector and the reviewer list. Say **ready** only if every required tool is usable at its minimum version, the correct Archon runs, its applicable providers and forge are available, the matching pack and required skills and plugins are installed, the reviewer list is configured, all required sign-ins are satisfied, and no server restart remains. Otherwise say **incomplete** and list each remaining item with the command or action to resolve it. Identify an accepted source build in either report.

If Codex companions were installed, tell the user to start a new Codex session. If a running server needs a restart after an upgrade, leave it running and tell the user to restart it through the `codagent-archon:serve` skill. Setup never starts or stops a server, installs Bun or `gh`, runs the Archon setup wizard, or asks about telemetry.
