# Routine dependency maintenance, cycle 2026-12-27

## Why

The define plugin's tool server and the Archon pack's development tools have newer releases that are at least seven days old. The tool server's lockfile also holds hono 4.13.18, which advisory GHSA-fchq-xxfc-3c5m covers (Dependabot alert on that lockfile).

## What changes

- `human-workflows/openspec/server` (npm): `@modelcontextprotocol/sdk` 1.32.2 to 1.32.3, `@types/node` 26.6.6 to 26.6.12, `@biomejs/biome` 2.6.6 to 2.6.11, `jscpd` 5.4.3 to 5.4.4, `typescript` 7.0.2 to 7.1.2, indirect `hono` 4.13.18 to 4.13.27, and the other indirect packages refreshed within their declared ranges.
- `factory-workflows/archon` (bun): `@biomejs/biome` 2.6.6 to 2.6.11, `@types/bun` 1.4.4 to 1.5.0, `jscpd` 5.4.3 to 5.4.4, `typescript` 7.0.2 to 7.1.2, and indirect packages refreshed within their declared ranges.
- The committed tool server bundle, `human-workflows/openspec/plugin/server.mjs`, is rebuilt.
- Simple compatibility fixes the updates need.
- The docs and READMEs name OpenSpec 2.4.1 in place of 2.2.0 as a tested version, if the checks with 2.4.1 pass.

Plugin and pack behavior does not change. Minimum versions, `VERSION` and `CHANGELOG.md` do not change. This is not a release.

## Outcome and how to tell it from no change

- Both `package.json` files and lockfiles hold the versions above. Before the change they hold the old ones.
- The tool server's lockfile holds `hono` 4.13.27, and `npm audit` there no longer reports GHSA-fchq-xxfc-3c5m.
- The committed bundle matches a fresh build from the updated dependencies.
- The built server completes a define with the real OpenSpec 2.4.1 CLI, and the "tested with" text reads 1.17.0 and 2.4.1.
- Lint, type checks, tests and fixtures pass in both folders.
