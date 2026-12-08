# Design

## Context

See `proposal.md` for why. The requirements are in `specs/codagent-setup/spec.md`.

The setup skill lives in `human-workflows/codagent/plugin/skills/setup/`:

- `check.sh` is the detector. It makes read-only checks and prints one line per item, `item<TAB>state<TAB>detail`, with the states `ok`, `missing`, `outdated`, `incompatible` and `needs-signin`. It must work before jq or Node is installed (`human-workflows/codagent/AGENTS.md`). It already has the helpers this change needs:
  - `archon_home`, which honors `ARCHON_HOME` and Archon's Docker layout;
  - `archon_probe`, which runs Archon with telemetry off and drops stderr;
  - `plugin_receipt`, which reads Archon's plugin list;
  - `bounded <seconds> <command>`, a timeout;
  - the jq-or-Node pattern in `codex_plugin_ids`.
- `minimum-archon-version` is a one-line data file the detector reads.
- `SKILL.md` tells the agent how to show the plan (one table, one approval), how to apply it (steps 1 to 9) and what to report.

Archon's alias commands, in the fork at the minimum version:

- `ARCHON_TELEMETRY_DISABLED=1 archon ai alias list --json` prints `{"aliases":[{"name","install","user","effective"}]}`. Each binding is `{"provider","model","effort"}` or `null`. `effective` is `user` when set, otherwise `install`.
- The command is not fully read-only. It creates `config.yaml` in the Archon home when the file is missing, and it adds the user's own record to Archon's database. When it cannot read the user's own preferences, it prints a notice on stderr that starts `(could not read your per-user prefs`, and still exits 0.
- It reads only the Archon home's `config.yaml` and the user's own preferences, whatever directory it runs in. It never reads a repository's `.archon/config.yaml`, though a run does.
- `archon ai alias set <@name> <provider> <model> [--effort <e>] [--scope user|install]` refuses a provider that is not added. `--scope install` writes the Archon home's `config.yaml`. `--scope user` writes the user's own preferences in the database, and does not create `config.yaml`. So a user can have bindings with no `config.yaml`.
- `archon provider add` accepts only the maintained providers, `claude`, `codex` and `pi`, and fails on a source build, which supplies them itself.
- Archon loads a maintained provider's receipt only when it is first-party (`Codagent-AI/Archon`) and matches Archon's version. The detector's `provider-<name>` line already applies that rule.
- Archon cannot list Claude's or Codex's models.

Codex lists its models offline with `codex debug models --bundled`: about 900 KB of JSON, `{"models":[{"slug","visibility",...}]}`. It needs no login and makes no network call. Today it lists, among others, `gpt-6.2-sol`, `gpt-6.2-astra`, `gpt-6.1-terra`, `gpt-6-luna` and some hidden models (`"visibility": "hide"`).

## Goals / Non-Goals

**Goals:**

- The agent running `setup` makes the recommendation, so it can adapt it to anything the user says.
- The detector reports facts only, stays read-only, and still works before jq or Node is installed.
- When Codex renames its model lines, a release edits one small data file.

**Non-Goals:**

- New test suites or CI jobs.
- Changes to Archon. Its alias listing still creates `config.yaml` and the user record. `setup` avoids the first and accepts the second.
- Listing Claude's models. The `opus`, `sonnet` and `haiku` names are enough.

## Approach

```mermaid
flowchart TD
    A[check.sh: facts] --> B[Agent: part 1 from the facts]
    R[role-recommendations] --> C
    A --> C[Agent: part 2 from the facts and the table]
    B --> P1{User approves part 1?}
    P1 -- no --> X[End, nothing changed]
    P1 -- yes --> C
    C --> P2{User approves part 2?}
    P2 -- asks for a change --> C
    P2 -- no --> X
    P2 -- yes --> D[Apply part 1: installs, providers, pack, skill, Codex plugins]
    D --> E[Apply part 2: reviewer list, then check.sh roles, then alias set per role]
    E --> F[check.sh again, then the report]
```

### The recommendation table

A new file, `human-workflows/codagent/plugin/skills/setup/role-recommendations`, sits next to `minimum-archon-version`. The agent reads it. Its whole content:

```
# role        size      preferred-cli  effort
role @implementor balanced  codex   medium
role @reviewer    balanced  claude  high
role @tester      small     codex   medium
role @lead        flagship  claude  high

# size        claude-model  codex-line
size flagship  opus    astra
size balanced  sonnet  sol
size small     haiku   luna
```

The roles are in the order the workflow uses them. Part 2 and the report list them in the same order.

