# Design

## Context

See proposal.md for why. The relevant current state:

- The two existing plugins are `human-workflows/openspec/plugin` (a bundled tool server and skills) and `human-workflows/archon/plugin` (skills and a POSIX shell script, `wait-run.sh`, with no unit tests). Codex and a Git marketplace copy only a plugin's own folder, so a skill reaches only files inside it.
- Claude Code supports `dependencies` in `plugin.json`. Codex has no plugin dependencies.
- Archon's CLI offers what setup needs: `provider add`, `plugin add`, `skill add [path]`, `serve`, `workflow status --all`, and a public `GET /api/health`. `archon skill add <home>` writes `~/.claude/skills` and `~/.agents/skills`. The CLI loads `~/.archon/.env` as user-scope settings. A server writes `server.json` in the Archon home while it listens, and `GET /api/health` returns the home's store id, so a client can check that a server serves the home it means.
- The fork's change `add-codagent-fork-release` has landed on the fork's `dev`. `archon version --json` gives `version`, `distribution` (`codagent`), `build` (`binary` or `source`), `platform`, `arch` and `commit`. Releases are tagged `v<upstream triple>+codagent.<N>`, a release binary reports that version, and a source build reports the bare triple. A release has binaries for macOS and Linux, on x64 and arm64, and an `install.sh`. The fork ships no analytics key.
- A release binary runs the pack's bun script steps on its own Bun once the fork's "feat: run script steps on the binary's own bun" merges. A source build runs them on the `bun` on `PATH`, which it needs anyway.
- The release process has landed, and agent-workflows v0.0.1 is released. Not yet landed: the embedded Bun change, the fork's first release tag (`v0.18.0+codagent.1`, which follows it) and the pack install change. They are tracked in the release tracker, `~/codagent/release/first-release.md`, items 4, 6 and 7.
- The define plugin's finish step (`human-workflows/openspec/server/src/finish.ts`) calls `gh` in two places: the default-branch fallback and `gh pr create`.

## Goals / Non-Goals

**Goals:**
- Keep detection deterministic and cheap, so it costs no model time and does not vary between runs.
- Keep one source of truth for each version.
- Keep each skill inside its own plugin folder.

**Non-Goals:**
- Supporting a package manager the machine does not have, or installing one.
- Unit tests for the shell scripts, which follow the existing script in `human-workflows/archon/plugin`.
- Role bindings. Writing `@lead`, `@reviewer`, `@implementor` and `@tester` bindings from the installed CLIs is the next change.
- Starting a server at setup time. Nothing needs one until a run waits at a review page.
- A way to pin Archon to an exact version.

## Approach

**Components**

- `human-workflows/codagent/plugin/`: the manifests (Claude with `dependencies`, Codex without) and `skills/setup/`:
  - `SKILL.md` is the procedure: run the check, build one plan, ask once, install, report.
  - `check.sh` is POSIX shell, because Node may not be installed yet. It is read-only and prints one line per item: its name, its state (`ok`, `missing`, `outdated`, `incompatible`, `needs-signin`) and a detail. It never prints a credential value.
  - A small file next to it holds the minimum Archon version. Its first value is `0.18.0+codagent.1`, the fork's first release, the first whose binary runs the pack's script steps on its own Bun.
- `human-workflows/archon/plugin/skills/serve/`: `SKILL.md` and `serve.sh` with `status`, `start` and `stop`. `stop` takes no prompt, because an agent's shell call is not interactive. The skill names the runs and gets the person's confirmation before it calls `stop`.
- `implement-on-archon` uses the `serve` skill at the points the specs name, and `wait-run.sh` gains a way to give a restarted watch a fresh continuation window. Its stale lines (run `archon setup`, the host needs `bun`) are corrected.
- The finish step in the define plugin changes as described below.

**Setup flow**

1. `check.sh` reports every item. Items are the system tools, Node-based tools (`openspec`, `acpx`), Archon, its providers, the forge plugin, the pack, the `archon-cli` skill, the plugins on Codex, the reviewer entries, and the sign-ins.
2. The skill turns every item that is not `ok` into one plan, adds the crosscheck explanation, and asks once.
3. After approval it installs in this order, and stops at the first failure: system tools, Node-based tools, Archon, providers, forge plugin, pack, `archon-cli`, plugins (Codex only), then reviewer entries. When Archon is installed or upgraded in this run, the providers step adds every provider again, because an installed provider must match the CLI version.
4. It reports ready or incomplete, and lists the sign-ins left.

**Node and system tools**
- `check.sh` finds the machine's package manager. Node is installed through it only when it can supply Node 22 or later. Otherwise, for example on Ubuntu 22.04 or a Mac with no Homebrew, the plan gives an exact install command and the report stays incomplete until it is run. The same holds for any install that needs `sudo`, global npm installs of `openspec` and `acpx` included.
- The define plugin declares Node 22 or later, since the release process, and `check.sh` uses the same floor.

