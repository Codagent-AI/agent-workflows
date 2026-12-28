# Design

## Rules for every install

- npm: `--min-release-age=7` on every `npm install` and `npm update`. bun: `--minimum-release-age=604800` on every `bun install` and `bun update`. Use neither tool's exclusion option.
- Target versions are exact. Do not take a newer one, even if it has become old enough since 2026-12-27.
- No major version bump of any direct or indirect package, no new direct dependency, no new install script or permission. If an update cannot meet one of these, do not do it and report it.
- Leave `esbuild`, `smol-toml`, `yaml` and `zod` at their pinned versions.
- Keep direct dependencies pinned to exact versions in `package.json`.

## 1. Tool server (`human-workflows/openspec/server`)

1. Install the listed direct versions with `npm install --save-exact` (`--save-dev` for the dev dependencies).
2. Run `npm update --min-release-age=7` to refresh the indirect packages.
3. Confirm the lockfile resolves `hono` to exactly 4.13.27. It comes in through other packages; do not add it as a direct dependency. 4.13.28 was published 2026-12-22, so from 2026-12-29 a plain seven-day age would allow it. If the work runs that late, raise `--min-release-age` enough to keep 4.13.28 out.
4. Set the `$schema` version in `biome.json` to 2.6.11.

## 2. Archon pack (`factory-workflows/archon`)

1. Set the listed versions in `package.json` and run `bun install --minimum-release-age=604800`.
2. Refresh the indirect packages with `bun update` and the same flag. Check that the exact pins in `package.json` are unchanged. If indirect packages stay stale, regenerate `bun.lock` with the same flag.
3. Set the `$schema` version in `biome.json` to 2.6.11.

## 3. Check what is new in the lockfiles

Compare both lockfiles with `origin/main`. For every package version that is new in either one, read its publication date from the registry (`npm view <name> time --json`). Report any that is younger than seven days. Also confirm that no package crossed a major version, and that no entry gained an install script (`hasInstallScript` in `package-lock.json`, `bun pm untrusted` for bun). Record the result in the decision log.

## 4. Compatibility fixes and bundle

- Fix new lint, type or jscpd errors with simple changes. Do not raise a lint limit or add a suppression comment. If a fix would be complex or would change plugin or pack behavior, leave that update out and report it in the decision log.
- Run `npm run build` in the server folder and commit `plugin/server.mjs` with the lockfile.

## 5. Checks with OpenSpec 2.4.1

1. Install it into a temporary prefix: `npm install -g --prefix <tmp> --min-release-age=7 @fission-ai/openspec@2.4.1`. Put `<tmp>/bin` first on `PATH` for the checks. Do not change the global install. Set `OPENSPEC_TELEMETRY=0` for every real OpenSpec run.
2. Run `npm run lint` and `npm run check` in the server folder, and in the Archon folder `bun run lint`, `bun test tests/` and `bun run test:fixtures`.
3. Those suites put a fake `openspec` ahead of `PATH`, so passing them does not exercise 2.4.1. Also run the real-CLI check, OUT-2 in `test-plan.md`. Only that check supports naming 2.4.1 as tested.

## 6. Docs

If OUT-2 passes with 2.4.1, replace "tested with 1.17.0 and 2.2.0" with "tested with 1.17.0 and 2.4.1" in:

- `docs/defining-a-change.md`
- `docs/setup.md`
- `docs/coming-from-agent-runner.md`
- `human-workflows/openspec/README.md`

Leave the 2.2.0 values in tests and specs; they are inputs to the version comparison, not tested-version claims. Do not raise a minimum version. Record no acpx version as tested: the maintenance session runs the acpx setup trials on the review branch.

## Behavior changes

The work item rules first: if an update would change plugin or pack behavior, report it and leave that update out.

Beyond that, a necessary observable change is in scope only if the evidence points to one reasonable result. Use this definition and the repository's tests, docs, comments and any relevant existing specs as evidence; specs are not required. Record a forced change in the decision log. If there are multiple reasonable outcomes, write the question and the options in the blocked record and stop. Do not create or edit specs.
