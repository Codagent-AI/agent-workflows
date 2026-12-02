# Keep an explicit Codex "untrusted" when a folder is listed twice

Source: https://github.com/Codagent-AI/agent-workflows/issues/55

## Problem

Codex's `config.toml` can list one folder under two keys, such as a symlink and its real path. `projectsOf` in `human-workflows/openspec/server/src/trust.ts` merges them and keeps the first entry that does not grant trust. If that first entry has no `trust_level` and the second says `trust_level = "untrusted"`, the "untrusted" is dropped. `codexTrusts` then finds no level for the folder, falls back to the repository root (or a linked worktree's main checkout), and returns trusted when that one is trusted. So a crosscheck can start in a folder the user marked untrusted. With the keys the other way round, it refuses.

A `trust_level` that is not text is dropped the same way, which lets the check fall back when it should refuse the record.

## Outcome

When two or more keys name the same folder, an entry that sets a `trust_level` other than "trusted" is the one that counts over an entry with no `trust_level`, in any key order.

## How to tell it worked

Trust a repository root in a Codex record. List a folder inside it twice, by its real path with no `trust_level` and by a symlink with `trust_level = "untrusted"`.

- Before the fix, `checkFolderTrust` returns trusted when the entry with no setting comes first.
- After the fix, it refuses with `folder_not_trusted` in both key orders.