### The detector's new facts

`check.sh` gains these lines. The agent reads them with the existing ones.

- **One line per role**, in the table's order:
  - `role-@tester  ok  bound install codex gpt-6-luna medium`. The scope word is `user` when the user's own preferences decide the role, otherwise `install`. An unset effort is `-`.
  - `role-@tester  missing  unbound`.
  - `role-@tester  missing  unchecked`, when the bindings cannot be read yet but will be after the plan runs: the plan installs or upgrades Archon (its line is `missing` or `outdated`), or neither jq nor Node is installed. The agent recommends a binding, and the recheck before writing settles it.
  - `role-@tester  incompatible  bound install pi <model> <effort>; provider not added: archon provider add pi`, for a kept binding whose provider is not added. Only `claude`, `codex` and `pi` are checked. One counts as added when its `provider-<name>` line is `ok`, or when Archon is a source build. Other providers are not checked. When Archon's plugin list cannot be read, no provider is flagged, since the `archon-plugins` line already makes `setup` incomplete.
- **`role-bindings  incompatible  <reason>`**, when the bindings cannot be read. The detector then prints no role lines, and the agent treats every role as unknown. This includes an Archon that `setup` will not fix, whose line is `incompatible`: a stock Archon, a source build below the minimum, or no release binary for the platform.
- **One line per Codex line**: `codex-model-sol  ok  gpt-6.2-sol`. The detector reports every line Codex lists, not only the table's, so the agent can use another line when the user asks. When Codex cannot be read, it prints `codex-models  incompatible  <reason>`. Without jq or Node it prints `codex-models  missing  unchecked`.
- **`pi-cli  ok  on PATH`**, when `pi` is on PATH.

The Codex model lines and `pi-cli` are facts for planning. Whatever their state, they are never steps in the plan and never keep `setup` from being ready. A role line that is `incompatible` is not a step either. Part 1 may add its provider, and the report flags it if the provider is still not added.

How it reads the bindings, in this order:

1. Archon is `incompatible` (a stock Archon, a source build below the minimum, or no release binary for the platform): `role-bindings incompatible`, with Archon's reason.
2. `$archon_home/config.yaml` is missing: every role is `unbound`, and Archon is not run. The roles-only mode skips this check.
3. Archon is `missing` or `outdated`, or neither jq nor Node is installed: every role is `unchecked`.
4. Otherwise it runs `ARCHON_TELEMETRY_DISABLED=1 archon ai alias list --json`. Unlike `archon_probe`, it keeps stderr. A non-zero exit, or the per-user prefs notice on stderr, gives `role-bindings incompatible`. It reads the JSON with jq, or with Node when jq is missing, like `codex_plugin_ids`.

How it reads Codex's models:

- It runs `bounded 30 codex debug models --bundled`.
- It keeps the slugs with `"visibility": "list"` that look like `gpt-<version>-<line>`, where the version is numbers and dots. That leaves out `gpt-5.5` and hidden models.
- For each line it keeps the newest version, comparing the numbers in order, so `6.2` beats `6.1`, `6.1` beats `6`, and `6` beats `5.6`.

**A roles-only mode.** `check.sh <cli> roles` prints only the Archon line, the provider lines, the role lines, the Codex model lines and `pi-cli`. The skill runs it just before writing the bindings. In this mode the detector reads the bindings even when `config.yaml` is missing, since the user has approved writing by then. That finds a role bound only in the user's own preferences. The listing may create `config.yaml`, which the writes would create anyway.

### The skill

**Showing the plan** (`SKILL.md`, "How to show the plan"):

- Part 1 is today's table, without the Crosscheck reviewers row. It opens with the line that the steps run one at a time and stop at the first failure. It ends by saying that approving it installs nothing yet, and asks for approval of part 1.
- Part 2 has two sections, Crosscheck reviewers and Role bindings, each with What, Why and How as a short list, not a table. Then come the proposed entries, the notes and the question. A section with nothing to do is left out.
- When only one part has anything to do, the agent shows that part alone, without "of 2", and asks once.
- The What and Why for the crosscheck and acpx change as in "Plan copy" below.

**Planning the bindings** (a new step in "Check and plan"):

