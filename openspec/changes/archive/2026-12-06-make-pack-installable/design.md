# Design

This change is for the Archon pack in `factory-workflows/archon/` and the `implement-on-archon` skill of the codagent-archon plugin in `human-workflows/archon/plugin/`. See proposal.md for why.

## Context

Today the pack lives in `factory-workflows/archon/.archon/workflows/codagent/`, and a launch passes `factory-workflows/archon` to `--workflow-source`. The pack's development files sit beside `.archon/` in `factory-workflows/archon/`: `tests/`, `package.json`, `bun.lock`, `biome.json`, `tsconfig.json`, `.jscpd.json`, `.gitignore`, `README.md`, `AGENTS.md` and `PROVENANCE.md`.

Archon behavior this design relies on, as of the head of the Archon fork's `dev` branch:

- A folder with `archon-plugin.json` at its root is a packaged pack. Each top-level folder there that holds exactly one YAML file is a workflow folder. Dot folders are skipped, and so is a folder with no YAML file at its top level. So `tests/` and `node_modules/` beside the workflows are ignored. This was tried on a copy of the pack in the new layout.
- A folder that holds both a manifest and `.archon/workflows/<name>/` loads neither copy.
- The workflow-pack manifest takes `schemaVersion` (always `1`), `kind`, `name`, `description`, an optional `owner`, and `entrypoints` as a map from the dispatched name to the workflow file.
- An installed pack's workflows are dispatched as `<owner>/<name>:<entrypoint>`, with the owner spelled as typed in the install id. Dispatch names match case-sensitively.
- An installed pack reads its project settings from `.archon/packs/<owner>.<name>.yaml`, with that same spelling. A run from a pack folder whose manifest declares `owner` reads the same file, and takes an installed copy's spelling when there is one. When only another spelling or `<name>.yaml` exists, the run warns and names both files. This was tried too.
- `archon plugin list` prints one line per install: `<id>  <kind>  <tag, or - without one>  <commit, 12 characters>  archon <range>`. It has no JSON output.
- `archon plugin add <owner>/<repo>/<path>@<tag>` fetches that tag. Any tag that matches `[A-Za-z0-9][A-Za-z0-9._+-]*` works, release or not. Without a tag it takes the default branch's head. It takes no local path and no branch.
- `archon workflow test` reads fixtures only under a repository's `.archon/workflows/`.
- Manifest `owner` arrived in the fork commit "A pack run from a folder that declares its owner reads the installed pack's settings, and a misnamed settings file is reported". CI's pinned Archon commit is older than that commit.

The pack's prompts reach its own files through `$PACK_DIR`, and its workflows name scripts by name. Neither depends on where the folder sits, so no prompt or workflow changes for the move.

## Goals / Non-Goals

**Goals:**
- One folder that serves an install and a launch from a checkout, with the same files.
- The skill picks the pack with no question in the three usual cases: an end user, development in agent-workflows itself, and development in another project using the source.
- The tests, fixtures and lint keep covering what they cover today.

**Non-Goals:**
- Making an install smaller. The development files ship with it, about 600 KB, and Archon ignores them.
- Changing Archon. Everything here uses what the fork's `dev` branch already does.
- Updating the tools outside this repository that read the pack's files. They change in their own pull request (see Migration Plan).

## Approach

### Layout

```
factory-workflows/archon/            plugin root and --workflow-source folder
  archon-plugin.json                 new
  implement-change/ ... triage/      every workflow folder, moved up from .archon/workflows/codagent/
  .pack/pack.yaml                    moved up
  .shared/                           moved up
  tests/ package.json bun.lock biome.json tsconfig.json .jscpd.json .gitignore
  README.md AGENTS.md PROVENANCE.md  unchanged place
```

Move the files with `git mv`, so they keep their history. Remove the empty `.archon/` folder.

### Manifest

```json
{
  "schemaVersion": 1,
  "kind": "workflow-pack",
  "name": "codagent",
  "owner": "Codagent-AI",
  "description": "Implements an approved OpenSpec change, or maintenance from an issue or a request, and delivers a pull request ready for review.",
  "entrypoints": {
    "implement-change": "implement-change/implement-change.yaml",
    "implement-maintenance": "implement-maintenance/implement-maintenance.yaml"
  }
}
```

No `version` and no `compatibility`. The git tag is the version.

### How the skill picks the pack

