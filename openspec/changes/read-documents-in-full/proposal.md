# Proposal

## Why

When acceptance says it read something, that should be true. Today it can say so after seeing a small part of the text. This change is for the Archon pack in `factory-workflows/archon/`.

In one run (issue #158), the approved plan required two checks made by reading. The tester reported both as made and ended ready. Its session record shows otherwise:

- It printed fifteen files with one command and capped the output it would see at 1,200 tokens. The output came to 50,608 tokens, and the reply said that 49,408 of them were cut. It logged "Read each whole file".
- It printed the prompt's diff from the base branch with a cap of 3,000 tokens, and 14,494 were cut. It looked up one passage afterwards, and logged "No rule was lost".

A review bot then found two problems in that prompt.

**Cause.** The plan did say to read every file whole, and the reply did say that text was cut. The tester ignored both, so part of this is a small model taking a shortcut. The prompt makes the shortcut easy in two ways:

1. It never says that text cut from a reply was not read. The tester caps nearly every command, which is sensible for logs and help text and wrong for a document it has to read.
2. It asks for any output that might be cited to go through the command recorder. So the tester "records" a reading by printing the files through it. The recorder saves the full output whatever the tester sees, and the saved file then looks like proof of a full reading.

**How common it is.** In 14 of the 17 tester sessions recorded on one machine in December 2026, some output was cut. Most cuts were harmless. In two sessions, this run's included, the cut fell in output that held the change's approved specs or plan, which every check depends on.

**Earlier changes.** `run-planned-acceptance-checks` made the tester make every check the plan asks for, and says that a check made by reading counts. It never said what reading takes.

**A trial of the wording.** The same tester model made the two checks again, on the revision it failed on, in throwaway copies. Two sessions had the old wording and two the new wording below.

| | Approved specs that reached the tester | Said it read files it had not seen |
| --- | --- | --- |
| Old wording | 0 to 28% | both sessions |
| New wording | 100% | neither session |

With the new wording, one session read every file the check covered. The other missed one of them, and its log did not list that file as read.

**What the wording does not fix.** None of the four sessions found the bot's problems, even with the full text in front of them. Two sessions of a stronger model, with the new wording, both found one of the two, and one also found a real conflict in another prompt. So this change makes a report of reading true. It does not make a small model good at spotting contradictions.

## What Changes

- The tester reads in full the approved artifacts and every document or diff a check made by reading covers. When a reply is cut short, it reads the missing part before it relies on the text or reports the check as made. Search hits, selected lines and a saved copy do not replace reading.
- The recorder is for commands whose output shows a behavior being checked, as the spec already says. Reading documents or diffs is not recorded.
- For a check made by reading, the exploration log says what was read and compared, and cites the file and line behind each finding.
- Other output may still be capped or cut, such as logs, help text and searches.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`: adds what the tester has to read in full (the approved artifacts, and the documents and diffs a reading check covers), what the log says about a check made by reading, and that reading is not command evidence.

## High-Level Approach

Three small edits to the tester's prompt, `factory-workflows/archon/.shared/commands/acceptance-test.md`:

- a short paragraph in "Check methods" says what reading takes;
- the recorder's opening sentence is narrowed to match the spec, instead of keeping the broad rule and adding an exception;
- one sentence in "Report" covers the log.

**Why instructions and not code.** The recorder cannot see how much of its output reached the agent. The cap is set in the agent's own tool call and differs by CLI. The wording names no tool or cap, so it fits any CLI.

**How we will know.** The trial above is the evidence before the merge. Afterwards, the tester's session records are read for the next five pack runs that have a reading check or whose approved artifacts were long enough to be cut. For each, what the log says was read is compared with the text that reached the tester, not only with whether a reply was cut. A run with neither says nothing about this change.

## Out of Scope

- The model behind `@tester`. The trial shows that a stronger one finds more, but it costs more on every run and is the person's own setting. It is put to the person with these results and is not decided here.
- Making the recorder refuse, split or shorten long output.
- Checklist rows the implementor verifies by inspection. The auditor, a separate agent, checks those rows against the code again, and no false result of this kind has been seen there.
- Other steps' prompts. The tester had 67 of the 86 cuts seen in one week's sessions.
- Fixing what the trial's sessions found in the prompts of the earlier change.
- Turning off a tool's usage reporting (issue #157), and text shown to the user that is wrong (issue #112).

## Impact

- `factory-workflows/archon/.shared/commands/acceptance-test.md`.
- `openspec/specs/acceptance-rounds/spec.md`, through the archive.
- Cost: a check made by reading costs the tokens of what it covers. In the trial, tokens not served from the cache went from about 70,000 a session to about 107,000. A change with no reading check pays only for reading its own approved artifacts in full.
- No script, workflow, artifact name or setting changes, so nothing the evaluation harness reads moves.