1. Read the role lines, the Codex model lines, `pi-cli` and the installed CLIs. Read `role-recommendations`.
2. For each role that is `unbound` or `unchecked`, use its preferred CLI when that CLI is installed, otherwise the other CLI at the same size. Claude's model is the table's name. Codex's model is the `codex-model-<line>` slug for the table's line.
3. When the chosen CLI has no model for the line, do not switch CLIs. Leave the role unbound and give its bind command. When neither CLI is installed, do the same for every role.
4. When `codex-models` is `unchecked`, name the line instead of a model, and pick the model after jq or Node is installed.
5. When `role-bindings` is `incompatible`, bind nothing, and say why in part 2.
6. Add the same-vendor note when all four roles, kept and proposed together, use one CLI. Add the Pi note when `pi-cli` is `ok`. On a source build the Pi note leaves out `archon provider add pi`, which fails there.

**Approving.** The agent asks for approval of part 1, then shows part 2 and asks again. A decline of either part ends `setup` with nothing installed or written. Before approving part 2 the user can ask for any change in their own words, such as "I don't want Codex", "use Opus for the implementor" or "put the tester on Pi". The agent revises the bindings and shows part 2 again. It can use any model the CLI offers or the user names. What else a request covers, such as dropping the Codex reviewer entry as well, is the agent's judgment. When a changed binding needs a provider that is not added, the role bindings' How adds it first, with `archon provider add <provider>`. That works for Claude, Codex and Pi on a release binary. A source build already has them. Another provider is the user's to install, and the agent says so.

**Applying.** After both approvals, part 1 runs as today's steps 1 to 8. Then part 2:

- Step 9 writes the reviewer list, as today.
- A new step 10 binds the roles:
  1. Run `check.sh <cli> roles`.
  2. Write nothing unless Archon is `ok`, `role-bindings` is not `incompatible`, and no approved role is still `unchecked`. The report then lists the bindings as deferred. This covers Archon deferred by step 3, and jq, Node or an Archon upgrade left for the user to run by hand.
  3. Skip any role that is now bound, including one bound only in the user's own preferences. The report lists it as kept.
  4. When a role names a Codex line, pick the newest model of that line now. When Codex lists none, leave that role for the user, with its bind command in the report, and go on with the others.
  5. Add any provider a changed binding needs.
  6. For each remaining role, run `archon ai alias set <role> <provider> <model> --effort <effort> --scope install`, one at a time. Check that each succeeded before starting the next, and stop at the first failure.

**Reporting.** The report lists all four roles, in the table's order, each with its provider, model and effort, and whether `setup` wrote or kept it. It gives the change command with `--scope user` for a role the user's own preferences decide, otherwise `--scope install`. It flags a kept binding whose provider is still not added after part 1. It has the Pi note when `pi` is on PATH. `setup` is incomplete unless every role line is `ok`. The Codex model lines and `pi-cli` never make it incomplete.

### Other files

- **`implement-on-archon`**, preflight step 8: a role resolves when `ARCHON_TELEMETRY_DISABLED=1 archon ai alias list --json` gives it an `effective` binding, or when the target's `.archon/config.yaml` binds it. The command covers the Archon home and the user's own preferences, which today's check misses. The target's file still needs its own read, because the command never reads it. If a role does not resolve, stop, name it, give its bind command and point the user to `codagent:setup`. If the command fails or prints the per-user prefs notice, and the target's file does not bind every role, stop and report the failure. The `change-launch` spec delta has the scenarios.
- **`docs/setup.md`**: setup shows its plan in two parts and binds the roles. Remove the line asking the user to bind the aliases after setup.
- **`docs/quickstart.md`**: the setup plan has two parts, and setup binds the roles.
- **`docs/roles-and-settings.md`**: the recommendation table, how to change a binding, that a binding in the user's own preferences overrides the Archon home's, and that Pi models are written `<vendor>/<model>`.

## Plan copy

This is the wording the skill should produce. It comes from a walk-through of a machine with Claude Code, Codex and Pi installed, Archon installed and no role bound. The agent adapts the details to the machine.

### Part 1

> The steps run one at a time and stop at the first failure.
>
> **Part 1 of 2: what will be installed**
>
> | Step | What | Why | How |
> | --- | --- | --- | --- |
> | 1. Install jq | jq, a command-line JSON tool. | The workflows use it to read Archon's output. | `brew install jq` |
> | 2. Install acpx | A command-line tool that starts a coding agent, such as Claude Code or Codex, and talks to it. | The crosscheck runs through it: a second coding agent reviews the spec before you build. | `npm install -g acpx@latest` |
> | 3. Add the Codex provider | An Archon plugin that lets it use Codex as the agent in a workflow step. | Workflow steps can run on Codex, signed in as you. | `archon provider add codex` |
>
> Approving part 1 doesn't install anything yet. Next I'll show you part 2, the configuration. Once you approve both parts, I'll carry out part 1 and then part 2.
>
> Do you approve part 1?

