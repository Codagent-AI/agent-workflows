---
name: setup
description: Check this machine and install or configure the prerequisites for defining, implementing, and reviewing changes with Codagent. Run when getting started or when a prerequisite is missing.
---

# Set up Codagent

## How to show the plan

Show the user one plan and nothing before it: no summary of the checks, no list of what is missing, and no separate explanation of the crosscheck. Open with one line saying the steps run one at a time and stop at the first failure. The user knows common tools such as git and npm, but probably not Archon, acpx or Codagent. Leave out anything already fine and anything that does not need to happen, such as a plugin with nothing to remove, a server with nothing to restart, plugins only another CLI needs, or providers an earlier Archon install may have kept. Do not describe the checks, their timeouts or retries. Present installation and configuration as the two parts of that plan when both are needed.

### Part 1 of 2: what will be installed

Open with “The steps run one at a time and stop at the first failure.”

Use a table with one row per installation or prerequisite step and the columns Step, What, Why and How.

- **Step:** a number and what is being done, starting with a verb such as Install, Upgrade, Add, Connect, Remove or Sign in. The verb carries the item's state, so add no state such as "not installed".
- **What:** what the item is. For a well-known tool, only its name. For anything else, say what it actually is.
- **Why:** what Codagent uses it for, in one short sentence.
- **How:** the command setup will run, or the one the user must run, and where it installs. Leave out bookkeeping such as the refresh marker and version checks.

Give Archon's providers, GitHub connection, pack and skill their own rows after Archon. When both parts propose changes, close part 1 with this wording:

> Approving part 1 doesn't install anything yet. Next I'll show you part 2, the configuration. Once you approve both parts, I'll carry out part 1 and then part 2.
>
> Do you approve part 1?

| Item | What | Why |
| --- | --- | --- |
| git | git | Codagent works on branches of your repository. |
| jq | jq, a command-line JSON tool. | The workflows use it to read Archon's output. |
| cloc | cloc, a line counter. | Counts the changed lines for a pull request's size. |
| curl | curl | The Archon installer and review pages need it. |
| Node and npm | Node 22 or later, with npm. | Runs the define plugin and installs openspec and acpx. |
| openspec | The OpenSpec command-line tool, which keeps each change's proposal, specs, design and tasks as files in the repository. | Defining a change writes and checks those files. |
| acpx | A command-line tool that starts a coding agent, such as Claude Code or Codex, and talks to it over the Agent Client Protocol. | The crosscheck runs through it: a second coding agent reviews the spec before you build, without editing it, using your own login. The crosscheck can use another installed coding CLI when it is on the reviewer list. |
| Archon | An open-source engine that runs coding agents through multi-step workflows, each run on its own branch in a separate worktree. This is Codagent's build of it. | It runs the Codagent workflow that builds a change, tests it and opens its pull request. |
| Archon providers | Archon plugins that let it use Claude Code or Codex as the agent in each workflow step. | The workflow's steps are done by these agents, signed in as you. |
| GitHub connection | Archon's GitHub plugin. | Lets Archon push branches and open and update pull requests. |
| Codagent workflow pack | The Codagent workflows, packaged for Archon. | They are what Archon runs when you implement a change. |
| archon-cli skill | A skill that teaches Claude Code and Codex the Archon commands. | Lets your coding agent start, watch and answer Archon runs for you. |
| Claude Code or Codex sign-in | Your login for that CLI. Claude Code also accepts a token in its user settings. | Archon's agents and the crosscheck run with it. |
| GitHub credential | A GitHub token or `gh` login. | Lets Archon open pull requests. |
| Push access | Write access to this repository's `origin`. | Runs push their branches there. |
| Codex plugins | The define and implement plugins for Codex. | Give Codex the skills to define and implement changes. |
| `codagent@codagent` or `codagent@agent-skills` | An old, retired plugin with the same name. | It conflicts with this one, and you remove it yourself. |
| Server restart | The Archon server, still running the old release. | It runs the old code until you restart it. |

### Part 2 of 2: configuration

