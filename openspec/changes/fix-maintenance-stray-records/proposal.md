# Stray files in the cycle records do not stop maintenance

## Why

`lastStart()` in `.claude/skills/scheduled-maintenance/maintenance.mjs` reads every `.json` file in `~/.codagent/scheduled-maintenance/cycles/` as a cycle record. Any other `.json` file there, such as a prepared review answer, makes `check`, `begin` and `status` fail with "invalid cycle record", so no later cycle starts. This happened on December 28, 2026. The skill tells the session to keep prepared review answers in the cycle records, so it will happen again.

## What changes

- When looking for the last cycle's start, the script reads only files named a cycle ID followed by `.json`, using the ID format `readCycle` already requires, and ignores everything else. The script keeps one definition of that format.
- The skill's `SKILL.md` says that a cycle's trial outputs and prepared answers go in a subfolder of the cycle records named after the cycle.
- One test covers an unrelated `.json` file beside the archived cycles.

Nothing else changes. A damaged file that is named like a cycle record still fails as it does now. The real records in `~/.codagent` and the installed launchd job are not touched. This is not a release.

## Outcome and how to tell it from no change

With a valid archived cycle and an unrelated `.json` file in the `cycles/` folder of a temporary records directory:

- Before the fix, `check` records "Cannot read …: invalid cycle record" and raises a notification, and `status` exits with that error.
- After the fix, `check` and `status` succeed, and the archived cycle's start still decides when the next cycle is due.