### Part 2

> **Part 2 of 2: configuration**
>
> **Crosscheck reviewers**
>
> - **What:** the list of coding agents the crosscheck uses, kept in `~/.agent-workflows/config.yaml`. A crosscheck reads the spec and never edits it.
> - **Why:** each agent on the list reviews the spec before you build, using your own login. With both Claude Code and Codex on the list, a spec written in one of them is reviewed by the other.
> - **How:** I'll add these entries to the file:
>
>   ```yaml
>   human-workflows:
>     crosscheck:
>       - cli: claude
>         effort: high
>       - cli: codex
>         effort: high
>   ```
>
> **Role bindings**
>
> - **What:** the model that each role in the Archon factory workflows runs on. There are four roles:
>   - the implementor builds the change and fixes what the reviews and tests find;
>   - the reviewer checks the work against the change's definition and reviews the code;
>   - the tester tests the change as a user would;
>   - the lead reviews the review page before it is shown to you.
> - **Why:** a role with no binding falls back to a default model without telling you.
> - **How:** for each role I'll run `archon ai alias set <role> <provider> <model> --effort <effort> --scope install`, which saves the binding in `~/.archon/config.yaml`.
>
> Here's what I recommend:
>
> - `@implementor`: Codex, `gpt-6.2-sol`, effort medium
> - `@reviewer`: Claude Code, `sonnet`, effort high
> - `@tester`: Codex, `gpt-6-luna`, effort medium
> - `@lead`: Claude Code, `opus`, effort high
>
> With these bindings, code written by Codex is reviewed by Claude.
>
> You also have Pi installed, so any role can run on it instead. To use Pi, add Archon's Pi provider with `archon provider add pi`, then bind the role with `archon ai alias set <role> pi <vendor>/<model> --effort <effort> --scope install`.
>
> You can change any of these before you approve, for example a different model or provider for a role; just tell me and I'll update the plan. You can also change a binding later with the same `archon ai alias set` command.
>
> Do you approve part 2? Once you do, I'll carry out part 1 and then part 2.

### The What and Why in `SKILL.md`

The Crosscheck reviewers row leaves the table of What and Why and becomes part 2's first section. Its new wording:

- **What:** The list of coding agents the crosscheck uses, kept in `~/.agent-workflows/config.yaml`. A crosscheck reads the spec and never edits it.
- **Why:** Each agent on the list reviews the spec before you build, using your own login. With another vendor's agent on the list, a spec written in one CLI is reviewed by the other.

The acpx row's Why becomes: "The crosscheck runs through it: a second coding agent reviews the spec before you build, without editing it, using your own login."

Role bindings get part 2's second section, with the What, Why and How shown above.

### Variations

**Only Claude Code installed.** The list becomes:

> - `@implementor`: Claude Code, `sonnet`, effort medium
> - `@reviewer`: Claude Code, `sonnet`, effort high
> - `@tester`: Claude Code, `haiku`, effort medium
> - `@lead`: Claude Code, `opus`, effort high
>
> Only Claude Code is installed, so the same vendor builds, reviews and tests the work.

**The user says "I don't want Codex"** with both installed. The agent shows part 2 again with the same list, and:

> Without Codex, the same vendor builds, reviews and tests the work.

**No model for a role.** With only Codex installed and no `luna` model listed:

> I couldn't pick a model for `@tester`: Codex lists no `luna` model. Bind it yourself with `archon ai alias set @tester codex <model> --effort medium --scope install`. Setup stays incomplete until it's bound.

**No jq or Node yet.** A Codex role names the line:

> - `@implementor`: Codex, the newest `sol` model, effort medium. I'll pick the exact model once jq is installed.

**The user asks for Pi.** The How adds the provider first:

> - **How:** I'll add Archon's Pi provider with `archon provider add pi`. Then, for each role, I'll run `archon ai alias set <role> <provider> <model> --effort <effort> --scope install` ...

**Pi with a source build.** The Pi note gives only the bind command:

> You also have Pi installed, so any role can run on it instead. Bind the role with `archon ai alias set <role> pi <vendor>/<model> --effort <effort> --scope install`.

**Bindings unreadable.** The Role bindings section is replaced by:

> I couldn't read your role bindings: <reason>. I won't bind any role this time. Run setup again once that's fixed.

**Some roles bound.** Only the unbound roles are listed. Kept roles are not shown until the report.

**Only one part.** No "of 2" in the heading. Part 1 alone is headed "What will be installed", part 2 alone "Configuration". Each ends with one question, and part 1 alone says nothing about a part 2.

