# Proposal

## Why

A new user needs about a dozen manual steps, spread over several docs, before a first change runs. Nothing we ship checks the machine, and nothing keeps `archon serve` running, so an answered run can wait forever. Onboarding is the last piece before the first release, and the docs and quickstart now need install commands that are as short as possible.

## What Changes

This change is for the human-workflows plugins: a new plugin, one new skill in an existing plugin, and a change to one existing skill.

- **A new plugin, `codagent`**, in `human-workflows/codagent/plugin`. It is the one install a new user runs. On Claude Code its `plugin.json` lists `define-openspec-change` and `codagent-archon` as dependencies, so installing it installs both. Codex has no plugin dependencies, so there its `setup` skill installs the other two and tells the user to start a new Codex session.
- **A `setup` skill in `codagent`.** It checks the machine, shows one list of everything to install or configure, takes one approval of the whole plan, then carries it out. It never prompts item by item and has no opt-outs. The plan covers:
  - tools: `git`, Node 22, `jq`, `openspec`, `acpx` and `cloc`. Not `gh`: it is optional;
  - Archon, as the fork's pre-built binary at or above a minimum version, the fork's GitHub forge plugin, and the providers for the installed CLIs;
  - the crosscheck reviewer entries, one for each installed CLI among `claude`, `codex` and `agy`, written by `setup` itself in the format the define plugin reads;
  - the `archon-cli` skill, installed at user scope, so `setup` works from any directory;
  - the pack, installed by version.
- **What setup can't do for the user.** Sign-ins need the user: each provider's login, and a GitHub credential for the forge plugin (`GH_TOKEN`, `GITHUB_TOKEN`, or a `gh` login if the user has `gh`). The plan lists them with the exact commands. `setup` reports "incomplete" until they are done, and a re-run checks them.
- **Present and compatible, not just present.** `setup` checks minimum versions and that Archon is the fork and not stock Archon. Outdated items go in the plan as upgrades, and an Archon upgrade adds the providers again. A server already running when Archon is upgraded is left for the person to restart. An install `setup` can't safely replace is flagged and never overwritten: a stock Archon, the retired `codagent@agent-skills` plugin, which shares this plugin's name, and an Archon built from source (it runs through a wrapper on `PATH`). A source build at or above the minimum version is accepted. An older one is a blocker, and the report tells the person to update their checkout.
- **Platforms with a release binary.** The fork's releases have binaries for macOS and Linux only. Where there is none, `setup` reports Archon as a blocker and names the platform.
- **A plain explanation of the crosscheck**, in the same message as the plan, for a user who has never heard of it.
- **No telemetry question.** The fork's release sends no usage events by default, so there is nothing to opt out of. `setup` runs Archon's version check with telemetry switched off, so even a stock Archon sends nothing during the checks.
- **Safe to re-run.** A re-run finds nothing missing and changes nothing. `setup` starts no server. The first run that waits at a review page does, through `serve`.
- **A `serve` skill in `codagent-archon`.** It checks whether `archon serve` is running for the user's Archon home, reuses a healthy server, starts it detached if none is running, and stops it only when the user asks. A server stays up after the session that started it ends. Before it stops one, it names any active or paused runs.
- **`implement-on-archon` uses `serve`.** When a run will wait at a review page, the skill uses `serve` before it launches, before it gives a page address, when it resumes a watch, and when an answer is not continued. It never stops a server. Its stale lines about `archon setup` and `bun` are corrected, and a watch restarted after `serve` gets a fresh window before it warns about an answer nothing continues.
- **The define plugin's own `setup` skill is removed.** It was the first version of onboarding, and `codagent:setup` replaces it. A refusal for a missing reviewer config or acpx now tells the user to install `codagent` and run its `setup` skill, with the install command, instead of naming the removed skill. The define plugin stays installable alone and does not depend on `codagent`.
- **Define no longer requires `gh`.** When a define finishes on a branch, it pushes, then opens the pull request if `gh` is installed and signed in. Without `gh`, or if it fails, the branch stays pushed and the result tells the user to open the pull request themselves. The default branch is read from `git` alone when it can be.
- **Install docs.** The README and quickstart give the same install commands as codagent.dev's install box, in its three parts (Paul, December 7):
  - Claude Code: `/plugin install codagent --marketplace Codagent-AI/agent-workflows`, then `/codagent:setup`.
  - Codex: `codex plugin marketplace add Codagent-AI/agent-workflows`, `codex plugin add codagent@agent-workflows`, then `$codagent:setup`.
  - Other agents: install the three plugins from their folders with the agent's own installer, then run the `setup` skill. Only Claude Code and Codex are tested.
- **The new plugin joins the version sync.** The release process has landed, and its sync script lists each plugin folder by hand, so this change adds `human-workflows/codagent` to that list.

## Capabilities

### New Capabilities
- `codagent-setup`: what the `codagent` plugin installs and what its `setup` skill detects, plans, approves once, installs and reports, including compatibility checks, the sign-in handoff, the crosscheck explanation and the reviewer entries.
- `archon-serve`: how the `serve` skill checks, reuses, starts and stops `archon serve`, and how long a server lives.

