# Design

## Script

In `.claude/skills/scheduled-maintenance/maintenance.mjs`:

- Move the cycle ID pattern now written inline in `readCycle`, `^\d{4}-\d{2}-\d{2}(-[2-9]|-\d{2,})?$`, into one module-level constant, unchanged. `readCycle` tests `cycle.id` against it.
- In `lastStart()`, read an entry of `cycles/` only when its name is a cycle ID followed by `.json`, testing the part before `.json` against the same constant. Skip everything else, including other `.json` files such as `2027-01-04-choices.json`, the Markdown logs and subfolders.

`lastStart()` is the only place that lists the folder. `readCycle` itself does not change, so a damaged file named like a cycle record, and a damaged `open.json`, fail as before. `begin`, `status` and `check` need no change of their own. `nextId` looks up exact names and is unaffected.

## Skill text

In `.claude/skills/scheduled-maintenance/SKILL.md`, say in a few words that a cycle's trial outputs and prepared answers go in a subfolder of the cycle records named after the cycle (`cycles/<cycle ID>/`, beside the cycle's log). The natural place is the sentence in "Update agent-workflows" that reads "Keep outputs and prepared review answers in the cycle records and copy no credentials." Edit no other instruction. Undecided issue text stays where the skill already puts it.

## Test

Add one test to `factory-workflows/archon/tests/scheduled-maintenance.test.ts`, using the helpers it already imports. Save a valid archived cycle under `cycles/`, write an unrelated `.json` file beside it, and run `check`. Assert that the check is not stopped and that the archived cycle's start still decides: no prompt before 14 days have passed, and a start prompt once they have, with no failure notification. The test must fail without the script fix. Do not test the skill's text.

## Behavior changes

A necessary observable change is in scope only if the evidence points to one reasonable result. Use this definition and the repository's tests, docs, comments and any relevant existing specs as evidence; specs are not required. If a change is forced, record it in the decision log. If there are multiple reasonable outcomes, write the question and the options in the blocked record and stop. Maintenance implementation never creates or edits specs.