If both parts are shown, show this after the user approves part 1. Use the following wording for each applicable section and adapt the proposed entries and notes to the machine.

#### Crosscheck reviewers

- **What:** The list of coding agents the crosscheck uses, kept in `~/.agent-workflows/config.yaml`. A crosscheck reads the spec and never edits it.
- **Why:** Each agent on the list reviews the spec before you build, using your own login. With another vendor's agent on the list, a spec written in one CLI is reviewed by the other.
- **How:** I'll add these entries to the file:

Show the proposed entries as YAML. Include the other-vendor sentence when the list has another vendor's agent.

#### Role bindings

- **What:** the model that each role in the Archon factory workflows runs on. There are four roles:
  - the implementor builds the change and fixes what the reviews and tests find;
  - the reviewer checks the work against the change's definition and reviews the code;
  - the tester tests the change as a user would;
  - the lead reviews the review page before it is shown to you.
- **Why:** a role with no binding falls back to a default model without telling you.

When there are no proposed bindings and the section only gives manual commands, use this How and show each affected role's command:

> **How:** Run the command shown for each role to bind it yourself.

When there are proposed bindings, use this How for the roles in the recommendation list. Show manual commands separately for any roles left unbound.

> **How:** for each role I'll run `archon ai alias set <role> <provider> <model> --effort <effort> --scope install`, which saves the binding in `~/.archon/config.yaml`.

Show the recommendation list and its notes only when there are proposed bindings. Use this format and fill in the actual provider, model and effort for each proposal.

> Here's what I recommend:
>
> - `@implementor`: Codex, `gpt-6.2-sol`, effort medium
> - `@reviewer`: Claude Code, `sonnet`, effort high
> - `@tester`: Codex, `gpt-6-luna`, effort medium
> - `@lead`: Claude Code, `opus`, effort high

With the mixed bindings above, say “With these bindings, code written by Codex is reviewed by Claude.” Include the applicable notes below the list. When the same-vendor note applies and only Claude Code is installed, use “Only Claude Code is installed, so the same vendor builds, reviews and tests the work.” When the same-vendor note applies after the user rules out Codex, use “Without Codex, the same vendor builds, reviews and tests the work.”

For Pi on a release binary, use:

> You also have Pi installed, so any role can run on it instead. To use Pi, add Archon's Pi provider with `archon provider add pi`, then bind the role with `archon ai alias set <role> pi <vendor>/<model> --effort <effort> --scope install`.

For Pi on a source build, use:

> You also have Pi installed, so any role can run on it instead. Bind the role with `archon ai alias set <role> pi <vendor>/<model> --effort <effort> --scope install`.

For the recommended bindings, say:

> You can change any of these before you approve, for example a different model or provider for a role; just tell me and I'll update the plan. You can also change a binding later with the same `archon ai alias set` command.

Omit sections with neither proposed changes nor a role binding handoff. Show the Role bindings section when a role needs a manual bind command, even if setup cannot recommend any binding. If binding facts are unknown, show the reason in place of the role bindings section and say setup will leave bindings alone. When both parts propose changes, close part 2 with this wording:

> Do you approve part 2? Once you do, I'll carry out part 1 and then part 2.

#### Only one part

When only one part has changes, show that part alone as “What will be installed” or “Configuration”. Ask once whether the user approves it and apply it on approval. Leave out “of 2”, any mention of another part, and the two-part closing, including the statement that approving makes no changes.

If configuration has only role binding notices, show the notices under “Configuration” after any installation approval and before applying installs or reporting. The notices require no approval.

## Check and plan

