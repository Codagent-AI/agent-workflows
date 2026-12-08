# Proposal

## Why

Each agent step in the pack names a role alias (`@implementor`, `@reviewer`, `@tester`, `@lead`) with a size fallback. The pack ships no bindings, and an unbound alias falls back to the size's default model without a warning. `codagent:setup` adds Archon's providers but binds no roles, so it reports ready while every role runs on a model nobody chose. Setup is the one place every user passes through, and Archon already has commands to read and write bindings, so setup should recommend and write them.

Choosing models is a different decision from installing tools, and it needs room to explain the roles. So the plan splits in two: what to install, then how to configure it.

This change is for the `codagent` plugin in `human-workflows/codagent/plugin`.

## What Changes

- `setup` finds which roles are already bound, and which models the installed CLIs offer, without changing anything before approval.
- The plan comes in two parts.
  - Part 1 is the table of what to install.
  - Part 2 is the configuration: the crosscheck reviewers and the role bindings, each with what it is, why and how.
  - `setup` shows part 2 after the user approves part 1, and changes nothing until both are approved. Then it carries out part 1 and then part 2, one step at a time, and stops at the first failure.
- The plan describes the crosscheck as a second coding agent reviewing the spec before you build.
- For each of the four roles with no binding, part 2 recommends a provider, model and effort from the installed CLIs, starting from one table that ships with the skill.
- Before approving, the user can change the recommendation in their own words, for example by not using Codex or by naming a model. `setup` then shows part 2 again.
- After approval, `setup` writes the bindings with Archon's own alias command.
- A role that is already bound is kept as it is and left out of part 2. `setup` never overwrites a binding.
- Part 2 and the report give the command to change a binding later.
- When `setup` cannot pick a model for a role, part 2 says so and gives the command to bind it by hand.
- When the `pi` CLI is installed, part 2 and the report say that any role can be bound to Pi, with the commands to do it.
- `setup` says ready only when all four roles are bound to providers that are added.
- The docs say that `setup` binds the roles and how to change a binding.
- `implement-on-archon` stops a launch when a role is not bound, or when the bindings cannot be read. It reads them as `setup` does, plus the target repository's own config.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `codagent-setup`: the plan is shown in two parts, with an approval for each. Adds recommending, changing, approving and writing the role bindings, keeping existing ones, the change command and the Pi mention. The crosscheck is described as a review of the spec. Ready requires all four roles bound to added providers. Archon adding its own user record while `setup` reads the bindings is not a change by `setup`.
- `change-launch`: `implement-on-archon` stops a launch when a role is not bound or the bindings cannot be read.

## High-Level Approach

**The plan in two parts.** Part 1 keeps today's table of steps, without the crosscheck reviewers row. Part 2 has a section for the crosscheck reviewers and one for the role bindings, each with what, why and how, and the proposed entries. `design.md` gives the wording.

**The recommendation.** One table in the setup skill's folder gives each role a size, a preferred CLI and an effort:

| Role | Size | Preferred CLI | Effort |
|---|---|---|---|
| `@implementor` | balanced | Codex | medium |
| `@reviewer` | balanced | Claude | high |
| `@tester` | small | Codex | medium |
| `@lead` | flagship | Claude | high |

The same table maps each size to a model:

| Size | Claude | Codex |
|---|---|---|
| flagship | `opus` | newest `astra` |
| balanced | `sonnet` | newest `sol` |
| small | `haiku` | newest `luna` |

- Claude's names always point at its current models.
- For Codex, `setup` takes the newest listed model of the line. OpenAI renames its lines between generations, so a release updates this table when they change, and the table reaches users with the plugin.

With both CLIs installed this gives `gpt-6.2-sol`, Sonnet, `gpt-6-luna` and Opus today. When only one of the two is installed, every role uses it at the same size, and part 2 says the same vendor builds, reviews and tests the work. When neither is installed, `setup` recommends nothing, and gives the command to bind each role by hand.

The detector reports facts only: the bindings, the models Codex lists, and whether Pi is installed. The agent running `setup` makes the recommendation from the table and those facts. It adapts the recommendation to whatever the user asks before approving.

