# Design

## Context

See `proposal.md` for the motivation. All code paths below are under `human-workflows/openspec/`.

How a reviewer starts today:

- `server/src/config.ts`: `chooseCrosscheck` keeps a `claude`, `codex` or `agy` entry when `onPath(cli, env)` finds the CLI. `onPath` returns only true or false. `server/src/version.ts` uses it too, to check that `openspec` and `acpx` are there.
- `server/src/callchild.ts`: `prepareChild` builds the acpx command and writes `command.json` in the reviewer's private log folder. `spawnLogged` starts acpx with `childEnv(env)`.
- `server/src/acpx.ts`: `childEnv` copies the environment, sets the child marker and removes the lead's session variables.

What the adapters do, checked with acpx 0.23.0, `@agentclientprotocol/claude-agent-acp` 0.95.0 and `@agentclientprotocol/codex-acp` 1.13.1:

- acpx passes its environment on to the adapter.
- `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` make the adapters run the named file. The newest versions, 0.119.2 and 2.17.0, read the same variables.
- A blank value makes the adapters run their bundled copy.
- A file that does not exist fails the reviewer. acpx exits with code 1 and its error names the path.

## Goals / Non-Goals

**Goals:**

- One place decides which CLI file a reviewer runs. Availability, launch and log all use it.
- acpx's command line stays as it is.

**Non-Goals:**

- Checking the version of the CLI or of the adapter.
- Reporting the CLI's version or path in the crosscheck result.

## Approach

**Finding the CLI file (`server/src/config.ts`)**

- `findOnPath(command, env)` replaces the body of `onPath`. It returns the first executable file as an absolute path, or `undefined`. It uses `path.resolve`, so a relative `PATH` entry is resolved against the server's folder, the same folder the check uses. It does not call `realpath`. `onPath` stays as a thin check on top of it, for `version.ts` and `agy`.
- A small table maps `claude` to `CLAUDE_CODE_EXECUTABLE` and `codex` to `CODEX_PATH`. Only `config.ts` knows it.
- A new type, `ReviewerChoice`, holds an `entry` (the `CrosscheckChoice` as it is today) and an optional `executable` with `variable` and `path`.
- One function turns an entry into a `ReviewerChoice`, or into `undefined` when the entry is not available:
  - `claude` and `codex`: the path is the variable's own value, unchanged, when it is not blank, and otherwise what `findOnPath` returns. With neither, the entry is not available.
  - `agy`: available when `onPath` finds it, with no `executable`.
  - Any other agent: always available, with no `executable`.
- `chooseCrosscheck` and `resolveCrosscheck` return `ReviewerChoice` lists. `define.ts` uses the result only to refuse a start, so it needs no other change.

**Starting the reviewer (`server/src/crosscheck.ts`, `reviewer.ts`, `callchild.ts`, `acpx.ts`)**

- `StartPlan` carries the `ReviewerChoice` list. Nothing looks for the CLI again after that.
- `Reviewer` keeps `entry` as it is and takes `executable` in its `launch` options, next to `root` and `prompt`. The define's state file copies all of `entry`, so the path must not be put there.
- `prepareChild` puts `executable` on `ChildCommand` and in `command.json`. It is left out for reviewers that have none. Keep to the lint limit of four parameters.
- `childEnv` takes the optional `executable` and sets the variable to the path. `spawnLogged` passes it on. The reviewer's environment then holds the same path as the log.
- For `agy` and other agents, the environment is what it is today.

**Data flow for one reviewer**

1. `planStart` reads the config and picks the available reviewers, each with its CLI file.
2. The tree snapshot and the second trust check run, as today.
3. `prepareChild` builds the acpx command and writes `command.json` with the CLI file.
4. `spawnLogged` starts acpx with the variable set. acpx starts the adapter, and the adapter runs that file.

**Failures**

- Neither an override nor a CLI on `PATH`: the entry is not available, as today.
- The CLI disappears after step 1: the variable still names it, so the adapter fails and names the path. The reviewer never runs another copy.
- A wrong override, or a CLI and an adapter that do not work together: acpx exits non-zero, and the existing outcome code reports `failed` with its message.

**Codex as the lead (`plugin/.codex-mcp.json`)**

- `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` join `env_vars`.

**Docs**

- `docs/crosschecks.md`: Claude and Codex reviewers run your installed CLI. Update the CLI to get its new models. The two variables name another CLI. Correct the sentence on when an entry is available. In "Limits and cautions", say that an acpx config that replaces the `claude` or `codex` command decides for itself which CLI runs.
- `docs/troubleshooting.md`, under "A reviewer failed": the CLI and the adapter may not work together. If the message says the CLI is too old, update the CLI. If the CLI is newer than the adapter can handle, first update acpx, which may ask for a newer adapter. If that does not help, install the newest adapter, `@agentclientprotocol/claude-agent-acp@latest` or `@agentclientprotocol/codex-acp@latest`, with the same global npm prefix as acpx. acpx looks for an installed adapter only in the `node_modules` folders above its own files, not on `PATH`. For an acpx that setup put in `~/.local`, that is `npm_config_prefix="$HOME/.local" npm install -g <package>`. Also say that acpx then keeps using that installed adapter, whatever acpx's version, until the user updates or removes it. The "Codex" and "Logs" parts there also name the new variables and the CLI path.

**Build and checks**

- Run `npm run build` in `server/` and commit `plugin/server.mjs`. `npm run lint` and `npm run check` must pass.
- Do not change `VERSION`. Only a release PR does.

## Decisions

**Set the adapters' variables, and keep acpx.** The alternatives were:

- Update acpx or the adapters. They fall behind again at the next CLI release.
- Pin a model version in the config. The user would have to change it at every release.
- Start `claude` and `codex` without acpx. That brings back separate launch and output code for each CLI, for no gain.

**Set the variable in the plugin, not in the user's shell.** Every machine gets the fix with the plugin update. A shell setting would be one more thing to set up on each machine, and Codex would not pass it on.

**Set only the variable for the reviewer's own CLI.** The other one has no use there, and a reviewer's environment stays close to the user's own.

**Find the CLI once per crosscheck.** A second lookup at launch could find another copy if an update runs in between, and the log or the availability check would then be wrong. One lookup also needs no extra error path.

**Leave custom acpx commands alone.** The docs already say that the plugin honors the user's acpx config. A user who replaced the command chose their own launcher. Refusing it would break working setups. For these, the log shows the CLI file the plugin asked for, not proof of what ran.

**Do not follow links.** Version managers put links to one shared program on `PATH`, and that program picks the tool from the name it was called by. The real path would break them.

**Do not check an override first.** The adapter's own error already names the file. A check here would add a second message for the same problem. Skipping the reviewer would hide the user's mistake.

**No fallback to the bundled copy.** A fallback would hide that an older model did the review.

## Risks / Trade-offs

- [A new CLI does not work with an old adapter] → The reviewer fails with the adapter's message, and the troubleshooting page says how to update the adapter. The other reviewers still finish.
- [The CLI on the server's `PATH` differs from the one in the user's terminal] → The server gets its `PATH` from the CLI that leads, so the two are normally the same. `command.json` shows which file was used, and the override fixes it.
- [An adapter stops reading its variable] → The reviewer would go back to the bundled copy without a sign. Both adapters use the variable for their own support, and one documents a minimum CLI version for it, so this is unlikely. The live check in `test-plan.md` catches it for the versions tested.
