---
title: Roles and settings
group: Configuration
order: 1
description: Bind the pack's role aliases to providers and models, set the pack's settings in three layers, and configure the crosscheck reviewers.
---

# Roles and settings

Three things are configured, in three places.

| What | Where |
|---|---|
| Which provider, model and effort each agent role uses | Archon's config |
| How a run behaves: rounds, review, waits | Pack settings |
| Which agents review a define | `~/.agent-workflows/config.yaml` |

## Roles

Each agent step in the pack names a role alias and a size fallback. It never names a provider, model or effort. Setup binds the aliases, so you can change models without changing a workflow.

| Alias | Does | Fallback |
|---|---|---|
| `@implementor` | Writes the checklist, builds the change, fixes review findings, acceptance findings, CI failures and your feedback, and writes the pull request description | `large` |
| `@tester` | Judges completion, and tests the change as a user in each acceptance round | `medium` |
| `@lead` | Reviews the assembled page before each publication | `large` |
| `@reviewer` | Audits the implementation against the definition, reviews the code, and ranks what needs your call | `large` for the audit, `medium` for the rest |

### Setup recommendations

Setup recommends models for unbound roles and keeps existing bindings. It uses these defaults when Claude Code and Codex are both installed.

| Role | Size | Preferred CLI | Effort |
|---|---|---|---|
| `@implementor` | Balanced | Codex | Medium |
| `@reviewer` | Balanced | Claude Code | High |
| `@tester` | Small | Codex | Medium |
| `@lead` | Flagship | Claude Code | High |

| Size | Claude Code | Codex |
|---|---|---|
| Flagship | `opus` | Newest listed `astra` |
| Balanced | `sonnet` | Newest listed `sol` |
| Small | `haiku` | Newest listed `luna` |

If only one CLI is installed, setup uses its models at the same sizes. If setup cannot select a model, it leaves the role unbound and gives you a command to bind it. Launch through `codagent-archon` requires all four roles to resolve.

### Change a binding

You can change a recommendation before approving the configuration. To change a binding later, use Archon's alias command.

```bash
archon ai alias list --json
archon ai alias set <role> <provider> <model> --effort <effort> --scope install
```

Install scope writes the Archon home's `config.yaml`. If your own Archon preferences decide the role, use `--scope user` because a user binding overrides the Archon home binding. For Pi, use `pi` as the provider and write the model as `<vendor>/<model>`. On a release binary, run `archon provider add pi` first if the provider is missing. A source build supplies Pi.

You can also configure aliases in the target repository's `.archon/config.yaml`. For both a workflow source and an installed pack, `implement-on-archon` checks the file on disk in the launch checkout passed with `--cwd`. An installed-pack run uses the resolved base branch's file with any uncommitted change from the launch checkout applied on top, so preflight and the run can see different bindings. To make committed project aliases available to installed-pack runs, commit them to the run's base branch, usually the repository's default branch. If your repository has a remote, push that base branch so Archon can fetch the commit.

You can also set aliases in a file passed with `--config`. For a single run you can pass an alias through `--model '@tester=<provider>/<model>'`.

### The effort caveat

Some Archon releases don't start a Codex thread at its node's reasoning effort. They start it at the effort in `~/.codex/config.toml` and change effort on the first turn. A Codex tester that changes effort mid-session can end its turn right after planning. On such a release, keep your Codex roles' effort equal to `~/.codex/config.toml`. The fix is in the Codagent-AI fork and on upstream `dev`, not in release 0.14.0.

## Pack settings

A pack setting is a constant of a run. Both workflows use the same settings and defaults. Use `change_name` to launch a defined change and `target` to launch maintenance. Maintenance triage uses the `@reviewer` role with a large-tier fallback.

| Setting | Default | Meaning |
|---|---|---|
| `review_strategy` | `builtin` | `builtin` reviews before the draft pull request and after each acceptance fix. `none` turns code review off. |
| `acceptance_rounds` | `3` | Most acceptance rounds, from 1 to 10. A larger value is refused. |
| `acceptance_fix_scope` | Resolve every high-confidence finding you can, including implementation, CI, pull request state, tooling, setup and environmental problems | Which findings the implementor resolves in each acceptance fix. |
| `review_page` | `true` | Publish each review round and wait for your answer. `review-change` needs it, and so does the review page, which is experimental. `false` ends the run after finalize and updates the PR description without page links. |
| `archon_url` | empty | Your Archon server's address. The pull request description uses it for review page links. |
| `stop_after` | `finish` | `finish` runs everything through the review page. `acceptance` ends the run after the acceptance rounds and the branch push, with the pull request a draft and the change unarchived. |

Code review adds agent time and cost. Set `review_strategy: none` to turn it off.

### Three layers

A value comes from the first of these that sets it:

1. **The run:** `--input name=value`.
2. **The project:** `.archon/packs/Codagent-AI.codagent.yaml`, under `settings:`, for installs and checkouts alike.
3. **The pack's defaults:** `.pack/pack.yaml` in the pack.

```yaml
settings:
  acceptance_rounds: "5"
  review_strategy: builtin
```

An unknown key, or a value of the wrong type or outside its choices, refuses the run before any node runs. A run override reaches the blocks the run includes.

### The worktree caveat

Archon reads `.archon/packs/Codagent-AI.codagent.yaml` from the run's own checkout. An isolated run, in a worktree, sees the file only if it is committed, or listed under `worktree.copyFiles` in Archon's config. A file you edited but didn't commit is not there.

Rename an existing `.archon/packs/codagent.yaml` to the owner-qualified filename. If the pack was installed with the owner spelled `codagent-ai`, use `.archon/packs/codagent-ai.codagent.yaml` for both launch sources on that machine. When Archon finds only a misnamed file, it warns and names the expected file and the one it found.

## The crosscheck config

`~/.agent-workflows/config.yaml` lists the reviewers a define's crosscheck uses. Codagent setup offers to write it with you. Run `/codagent:setup` in Claude Code or `$codagent:setup` in Codex. [Setup](setup.md#install-the-plugins) has the install commands.

```yaml
human-workflows:
  crosscheck:
    - cli: codex
      model: gpt-6-astra
      effort: high
    - cli: claude
      model: opus
      effort: high
    - cli: agy
      model: gemini-4-neon
      effort: high
```

| Key | Meaning |
|---|---|
| `cli` | `claude`, `codex`, `agy`, or another agent acpx can start. A lowercase letter, then lowercase letters, digits and hyphens. One entry per CLI. |
| `model` | Optional. A model ID the agent offers. Without it the agent's default model. |
| `effort` | Optional. Defaults to `high`. Applied for Claude, Codex and agy. Not passed for other agents. |

An entry with another key, a repeated `cli`, or an empty list makes the config invalid. The setup skill recommends one entry per installed CLI among `claude`, `codex`, and `agy`. It shows you the list and writes it after you confirm. For another agent acpx can start, install and authenticate it, then add an entry with its `cli` name under `human-workflows.crosscheck`. It checks the acpx version, preserves existing reviewer entries unless you change them, and keeps the other keys in the file. See [Crosschecks](crosschecks.md) for which entries run.