### The report

> **Role bindings**
>
> - `@implementor`: Codex, `gpt-6.2-sol`, effort medium (written)
> - `@reviewer`: Claude Code, `sonnet`, effort high (written)
> - `@tester`: Codex, `gpt-6-luna`, effort medium (written)
> - `@lead`: Claude Code, `claude-opus-5-5`, effort high (kept, set in your own Archon preferences)
>
> To change one, run `archon ai alias set <role> <provider> <model> --effort <effort> --scope install`. For `@lead`, use `--scope user`, since your own preferences decide it.
>
> You also have Pi installed. To run a role on it, add Archon's Pi provider with `archon provider add pi`, then bind the role with `archon ai alias set <role> pi <vendor>/<model> --effort <effort> --scope install`.

## Decisions

**The agent recommends, and the detector reports facts.** The detector could compute the recommendation, which would give the same answer every run. But then the agent could not adapt it when the user says "I don't want Codex" or names a model. The table and the facts still fix the default. Answers vary only when the user asks.

**The table is a data file, not text in `SKILL.md`.** Next to `minimum-archon-version`, it is easy to find and edit when Codex renames its lines, without touching the instructions. It is not in the detector's code, because the detector does not make the recommendation.

**The detector reports every Codex line.** Reporting only the table's lines would make the detector read the table. Reporting all of them keeps the detector free of policy and lets the agent use another line when the user asks.

**Bindings are read with `archon ai alias list`, and before approval only when `config.yaml` exists.**

- Reading `config.yaml` directly would miss the user's own preferences, which win over it.
- Running Archon every time would create `config.yaml` on a machine that has none, before approval.
- The cost: a role bound only in the user's own preferences, with no `config.yaml`, is recommended in part 2. The recheck after approval reads the bindings even without the file, so it finds the role and skips it. Treating every machine without the file as unchecked was rejected: a new user, by far the common case, would see a hedge in place of a plain recommendation.

**Bindings are written with `archon ai alias set --scope install`.**

- Editing the YAML ourselves would skip Archon's provider check and risk breaking the file.
- `--scope user` would put the binding in Archon's database, where the user cannot see it in `config.yaml` and the docs do not point.

**Codex's models come from `codex debug models --bundled`.**

- Plain `codex debug models` can refresh over the network and needs a login.
- A list of model names written into the skill would go stale between releases.
- It is a debug command, so its output could change. When it cannot be read, the Codex roles get no recommendation, which is safe.

**The plan has two parts, and nothing runs until both are approved.**

- Choosing models is a different decision from installing tools, and part 2 needs room to explain the crosscheck and the roles.
- Installing part 1 right after its approval was rejected. A user who stops at part 2 would be left half set up.
- One combined plan was rejected because the table cannot hold the explanations.

**Kept bindings are never checked against the models offered.** A user's own choice wins. Checking would need a model list Archon does not have for Claude.

**No new tests.** The skill's text is static content, and the repository's rule forbids testing it. The detector is shell with no test suite today, and the rule against new suites holds. The live setup trial verifies the change.

## Risks / Trade-offs

- [Codex renames a line] → That role gets no recommendation, and part 2 gives its bind command. A release updates `role-recommendations`.
- [The per-user prefs notice changes wording] → The match is pinned to the minimum Archon version. A non-zero exit is caught either way.
- [`config.yaml` exists but Archon has no database yet] → Archon creates the database to add the user record. That falls under the user-record exception in the spec.
- [`codex debug models` changes or disappears] → The Codex roles get no recommendation, and the user can still name a model.
- [The agent's recommendation drifts between runs] → The table and the detector's facts fix the default. Part 2 shows exactly what will be written before approval.
- [Two approvals add a turn] → Part 2 is shown only when it has something to do. The setup trial needs a second reply.
- [`opus`, `sonnet` and `haiku` change meaning when Anthropic releases new models] → That is the point: the binding follows Claude Code's current models.

## Migration Plan

- No data to migrate. `setup` keeps every existing binding. A machine with all four roles bound sees no role bindings in part 2.
- If `.claude/skills/setup-trial/` is on `main` when the change is built, update it as `test-plan.md` says: its approve cases reply to part 1 and then part 2, and it gains the new cases. If it is not on `main`, skip it.
- When the change is archived, update the Purpose of `openspec/specs/codagent-setup/spec.md`. It still says setup takes one approval.
- Rollback: revert the plugin release. Bindings already written stay in `config.yaml` and are harmless.