The skill checks these rules in order and uses the first that applies.

| Rule | How the skill tells | What it launches |
|---|---|---|
| 1. The person names a checkout | The person says which folder | `--workflow-source <folder>/factory-workflows/archon`, after checking that `archon-plugin.json` is there. If it is not, the skill stops and says so. |
| 2. Development in agent-workflows itself | `<top>/factory-workflows/archon/archon-plugin.json` exists, where `<top>` is `git -C <checkout> rev-parse --show-toplevel` and `<checkout>` is the skill's Repository input, which defaults to the current folder. That is the worktree being worked on, not the main checkout, as today. | `--workflow-source <top>/factory-workflows/archon` |
| 3. End users | A line of `archon plugin list` whose id equals `Codagent-AI/agent-workflows/factory-workflows/archon` ignoring case, and whose kind is `workflow-pack`. If the command fails, or that id's line says `unavailable` or `unreadable`, the skill stops: it reports the error, or the line with the note Archon prints on how to fix it, and launches nothing. It does not go on to rule 4. | `<owner>/codagent:implement-change` or `<owner>/codagent:implement-maintenance`, where `<owner>` is the first segment of that line's id as printed. No `--workflow-source`. |
| 4. Development in another project using the source | `<parent>/agent-workflows/factory-workflows/archon/archon-plugin.json` exists, where `<parent>` is the folder that holds the project's main checkout (the main checkout is already the parent of `git rev-parse --path-format=absolute --git-common-dir`) | `--workflow-source <parent>/agent-workflows/factory-workflows/archon` |
| 5. Nothing found | None of the above | Nothing. The skill shows `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<version>`, mentions `codagent:setup`, and says a checkout can be named or placed beside the project. |

`<version>` in rule 5 is the `version` in the plugin's own manifest, `.claude-plugin/plugin.json` or `.codex-plugin/plugin.json`, two folders above the skill's folder.

A checkout from rules 1, 2 or 4 launches `codagent-implement-change` or `codagent-implement-maintenance`. Every other part of the launch command stays as it is today: `--cwd`, `--branch`, `--from`, `--input`, `--item`, `--no-wait`, `--config <skill folder>/empty-config.yaml`, `--detach` and `--json`. The preflight is unchanged. Its open-run check already matches any workflow name on the item.

### Launch report

- An install: "installed pack at `<tag>`", from the third column of its `archon plugin list` line. When that column is `-`, it gives the commit from the fourth column.
- A checkout: the folder, its branch, its commit, and "with edits" when `git status --short` shows any, as today.

### Skill and plugin text

`human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md` replaces its "Pack checkout" input (use the current repository or ask) with the rules above, and its launch section with the two launch forms. `wait-run.sh` does not depend on workflow names and does not change. The plugin manifests' descriptions name the entry workflows without assuming a clone. `human-workflows/archon/AGENTS.md` and `README.md` stop requiring a clone.

### Tests, fixtures and lint

- `tests/helpers.ts` and the other tests import from `../.shared/...` and read workflows from `factory-workflows/archon/` itself, not from `../.archon/workflows/codagent/`.
- `tests/run-fixtures.ts` copies the pack folder, without `.git`, `node_modules` and `tests`, to `<throwaway repo>/.archon/workflows/codagent/`. It copies `tests/data/` to `<throwaway repo>/tests/data/`, where fixtures that run code read it today, such as `commit-definition/fixtures/already-committed.stubs.yaml` with `change_dir: tests/data/changes/valid-change`. Then it commits both and runs `archon validate workflows` and `archon workflow test .archon/workflows/codagent` there, as today. This staging was tried and loads all of the pack's workflows. The triage-stop check reads its fixture at the same staged path as today.
- The fixture runner also runs `archon validate workflows --workflow-source <pack folder>` from a second, empty throwaway repository with the same throwaway home (INTEG-1 in the test plan). That checks the plugin layout and reports unknown manifest keys. It does not check that the entrypoints' files exist. `archon plugin add` refuses a pack whose entrypoint is missing, so the install in acceptance covers that. A real install cannot run in CI: Archon reads the manifest from GitHub over HTTP, even when git is pointed at a local copy.
- The same runner checks which settings file a run from the folder reads, with and without `.archon/packs/Codagent-AI.codagent.yaml` in that repository (INTEG-2).
- `biome.json` includes `.shared/**/*.ts`, `*/scripts/**/*.ts` and `tests/**/*.ts`. `tsconfig.json` includes the same. `.jscpd.json` scans the pack folder, ignoring `node_modules` and `**/fixtures/**`.
- `package.json`'s description no longer says the pack is `.archon/`.

