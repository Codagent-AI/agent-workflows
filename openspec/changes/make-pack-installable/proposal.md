# Proposal

## Why

The pack runs only from a clone of this repository, which the launch passes to Archon with `--workflow-source`. A user who only wants to implement changes has to clone agent-workflows and keep it current. Archon can install a workflow pack from GitHub at a tag with `archon plugin add`, but the pack's layout and its missing manifest stop that. The first release needs a pack that users install by version, and the `codagent` setup plugin's install step depends on it.

## What Changes

This change is for the Archon pack in `factory-workflows/archon/`, and for the `implement-on-archon` skill of the codagent-archon plugin in `human-workflows/archon/`.

- **BREAKING** for anything that reads the pack's files by path. Everything under `factory-workflows/archon/.archon/workflows/codagent/` moves up to `factory-workflows/archon/`: every workflow folder, `.pack/pack.yaml` and `.shared/`. The `.archon/` folder goes. A folder that holds both a manifest and `.archon/workflows/codagent/` loads neither copy. The folder a launch passes to `--workflow-source` stays `factory-workflows/archon`.
- A new manifest, `factory-workflows/archon/archon-plugin.json`. Its kind is `workflow-pack`, its name `codagent`, its owner `Codagent-AI`, and its entrypoints `implement-change` and `implement-maintenance`. It has no version field: the git tag is the version.
- Users install the pack with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<version>`. They launch `Codagent-AI/codagent:implement-change` and `Codagent-AI/codagent:implement-maintenance`. The other workflows are support workflows and can't be launched on their own.
- One settings file. An installed run and a run from a clone both read the project's settings from `.archon/packs/Codagent-AI.codagent.yaml`. **BREAKING** for a project that keeps them in `.archon/packs/codagent.yaml`, which a run reads today: it renames the file. We know of no project that has one.
- A run from a clone keeps its workflow names, `codagent-implement-change` and `codagent-implement-maintenance`.
- `implement-on-archon` picks the pack in this order. A checkout the person points to. The project's own pack, for development in agent-workflows itself, which the skill knows by its pack folder, exactly as today. The installed pack, with no `--workflow-source`, by the name Archon lists for the install. An `agent-workflows` folder beside the project's main checkout, for development in other projects using the source. When there is none, it stops, gives the command that installs the pack, and points to `codagent:setup`. When Archon's list of installed plugins fails or shows the pack's install as broken, it stops and reports that. It reports the installed tag, or the commit for an install from the default branch, where it reports a clone's branch today.
- The pack's tests, fixture runner, lint configuration, review filter and docs follow the move. Docs change only where the move or the new names make them wrong.
- Before the implementation starts, a person switches CI to run the pack's fixtures on the head of the Archon fork's `dev` branch, which reads the manifest's `owner`, instead of a pinned commit. Agents cannot push workflow files, so this change's branch does not edit `.github/workflows/ci.yml`.

## Capabilities

### New Capabilities
- `pack-installation`: the pack's plugin layout and manifest, installing and updating it by version, its installed names, which workflows can be launched, and runs from a clone.

### Modified Capabilities
- `change-launch`: the skill chooses between a clone and the installed pack, launches each the right way, and stops when there is neither.
- `pack-settings-and-run-files`: the project's settings file is `.archon/packs/Codagent-AI.codagent.yaml` for a run from either source, and the entry workflows' input rules hold under both their names.

## High-Level Approach

- **The folder is the plugin root.** `factory-workflows/archon/` holds the manifest and the pack in Archon's packaged layout. Archon reads it two ways: installed from a tag, as `Codagent-AI/codagent`, or as a project pack named `codagent` when a launch passes the folder to `--workflow-source`. Both read the same files, so one layout serves both.
- **Two sources, one for each purpose.** A clone runs whatever is on disk: a branch, uncommitted edits, or a chosen commit. That is how the pack is changed, tested and evaluated before a release. An installed pack runs only a released tag. That is what users need. So both stay.
- **`owner` gives one settings file.** Archon reads `.archon/packs/<owner>.<name>.yaml` for an installed pack. With `owner` declared, a run from the folder reads that file too. Only the workflow names still differ by source.
- **The tag is the version.** `archon plugin add` pins an install to the tag's commit. `archon plugin update <id>@<tag>` moves it to another release. Without a tag, both commands take the default branch's head, which a user may choose but the docs do not offer. The manifest carries no version. It also carries no Archon compatibility range until the fork has its own version scheme. The tags come from the release process.
- **Nothing to install with the pack.** Its scripts import only Node built-ins.
- **The skill picks the source.** There are three cases. End users get the installed pack. Development in agent-workflows itself uses that checkout, exactly as today. Development in other projects using the source finds `agent-workflows` beside the project's main checkout, with no question, when the pack is not installed. A checkout the person points to always wins. The installed pack is launched by the name Archon lists, which carries the owner as the user spelled it at install. The skill already refuses a launch while any run on the item is open, whatever its workflow is named, so an open run from either source holds the change. Archon's own last-moment hold is per workflow name, so two launches from different sources in the same moment could both start. Only someone with both a clone and an install can meet that, and we accept it.
- **The forge plugin.** The pack needs the GitHub forge plugin at 0.15 or later, and upstream's build is enough: the fork changes no forge code. The pack's start check already refuses a plugin that does not report the actor's type, so the pack does not change for this.
- **Tests move with the files.** No new suite. Archon's `archon workflow test` finds fixtures only under a repository's `.archon/workflows/`. The fixture runner already copies the pack into a throwaway repository, so it copies it to `.archon/workflows/codagent/` there, and the fixtures run as they do today. `archon validate workflows` on the pack folder itself checks the manifest.

## Out of Scope

- A skill shipped in the pack, and slimming or replacing the codagent-archon plugin.
- Rewriting the install docs to drop the clone.
- The release process: `VERSION`, the tags and the release tarball. Installs come from the tag, so the release process can drop the tarball.
- The `codagent` setup plugin, which installs the pack.
- An Archon compatibility range in the manifest.
- A pack document for Archon's console.

## Impact

- `factory-workflows/archon/`: the move, the new `archon-plugin.json`, the comment in `.pack/pack.yaml`, `README.md`, `AGENTS.md`, `PROVENANCE.md`, the description in `package.json`, and the lint configuration in `biome.json`, `tsconfig.json` and `.jscpd.json`.
- `factory-workflows/archon/tests/`: the imports and the fixture runner follow the move.
- `human-workflows/archon/plugin/skills/implement-on-archon/`, `human-workflows/archon/AGENTS.md`, which says the pack is read from a clone, and `human-workflows/archon/README.md`, which requires a clone.
- `.coderabbit.yaml`, `.claude/skills/analyze-run/`, and the docs that name the layout, the workflow names or the settings file: `docs/glossary.md`, `docs/workflow-reference.md`, `docs/roles-and-settings.md` and `docs/troubleshooting.md`.
- `.github/workflows/ci.yml`: Archon from the head of the fork's `dev` branch instead of a pinned commit. A person changes it on `main` before the implementation starts.
- `openspec/specs/change-launch/`, `openspec/specs/pack-settings-and-run-files/`, and a new `openspec/specs/pack-installation/`.
- Tools outside this repository that read the pack's files by path must also read the new layout, and must be updated before this change merges.
- The `add-codagent-setup-plugin` change edits the same skill, the same `AGENTS.md` and `change-launch`. Whichever merges second merges `main` in first.
- A real install can be tested only from GitHub, at a tag or at the default branch's head. Archon's installer takes no local path and no other branch.
