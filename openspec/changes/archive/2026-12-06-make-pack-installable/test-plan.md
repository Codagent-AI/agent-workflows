## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

The pack's existing bun tests and dry-run fixtures move with the files and keep their coverage. The fixture runner gains two checks on the pack folder itself. The `implement-on-archon` skill is prose with no code, so its choice of pack and its launch report get no automated test. The acceptance pass exercises them. A real install needs a tag on GitHub, which CI cannot make for the commit under test, so installing is also left to the acceptance pass.

## Integration Tests

### INTEG-1: The pack folder validates as a plugin root
- Covers: The pack folder is a plugin root; The manifest names the pack and its entrypoints (No version in the manifest). It does not cover the entrypoints' files: `archon validate workflows` does not check them, and the install in acceptance does.
- Boundary: Archon's workflow loader and manifest reader on `factory-workflows/archon/` as committed, with its development files beside the workflows.
- Setup: the fixture runner's throwaway Archon home, and a second, empty throwaway git repository as the project.
- Action: `archon validate workflows --workflow-source <pack folder>` from that repository.
- Assertions: the command exits 0, and its output has no `[manifest_unknown_key]` warning. Archon exits 1 on any validation error, so an Archon change on `dev` that rejects the pack also fails this test. That is intended.
- Execution: `bun run test:fixtures` in `factory-workflows/archon/`, in CI's `archon` job.

### INTEG-2: A run from the folder reads the owner's settings file
- Covers: Every other value is a pack setting (Project overrides a setting, Only the old settings file).
- Boundary: the manifest's `owner` and `name`, wired through Archon to the project settings file a run from `--workflow-source` reads.
- Setup: the same empty repository and home as INTEG-1, first with `.archon/packs/Codagent-AI.codagent.yaml` holding a valid `settings:` map, then with only `.archon/packs/codagent.yaml`.
- Action: `archon validate workflows --workflow-source <pack folder>` in each state.
- Assertions: with `Codagent-AI.codagent.yaml`, the output has no `[pack_settings]` warning. With only `codagent.yaml`, it has one that names both files.
- Execution: `bun run test:fixtures` in `factory-workflows/archon/`, in CI's `archon` job.

## End-to-End Tests

None. The journeys that matter here are installing from GitHub and the skill's choice of pack. The first needs a pushed tag and the second is prose, so the acceptance pass covers both.

## Acceptance Testing Envelope

- **Environments and sandboxes:**
  - throwaway Archon homes (`ARCHON_HOME` in a scratch folder), one per scenario, removed when done;
  - scratch git repositories as projects, each with a committed OpenSpec change where a launch needs one;
  - for development in another project: a scratch folder that holds a project's main checkout and, beside it, a clone of the change's branch named `agent-workflows`;
  - for development in agent-workflows itself: a sibling worktree of agent-workflows on the change's branch;
  - the trial repository `pacaplan/archon-live-trial` through its local clone.
- **Credentials and secrets:** the `gh` login and the agents' provider logins on this machine. Run `gh` and pushes with `GH_TOKEN` and `GITHUB_TOKEN` unset. No other secret is needed.
- **Authorized effects:**
  - **Throwaway tags on `Codagent-AI/agent-workflows`.** The pass may push tags named `test-pack-install-<n>` at commits of the change's branch, and install them with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@<tag>` into throwaway homes. The repository is public, so a tag is visible while it exists. Delete every tag it pushed when done. No CI workflow here runs on tags.
  - Installing upstream's GitHub forge plugin, 0.15 or later, into throwaway homes.
  - `archon plugin update` to a second throwaway tag, to see an install move between versions.
  - Short launches, from an install and from a checkout, in throwaway homes on scratch projects. Each is cancelled once its script steps have run, before an agent node does real work.
  - **One live change trial from the installed pack**, about 60 to 90 minutes of provider usage for every role. It runs `Codagent-AI/codagent:implement-change` on the trial repository's change from a throwaway home where only the test tag is installed. It may stop at the review page and be cancelled. It opens a public draft pull request, which CodeRabbit reviews, and is cleaned up with `bun run live-trial cleanup <branch>`. Answer and resume runs with `--detach`.
- **Off limits:**
  - the live `~/.archon`: its config, plugins, runs and role bindings;
  - the shared `archon serve` on port 3090 and its runs, and runs, Chrome or servers another session started;
  - any tag named `v*`, which belongs to the release process;
  - agent-workflows `main`, the main checkout `~/codagent/agent-workflows` (it stays on `main`), and the fork's `dev`;
  - editing or pushing `.github/workflows/ci.yml`. A person switches it to the fork's `dev` head on `main` before the implementation starts. If CI still pins an older Archon, the pass reports that and does not work around it;
  - merging the trial's pull request, and resetting or pushing the trial repository's `main`;
  - force pushes;
  - the `gh` login, its token scopes and any credential file;
  - tools outside this repository that read the pack's files.
- **Permitted substitutes:**
  - If a tag cannot be pushed, the install scenarios are reported as not verified. An install from another owner's repository is no substitute, because its names and settings file differ.
  - The Mac's file system ignores case, so the lowercase-owner scenario's warning cannot appear there. The pass may check it on a case-sensitive disk image, or report it as not verified.
- **Known risk areas:**
  - Owner case: dispatch names match case-sensitively, and the settings file takes the owner's spelling from the install.
  - Paths left over from the move, in tests, lint configuration, docs and the review filter.
  - The fixture runner stages the pack in a layout that differs from the one users get. INTEG-1 and the install check cover the user's layout.
  - Accepted: two launches from different sources at the same moment can both start, because Archon's last-moment hold is per workflow name.
  - Accepted: an install also downloads the pack's development files.
  - CI runs on the head of the fork's `dev`, so a fork change can fail CI with no change here.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| The pack folder is a plugin root | INTEG-1 | — | — |
| The manifest names the pack and its entrypoints | INTEG-1 | — | — |
| Every other value is a pack setting | INTEG-2 | — | — |