### Modified Capabilities
- `plugin-packaging`: the marketplace lists a third plugin, `codagent`, on both CLIs. The define plugin no longer ships a `setup` skill, so its four requirements are removed and the bundled-files requirement drops it.
- `define-finish`: the pull request is optional, and the default branch no longer depends on `gh`.
- `crosscheck-review`: a refusal for the config or acpx names `codagent:setup` and its install command.
- `change-launch`: a launch that will wait at a review page makes sure `archon serve` is running, through the `serve` skill.
- `review-response`: the review page address, a resumed watch and an answer that nothing continues each make sure the server runs, through the `serve` skill.

## High-Level Approach

- **One plugin for onboarding.** `codagent` holds only the dependency list and the `setup` skill. The define and Archon plugins keep their own skills, so each can still be installed alone. The define plugin's `setup` skill is removed, and `codagent:setup` writes the same reviewer config format itself, so it never depends on a skill that is not loaded yet.
- **Check, plan, approve once, install.** `setup` runs read-only checks first and builds one plan with the crosscheck explanation. Where the machine's package manager cannot supply a required version, the plan hands over an exact command. After one approval it installs in dependency order. Required sign-ins are handed to the user and checked on the next run.
- **Pre-built Archon, with a minimum version.** `setup` installs the fork's pre-built binary when Archon is missing or below a minimum version, not a source checkout. The pack's script steps run on the binary's own Bun, through the fork's "feat: run script steps on the binary's own bun", so `setup` installs no `bun`. The minimum starts at `0.18.0+codagent.1`, the fork's first release, which includes that change.
- **`serve` is shared.** `implement-on-archon` calls the `serve` skill, so there is one procedure. The change also amends `human-workflows/archon/AGENTS.md`, which limits a skill there to what is specific to the pack, to allow `serve`, because the review page needs the server.
- **Claude Code and Codex first.** Other agents get install steps in the docs: install the three plugins from their folders, then run `setup`. They are not tested. With the define plugin's `setup` gone, `codagent`'s is the only `setup` skill, and acceptance confirms how Codex invokes it.

## Out of Scope

- The pack install change: moving the pack files, `archon-plugin.json` and the installed names. This change uses the install and does not build it.
- The fork's pre-built Archon release: its repository, version scheme and install script.
- Running script steps on a release binary's own Bun. That is the fork's "feat: run script steps on the binary's own bun".
- Other changes to the release process, which has landed.
- Running Archon's `archon setup` wizard.
- Role bindings: choosing the agent and model for `@lead`, `@reviewer`, `@implementor` and `@tester` from the installed CLIs, in the way Agent Runner's setup recommended its four roles. That is purely additive and is the next change.
- Making `implement-on-archon` launch from the installed pack with no checkout, which belongs with the pack install change.
- Replacing `codagent-archon` with a skill shipped in the pack.
- Archon's macOS wake timer, and restarting `archon serve` after a crash or reboot.
- Testing on Antigravity or any agent beyond Claude Code and Codex. The docs give them install steps only.
- The update to the codagent.dev install box, which is made separately and gives the same commands as these docs.

These dependencies have landed: the fork's first release, `v0.18.0+codagent.1`, with the embedded Bun change, and the pack install change, which reaches users in agent-workflows 0.0.2.

## Impact

- `human-workflows/codagent/plugin/`: new plugin with its two manifests and the `setup` skill, plus the folder's `AGENTS.md`.
- `human-workflows/archon/plugin/skills/`: a new `serve` skill, and a change to `implement-on-archon`. `human-workflows/archon/AGENTS.md` is amended.
- `human-workflows/openspec/server/src/finish.ts`, `config.ts` (the refusal hint) and `human-workflows/openspec/plugin/`: the finish step and the hint, rebuilt into the plugin bundle. `human-workflows/openspec/plugin/skills/setup/` is removed, and `human-workflows/openspec/AGENTS.md` loses its line.
- `.claude-plugin/marketplace.json` and `.agents/plugins/marketplace.json`: a third entry.
- `README.md`, `docs/development.md`, `docs/quickstart.md`, `docs/defining-a-change.md`, `docs/roles-and-settings.md`, `docs/troubleshooting.md` and `docs/setup.md`: the layout table, the install commands, the `gh` requirement, and every mention of the define plugin's `setup` skill.
- `docs/archon-fork.md`: it points to Setup for installing the fork, and says Setup describes running the fork from source. Both follow the new install.
- `openspec/specs/plugin-packaging/`, `openspec/specs/crosscheck-review/`, `openspec/specs/define-finish/`, `openspec/specs/change-launch/` and `openspec/specs/review-response/`: delta specs.
- Its dependencies have landed: the fork's first release, with the embedded Bun change, the pack install change, first released in agent-workflows 0.0.2, and the release process, which moved the define plugin to Node 22.
