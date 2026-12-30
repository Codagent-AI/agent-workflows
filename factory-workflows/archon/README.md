# Codagent workflows for Archon

The `codagent` workflow pack for the [Archon](https://github.com/coleam00/Archon) engine. It takes an approved change definition, has agents implement it against a checklist of how each spec behavior is verified, audits the result, opens a draft pull request, runs acceptance rounds, archives the OpenSpec change, marks the pull request ready, fixes CI and comments, and waits for your review, in conversation with the `codagent-archon` plugin's `review-change` skill or on an experimental review page. A run never merges unless you choose to.

This folder is the Archon plugin root. Install the pack at a release tag, replacing `v<version>` with the tag you want:

```bash
archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v<version>
```

Launch `Codagent-AI/codagent:implement-change` with `--input change_name=<name>` for an approved OpenSpec change, or `Codagent-AI/codagent:implement-maintenance` with `--input "target=<issue-or-text>"`. The maintenance entry checks the forge and triages the saved item before it hands a spec-less change to the same delivery blocks. An installed pack exposes only these two entrypoints and needs no additional script dependencies.

To move the install to another release, run `archon plugin update Codagent-AI/agent-workflows/factory-workflows/archon@v<version>` with the new tag. New runs use the updated files and existing runs keep their starting files.

For development, start the run with `workflow try` and pass this folder in your checkout to `--source`. Use the checkout workflow names `codagent-implement-change` and `codagent-implement-maintenance`. Archon reads the files on disk, including uncommitted edits.

```bash
archon project add --path /path/to/target
archon workflow try --workflow codagent-implement-change \
  --project <project> --cwd /path/to/target --no-worktree \
  --source /path/to/agent-workflows/factory-workflows/archon \
  --input change_name=<name>
```

`change_name` is the only input a launch must give. To run it from your coding agent's session instead, install the `codagent-archon` plugin.

## Documentation

- [Setup](../../docs/setup.md): Archon, the fork the pack needs, the forge plugin, and how the pack is read
- [Roles and settings](../../docs/roles-and-settings.md): bind the role aliases and set the pack's settings
- [Implementing a change](../../docs/implementing-a-change.md): launching a run, what it does, and what stops it
- [Reviewing a run](../../docs/reviewing-a-run.md): the review page, its rounds, and Merge
- [Workflow reference](../../docs/workflow-reference.md): steps, checks, the acceptance gate, outcomes and run files

Rules for changing the pack, its layout, tests and live trials are in [AGENTS.md](AGENTS.md). [PROVENANCE.md](PROVENANCE.md) says where the workflows came from.

The [launch skill](../../human-workflows/archon/README.md) resolves issue identity and handles the item hold.