**Versions**
- The pack and plugins share the repository's `VERSION`. The release process writes it into each plugin manifest, and never into the marketplace entries (Paul, December 6). Its sync script lists the plugin folders by hand and fails on a missing one, so this change adds `human-workflows/codagent` to the list. `setup` reads its own plugin version from the manifest next to the skill and installs the pack at the tag `v<version>`.
- Archon is checked against a minimum version, as `acpx` and `openspec` are. The floor changes only when the pack needs a newer feature. A fork at or above it is left alone, and a pre-built fork binary below it is upgraded to the latest fork release. After an upgrade, a server that was already running keeps the old version, so the report lists a restart as left for the person (through the `serve` skill's stop). A stock Archon is a blocker, never replaced. An Archon built from source runs through a wrapper on `PATH`, so installing the binary beside it would leave two `archon` commands, and `setup` never does. At or above the minimum it is accepted and reported as a source build. Below it, it is a blocker, and the report tells the person to update their checkout. Where Archon is missing or a binary below the minimum, and the fork's release has no binary for the machine's platform and architecture, Archon is a blocker and the report names the platform. `check.sh` reads `archon version --json`, run with `ARCHON_TELEMETRY_DISABLED=1`. A binary is compared with the minimum by its three numbers, then its fork revision `N`. A source build reports only the three numbers, so only they are compared. An installed Archon refreshes its own `install.json` when it runs, which is Archon's bookkeeping, not a change by `setup`.
- The forge plugin comes from the fork at the running Archon version's tag. The fork's install replaces upstream's build of a first-party plugin, so an upstream forge plugin is upgraded in place.
- The retired `codagent@agent-skills` plugin has the same name as the new plugin. `check.sh` reports it as incompatible, and the plan gives the uninstall command for the person to run. `setup` never uninstalls it.

**Server**
- `serve.sh status` finds a server from the Archon home's `server.json`, then reads `GET /api/health` at that address and compares its store id with the home's `store-id`. A server that answers for another home, or a port held by something that is not Archon, counts as no server, and `status` says what it found.
- `start` reuses a healthy server for the home. Otherwise it runs `archon serve --download-only` first, so the first start's download does not count against the wait. It then starts `archon serve` in a new session with its output in the Archon home, passes no host setting, and polls for up to 60 seconds. It reports a failed start once. The address given to the person is the one the server reports, and a wildcard address is shown as `localhost`.
- `stop` stops only the process whose pid `server.json` names and whose command is `archon serve`. It takes no prompt. `serve/SKILL.md` lists active and paused runs from `archon workflow status --all` and asks the person before it calls `stop`.
- `wait-run.sh` stops with `not-continued` ten minutes after an answer. After `serve` gets a server running, the skill restarts the watch with a fresh window. If the run has still not continued when that window ends, the skill warns once, naming `archon workflow wake`, and goes on watching quietly.

**Define plugin's own setup skill**
- `human-workflows/openspec/plugin/skills/setup/` is deleted. `SETUP_HINT` in `config.ts` becomes a message that tells the user to install `codagent` and run its `setup` skill, with the Claude Code install command and the Codex install command, since the server does not know which CLI called it. It names no skill of the define plugin. The define plugin does not list `codagent` as a dependency, so it stays installable alone. The server bundle is rebuilt, and the tests that assert the hint change with it.

**Define finish**
- `defaultBranch` falls back to `git ls-remote --symref origin HEAD`, in place of `gh repo view`.
- The pull request step treats a `gh` that cannot start (the runner already reports this) as a new `pr_skipped` outcome. It reports the pushed branch and its base, and is not an error. A `gh` that starts and fails is `pr_failed`, as now.
- The tests go in `human-workflows/openspec/server/test/finish.test.ts`, using the fixture's option for a missing `gh`. The helper that builds the restricted `PATH` must leave `/usr/bin` out, so a preinstalled `gh` on a CI runner cannot leak in. The bundle `human-workflows/openspec/plugin/server.mjs` is rebuilt.

**Docs**
- The README, `docs/development.md` (layout table), `docs/quickstart.md`, `docs/defining-a-change.md` and `docs/setup.md` show the short install commands and drop the `gh` requirement. `docs/archon-fork.md` points to Setup for installing the fork, and says Setup describes running the fork from source. Both follow the new install. `human-workflows/archon/AGENTS.md` allows the `serve` skill. A new `human-workflows/codagent/AGENTS.md` records the folder's rules.

## Decisions

- **A script for detection, a skill for the rest.** Putting every check in the skill text would cost model time, vary between runs and could not run before Node exists. Cost: one more file to keep in step with the plan's items.
- **The define plugin's `setup` is removed.** It was the first onboarding skill and `codagent:setup` supersedes it, so two skills would write the same config. A define-only user who hits a refusal is told how to install `codagent`. Cost: the define plugin's message names a plugin it does not depend on.
- **Reviewer entries carry no model.** `setup` writes `cli` and `effort: high` only. The define plugin's own setup lists model names that go stale, and copying them would create a second place to update.
- **No telemetry question.** The fork sends no usage events by default, so asking would only add a question with nothing behind it.
- **Minimum Archon version, not an exact pin.** An exact pin is a second value to edit each time the fork moves.
- **`serve` is a skill with a script, in `codagent-archon`.** Both skills that use it are in that plugin, which is cached on its own, so they can share the script. `setup` does not start a server, so it never reaches into that plugin.
- **Stop is explicit and names the runs.** A server may be serving paused runs from other sessions, so stopping needs the person's say.

## Risks / Trade-offs

- **Package managers vary, and some installs need `sudo`.** The plan shows the exact command and the report stays incomplete until the person runs it.
- **A detached server may not survive a Codex sandbox.** `serve` is tested on both CLIs by ending the session that started it. If it dies on Codex, the `serve` skill says the server needs starting by hand, and the limit is recorded.
- **Codex needs a restart after plugins install.** The report says so.
- **This change merges after its dependencies.** The docs it edits give an install that ends incomplete until the fork's first release, with the embedded Bun change, and the pack install change land, and the docs sync workflow (`sync-docs.yml`, live since December 6) carries `docs/` to codagent.dev as soon as it merges.
- **Setup cannot finish before the dependencies land.** The embedded Bun change, the fork's first release and the pack install change are tracked in the release tracker, `~/codagent/release/first-release.md`.

## Open Questions

- How Codex invokes the `codagent` plugin's `setup` skill. The define plugin's `setup`, which answered to `$setup`, is removed, so there is no clash. The acceptance pass confirms the invocation on Codex.