### CI

`.github/workflows/ci.yml` checks out the Archon fork at `ref: dev` instead of a fixed commit, and its comment says so. This is a prerequisite, not part of the change's branch. Agents cannot push workflow files, so a run that edited `ci.yml` could not push its branch. A run that left it alone would test the move on the pinned Archon, which ignores `owner`, so INTEG-1 and INTEG-2 would fail and the run would try to repair CI it cannot fix. So a person switches `ci.yml` on `main` before the implementation starts, and the implementation does not edit it.

### Docs and other files

These follow the move and the new names, only where they are now wrong: `factory-workflows/archon/README.md`, `AGENTS.md` and `PROVENANCE.md`, the comment in `.pack/pack.yaml`, `.coderabbit.yaml`, `.claude/skills/analyze-run/`, `docs/glossary.md`, `docs/workflow-reference.md`, `docs/roles-and-settings.md` and `docs/troubleshooting.md`.

## Decisions

- **Development files stay in the plugin root.** The alternative was to put the pack in a subfolder such as `factory-workflows/archon/pack/`. That would change the install path and the `--workflow-source` folder for nothing: Archon ignores the extra files, and the install only downloads about 600 KB more.
- **Rule 2 is detected by the pack folder, not the git remote.** A remote can be renamed or point to a fork. A project that holds the pack folder is a source of the pack, so the check is simpler and covers forks.
- **The install is found with `archon plugin list`, not by reading Archon's plugin folder.** The command is Archon's public interface and follows the Archon home the person uses.
- **A failed or broken install list stops the launch.** Falling through would launch a source beside the project the person did not mean to use, or tell them to install a pack that Archon refuses to install while the broken entry is there. This matches the existing rule that a failed read of the change's runs stops the launch.
- **The installed name takes the owner as listed.** Dispatch names match case-sensitively, so `Codagent-AI/codagent:implement-change` would not start a pack installed as `codagent-ai/...`.
- **The fixture runner stages the pack instead of Archon reading fixtures from a pack folder.** It already copies the pack to a throwaway repository, so only the target folder changes.
- **CI follows the fork's `dev` head instead of a pinned commit.** People run the pack on that Archon, and every pin bump needed a person to push `ci.yml`. The cost is that a fork change that breaks the pack turns CI red on unrelated pull requests.

## Risks / Trade-offs

- [A fork change breaks the pack] → CI fails on the next pull request here. Fix the pack, or the fork, before merging anything else.
- [The rule 5 command names a tag that does not exist] → It assumes the pack's release tags match the codagent-archon plugin's version. The release process keeps them equal.
- [Someone installs with the owner in another case] → On a case-sensitive file system, their settings file needs that spelling. The run warns and names both files, and the docs give `Codagent-AI`.
- [Tools outside this repository read the old paths or write the old settings file name] → They change in their own pull request that works with both layouts, merged before an eval of the branch and before this change merges.
- [Two launches from different sources at the same moment] → Archon's last-moment hold is per workflow name, so both could start. Only someone with both an install and a checkout can meet this. Accepted.
- [The `add-codagent-setup-plugin` change edits the same skill, `AGENTS.md` and `change-launch`] → Whichever merges second merges `main` in first.

## Migration Plan

1. Before the implementation starts, a person switches `.github/workflows/ci.yml` on `main` to the fork's `dev` head. If the current pack fails CI there, that is fixed first.
2. Implement this change on its branch. The branch does not edit `.github/workflows/ci.yml`.
3. Before an eval of the branch, and before this change merges: update the outside tools that read the pack's files by path, or write its settings file, to support both layouts and both settings file names. Merge that.
4. Before merging, test a real install. Push a throwaway tag at the branch's head and install it with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@<tag>` into a throwaway Archon home, never the live `~/.archon` or the server on port 3090. Delete the tag afterwards. No CI workflow here runs on tags.
5. Merge. The first release tag comes from the release process.
6. A project that keeps settings in `.archon/packs/codagent.yaml` renames the file to `.archon/packs/Codagent-AI.codagent.yaml`.

Rollback: revert the merge. The outside tools support both layouts, so nothing else has to change.