**Reading the bindings.** Before approval `setup` changes nothing.

- When `~/.archon/config.yaml` does not exist, no role counts as bound in the plan, and `setup` does not run Archon before approval to find out. A role can still be bound in the user's own preferences, which live in Archon's database. The recheck just before writing reads them anyway, since writing is approved by then, and skips such a role.
- When it exists and Archon is a compatible fork, `setup` runs `archon ai alias list --json`. That shows each role's binding in the Archon home and in the user's own preferences, and which one is used. Archon may add its own user record to its database while answering. Like Archon refreshing its install record, that is not a change by `setup`.
- When the command fails or warns that it could not read the user's own preferences, the bindings are unknown, not unbound. `setup` writes none, says why, and stays incomplete.
- When Archon is missing at planning time, the plan includes the bindings to write once it is installed. Before writing, `setup` checks the bindings again and skips any role that is now bound.
- `setup` writes no binding when, after part 1, Archon cannot be used, the bindings cannot be read, or a role still cannot be checked because a tool was left for the user to install. The report lists the bindings as deferred.

**Reading Codex's models.** `setup` runs `codex debug models --bundled`, which lists the installed Codex's models without a network refresh or a login. Its output needs jq or Node to read. When neither is installed at planning time, part 2 names the Codex line, and `setup` picks the model after installing them.

**No model to pick.** When Codex lists no model of the line the table names, for example after a rename or with an older Codex, `setup` has no Codex model to recommend. Part 2 leaves that role unbound, says it could not pick a model, and gives the command to bind it by hand. The role stays unbound, so `setup` stays incomplete until it is bound.

**Writing.** After the providers are added, `setup` runs `archon ai alias set <role> <provider> <model> --effort <effort> --scope install` for each approved binding. Archon checks that the provider is added and writes `~/.archon/config.yaml`. `setup` never edits that file itself.

**Customizing.** Before approving, the user can ask for any change in their own words, and `setup` shows part 2 again. Afterward, part 2 and the report give the command to change a binding, at the scope that decides it: `--scope user` for a role bound in the user's own preferences, otherwise `--scope install`. Because `setup` keeps any binding that is set, a change the user makes survives later runs. Part 2 shows the command, and the Pi note, only when it binds a role. The report always shows them.

**Existing bindings.** A kept binding on one of Archon's maintained providers (Claude, Codex or Pi) whose provider is not added is flagged in the report, with the command to add the provider, and `setup` stays incomplete until it is added. Other providers are not checked.

**Pi.** Archon's Pi provider is configured through the `pi` CLI. When `pi` is on PATH, `setup` mentions Pi as an option and gives the command to bind a role to it. On a release binary it also gives the command to add the Pi provider first. A source build supplies the provider itself. Pi is never part of the recommendation, but the user can ask for it.

**Launch check.** `implement-on-archon` checks before launch that the four roles resolve. It reads them with `archon ai alias list`, so it sees the user's own preferences as well as the Archon home, as `setup` does. It still reads the target's `.archon/config.yaml`, which that command does not read. A role that does not resolve, or a listing that fails, stops the launch.

## Out of Scope

- Updating a binding that is already set when newer models come out.
- Bindings in a repository's `.archon/config.yaml`, which override the Archon home's.
- Recommending Pi, Antigravity or another provider for a role. The user can still ask for one.
- Asking about each role one by one.
- Aliases the pack does not use, such as `@crosscheck`.
- Changing Archon's alias listing so it never writes.

## Impact

- `human-workflows/codagent/plugin/skills/setup/`: the skill, the detector and a new recommendation table.
- `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md`: the launch check for role bindings.
- `docs/setup.md`, `docs/quickstart.md` and `docs/roles-and-settings.md`.
- The setup trial in `.claude/skills/setup-trial/`, if it is on `main` when the change is built: its replies approve both parts of the plan, and it gains the cases in `test-plan.md`.
- The `codagent-setup` and `change-launch` specs.
- No change to the pack, the define plugin or Archon.