1. Run `sh <this skill's folder>/check.sh <claude|codex|other>` in the directory where the user invoked setup. Use `claude` in Claude Code and `codex` in Codex. The script and minimum version file are bundled next to this skill. Detection needs neither Node nor jq. Treat a failed inventory check as an item to resolve and never make changes while checking. For a Codex list timeout, use the explicitly marked cache results to plan missing companion installs. A cached copy is only a hint. On other inventory failures, include the conditional companion installs in the plan and defer them until the inventory can be read. Do not read credential files, print tokens, or launch a sign-in. Only the origin push-access check may inspect the current repository.
2. Inspect only the `human-workflows.crosscheck` list in `~/.agent-workflows/config.yaml`, if it exists. Use the detected `reviewer-claude`, `reviewer-codex`, and `reviewer-agy` items to recommend one entry per installed CLI. New entries have only `cli` (one of `claude`, `codex`, `agy`) and `effort: high`. Show any existing entry beside its recommendation as already configured and keep it, including its model and effort, unless the user requests an edit. Keep existing entries for other CLIs. If the config cannot be parsed or has duplicate or invalid entries, flag it for correction and preserve the file until the user approves a well-defined fix. For no installed or usable reviewer, report what to install or correct and leave setup incomplete. The plugin reads a YAML mapping like this:

   ```yaml
   human-workflows:
     crosscheck:
       - cli: claude
         effort: high
   ```

3. Build part 1 from applicable missing, outdated, incompatible and sign-in items. Leave role facts, role read errors, Codex model facts and `pi-cli` out of this table. Give the exact commands in dependency order, including handoffs. On Codex, list only missing companions. When installing or upgrading Archon, plan to reinstall all maintained providers it already had, including Pi and those whose CLI is off PATH, along with newly detected onboarding providers. Plan `archon skill add "$HOME"` even if both skill copies exist. Include a manual restart for a server on the old release. Leave stock Archon and source builds in place, give checkout update instructions for an old source build, and leave unsupported binary targets and retired plugin removal to the user.
4. Read the bundled `role-recommendations` file and the role, Codex model, Pi and installed CLI facts for part 2. Follow the recommendation rules below. Include the crosscheck section only if there is reviewer work.
5. Ask for approval as described above. An explicit decline or absent approval for any required part ends setup with no installs or writes. Report the remaining work from the planning facts. If both parts propose changes, approval of part 1 only reveals part 2. Apply only after all required approvals, with no further confirmations or per-item opt-outs. If there are no changes to approve, show any configuration notices before reporting the result of the checks.

### Recommend bindings

- In table order, recommend a binding for each unbound or unchecked role. Keep roles with existing bindings, including a role marked incompatible because its provider is missing. Leave them out of part 2 and preserve their model and effort without checking whether the model is still offered. If the binding inventory is incompatible, make no role recommendations or writes and report the reason.
- Choose the role's preferred CLI when installed, otherwise use the other CLI at the same size and effort. For Claude use the table's model name. For Codex use the newest slug from the `codex-model-<line>` fact for that size. When the catalog is unchecked because jq and Node are both absent, propose the line and select its newest model at apply time after a parser becomes available.
- When the selected line is absent, the catalog is unreadable, or neither CLI is installed, say in part 2 why no model could be picked and give the install-scope alias command to bind each affected role by hand. Leave it unbound and report setup incomplete. A missing line does not trigger a switch to the other CLI.
- When proposing bindings, explain that the user can change them now or later. Give the alias set command, with `--scope user` for a role decided by a user binding and `--scope install` otherwise. If all four roles, kept and proposed together, use one CLI, tell the user that the same vendor builds, reviews and tests the work.
- When `pi-cli` is present, offer Pi as an option in a part 2 that proposes bindings. Any role can use `archon ai alias set <role> pi <vendor>/<model> --effort <effort> --scope install`. For a current or planned release binary, first give `archon provider add pi`. A source build supplies Pi. Recommend only Claude or Codex by default.
- Before part 2 is approved, accept revisions in the user's own words and show the revised part 2 for approval. For example, if they exclude Codex, apply the same-size Claude defaults to eligible roles. Honor an explicitly named model, provider or effort and keep unrelated choices. For an edited binding that needs a maintained provider on a release binary, add the provider command to the role section's How before the binding. A source build supplies the maintained providers. For another provider the user must install, explain that prerequisite. Allow corrections to the reviewer list in part 2 as well.

### Manual items in the plan

