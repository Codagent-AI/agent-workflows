# Test plan

No new tests are expected. A compatibility fix that changes code is covered by the existing suites. Do not add tests of static content.

## Implementation and CI

The implementor runs these on the final code, and CI runs its own jobs again:

- `human-workflows/openspec/server`: `npm run lint`, `npm run check`, `npm audit --audit-level=moderate`
- `factory-workflows/archon`: `bun run lint`, `bun test tests/`, `bun run test:fixtures`
- `node scripts/sync-versions.mjs --check`
- The project's validator

## Outcome checks

- **OUT-1, versions.** Both `package.json` files and lockfiles hold the versions in `proposal.md`, with `hono` at 4.13.27. Every version new in either lockfile is at least seven days old, or is reported. Compared with `origin/main`, there is no major version bump, no new direct dependency and no new install script or permission. `npm audit` in the server folder does not report GHSA-fchq-xxfc-3c5m.
- **OUT-2, real OpenSpec.** Drive the built `human-workflows/openspec/plugin/server.mjs` over stdio with `next_step`, in a temporary git repository on a feature branch, with OpenSpec 2.4.1 from a temporary prefix as the only real `openspec` it can reach. Run a quick define from start through finish, writing a small valid artifact at each step. It passes when every step is accepted, the guidance in the prompts comes from the real CLI, the strict validation at the finish passes, and the change is committed locally. The fixture in `server/test/helpers.ts` supplies the temporary home, the crosscheck config, trust records and stub `acpx`; remove its fake `openspec`.
- **OUT-3, docs.** The four files in the design name 1.17.0 and 2.4.1, and only if OUT-2 passed with 2.4.1.

## What must keep working

- The same define as OUT-2 completes with the installed OpenSpec 1.17.0, the minimum.
- The server still exposes `next_step`, `crosscheck`, `get_crosscheck` and `cancel_crosscheck`.
- The Archon pack's workflows and scripts behave as before.
- `VERSION`, `CHANGELOG.md` and minimum versions are unchanged.

## Acceptance Testing Envelope

- Environments and sandboxes: this checkout and temporary directories and git repositories, removed afterwards. Acceptance runs OUT-1, OUT-2 with 2.4.1 and with 1.17.0, and OUT-3. It does not repeat the automated suites, linters or validator.
- Services: the npm registry, read only, for publication dates, the audit and the temporary OpenSpec install
- Credentials and secrets: none
- Authorized effects: local files and commits in temporary directories only. No paid use and no changes to outside systems
- Live runs: 0. No crosschecks with real reviewers, no agent sessions and no Archon launches
- Required cleanup: remove the temporary repositories, homes and npm prefix
- Off limits: the global `openspec` and other global installs, the user's own crosscheck config, installed plugins and defines in progress, pushing to any remote from a test, and acpx setup trials
- Permitted substitutes: stub `acpx` and stub `gh`

## Human-Only Testing

None.
