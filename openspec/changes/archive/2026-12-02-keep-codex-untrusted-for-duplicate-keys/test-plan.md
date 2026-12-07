# Test plan

## Outcome check

Add a test in `human-workflows/openspec/server/test/bundle.test.ts` that calls `checkFolderTrust` for Codex with a fixture record:

- the repository root is `trust_level = "trusted"`;
- a folder inside the repository is listed under its real path and under a symlink to it, one entry with no `trust_level` and the other with `trust_level = "untrusted"`;
- the folder is refused with `folder_not_trusted` whichever key comes first and whichever key carries "untrusted".

Also check that a non-text `trust_level` paired with an entry with no setting is refused with `trust_record_unreadable` in both orders.

The new test must fail on the unfixed code and pass with the fix.

## What must keep working

- "trusted" paired with "untrusted" for one folder is refused in either order, for both CLIs (existing test).
- An entry with no `trust_level` paired with a "trusted" one for the same folder still counts as no setting.
- A single trusted entry, by real path or symlink, still trusts the folder.
- A folder with no `trust_level` still falls back to the repository root, then a linked worktree's main checkout.
- Claude Code's results do not change.
- `plugin/server.mjs` matches a fresh build.

In `human-workflows/openspec/server`, `npm run lint` and `npm run check` pass.

## Acceptance limits

- Allowed: local testing only, with the existing suites, temporary fixture folders and the fake CLIs the tests already use. Installing the locked dependencies with `npm ci` is allowed.
- Services and credentials: none. No real crosscheck or reviewer run, and no paid use.
- Do not read or change the user's real `~/.codex/config.toml`, `.claude.json` or other trust records.
- No changes to outside systems, including the issue tracker.
- Cleanup: remove any temporary folders created outside the test fixtures. Do not commit `node_modules/` or `build/`.