- Review pages and the Archon release installer require `curl` on PATH. When it is missing, put the detector’s manual command before the Archon release install or upgrade in the plan. Mark that operation and its dependent provider, forge, pack, and skill work as deferred until the user makes `curl` available. Use the OS-specific manual command if no supported package manager was detected. Setup never installs `curl` and stays incomplete while it is missing.
- Use the detected package manager's exact commands. If it cannot supply Node 22 or later, give an exact manual command for a user-managed Node 22 or later. For an available nvm, use `nvm install 22 && nvm use 22`. Otherwise give the commands to install the matching official Node 22 LTS binary and put its `bin` directory on PATH. The official directory is `https://nodejs.org/dist/latest-v22.x/`. Select a matching `node-v22.*-<platform>-<arch>.tar.gz` from `SHASUMS256.txt`, download it, verify its SHA-256, and unpack it to a user-writable directory. Fill in the archive name, destination, and PATH command in the plan.
- When there is no usable package manager, give the installation commands appropriate for the named OS and tools as manual handoffs. Do not install a package manager. Any install that needs `sudo`, including an elevated global npm install, is a manual item. Show the exact command. Use the detector’s npm item. If the selected Node package supplies npm, use that copy. If the manager packages npm separately, show its install command and combine the Node and npm packages into the same approved package-manager transaction when both are needed. Check global destinations for write access before a global npm install.
- For a protected destination for a fork release upgrade, give the installer command for the user's terminal. Upgrade the active fork binary in its current directory; do not shadow it with a second copy. Use the Codagent fork's release installer at `https://github.com/Codagent-AI/Archon/releases/latest/download/install.sh`. For a fresh install, prefer a user-writable bin directory on PATH. If a PATH change is needed, include the command to add the chosen bin directory to PATH.
- Use the Claude sign-in handoffs below for part 1 and the report. Give `codex login` where applicable. For GitHub, give `export GH_TOKEN='<your GitHub token>'` or `export GITHUB_TOKEN='<your GitHub token>'`, using placeholders only, or `gh auth login --hostname github.com` if `gh` is installed. If the origin access probe fails, give its exact dry-run command (keep `--dry-run`) and the login or SSH key setup command appropriate to its origin. GitHub forge credentials and Git push access are separate checks. Ask the user to do the handoffs themselves and rerun setup.
- For a retired `codagent@codagent` or `codagent@agent-skills`, show the inventory's exact remove command for the affected CLI. Wait for the user to remove it themselves. If an incompatibility or manual prerequisite affects later items, defer those dependent items and list them in the report.

### Claude sign-in handoffs

When `claude-login` is `needs-signin`, show a **Claude Code sign-in** section in both the plan and the report. In a plan with an installation table, point the sign-in row to this section and put the section immediately after the table, before the approval question. Include every instruction below in both places:

- Offer `claude auth login`, or tell the user to run `claude setup-token` and merge the following entries under `env` in the user settings file named by the detector. Show the snippet with the placeholder intact.
- Tell the user to keep their other settings, set the file's mode to `600`, keep it out of dotfile sync, and start a new session. To return to `claude auth login`, remove the two entries.
- Say to the user: “An exported token is insufficient because Claude Code withholds it from child processes and the crosscheck's Codex MCP registration does not forward it.”
- Explain that the acpx opt-in makes Claude reviewers load the user's own Claude settings, including plugins and hooks that acpx normally leaves out.

```json
{
  "env": {
    "CLAUDE_CODE_OAUTH_TOKEN": "<your Claude Code token>",
    "ACPX_CLAUDE_INCLUDE_USER_SETTINGS": "1"
  }
}
```

On Codex, if the crosscheck has a Claude reviewer, also tell the user to export `ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1` in the shell that starts Codex, because Codex does not read the Claude settings file.

Count `claude-crosscheck-login` only when the crosscheck has a Claude reviewer. For part 1, use the configured reviewer list and the list recommended for part 2 to identify whether Claude is configured or planned. In the report, use the resulting list after applying, or the configured list if the user declined. Apply the same list rules to the Codex note above.

If the crosscheck item counts and is `needs-signin`, give the detector's fix under the heading **Pending Claude crosscheck sign-in** in the plan and report. This item makes the report incomplete. If the fix places the token in the file, show the token entry with a placeholder and repeat the merge, mode, dotfile sync, and new-session instructions. Say why an exported token is insufficient, using the sentence above. For an opt-in fix in the file or the shell, include the user-settings trade-off. Put both fixes under the one heading when both are needed. Setup never opens or writes the Claude settings file for these handoffs.

## Apply the approved plan

Run the applicable part 1 actions in steps 1–8, then the applicable part 2 actions in steps 9–10. Leave the `curl` handoff to the user even if the package manager can install it without elevation. Recheck a prerequisite as needed before relying on it. Run one install or write at a time, never as parallel tool calls, and check that it succeeded before starting the next. Commands that look independent can write the same file: each `archon ai alias set` rewrites `~/.archon/config.yaml`, and run at once they drop each other's changes or leave the file broken, while each reports success. Do not pipe its output through `head` or `tail`, which hides its exit status. Stop at the first failed install or write. An install that still leaves the wrong version on PATH has failed. Report the failure, completed items, and everything still to do. A rerun starts from a fresh check and skips work that succeeded.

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

10. For approved role bindings, run `sh <this skill's folder>/check.sh <cli> roles` just before writing. Keep stdout and stderr. This rechecks both scopes, including user-only bindings when the Archon home config does not exist.
    - If Archon is not `ok`, `role-bindings` is incompatible, or any approved role is still unchecked, write no role bindings. Mark the bindings deferred and report the blocker.
    - Skip every role that is now bound and report it as kept, including a role with a missing provider. Resolve any approved Codex line from the fresh model facts. If a line has no usable model, leave that role unbound, report why and give its manual command. Continue with the other approved roles.
    - If the recheck reports `archon-plugins incompatible` on stderr, report incomplete and explain that provider status could not be checked. On a release binary, defer provider adds and any remaining approved bindings for Claude, Codex or Pi. Keep previously bound roles intact and leave their provider status unverified. A source build supplies those providers.
    - Add any approved maintained providers still needed by the remaining edited bindings, before their alias writes. Apply the approved bindings in table order as one shell command: the `archon ai alias set <role> <provider> <model> --effort <effort> --scope install` commands joined with `&&`, never as separate tool calls. Let Archon write its home config. The chain stops at the first failure, and each write that succeeded printed `✓ Set alias '<role>'`. On failure, name the first role without that line, give its bind command and report incomplete.

## Report

Recheck using the detector and the reviewer list. Ignore Codex model and Pi CLI facts when deciding readiness. Any other unresolved `missing`, `outdated`, `incompatible`, or `needs-signin` item makes the result **incomplete**, including a retired `codagent@codagent` or `codagent@agent-skills` installation. Say **ready** only if every required tool is usable at its minimum version, the correct Archon runs, its applicable providers and forge are available, the matching pack and required skills and plugins are installed, the reviewer list is configured, all required sign-ins are satisfied, no server restart remains, and every role is bound with an `ok` fact. Otherwise say **incomplete** and list each remaining item with the command or action to resolve it. Identify an accepted source build in either report. Name any providers re-added from an earlier Archon install.

List the four roles in table order, showing provider, model and effort for each bound role and marking it written or kept. Identify unbound, deferred or unreadable roles and give the applicable reason. Give the manual bind command for an unbound role, and always give the command to change a binding, using `--scope user` where user preferences decide the role and `--scope install` otherwise. Flag any kept Claude, Codex or Pi binding whose provider is still missing and give `archon provider add <provider>`. Keep setup incomplete until the provider is added. If `pi-cli` is present, give the same Pi option and commands as in the plan even if no roles were written.

In Codex, if companions were installed or the plugin list timed out, tell the user to start a new Codex session. Stay incomplete while Codex registrations are unverified and ask the user to rerun setup in the new session. Confirm a cache-only retired plugin is still registered before recommending removal. If a running server needs a restart after an upgrade, leave it running and tell the user to restart it through the `codagent-archon:serve` skill. Setup never starts or stops a server, installs Bun or `gh`, runs the Archon setup wizard, or asks about telemetry.
