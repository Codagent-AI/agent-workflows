# Proposal

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are from the repository root.

## Why

The review page shows the acceptance tester's command evidence as the output of commands it ran. Nothing checks that it is. In a recent run, three files listed as command evidence were not command output. The tester ran two install commands without saving their output, then typed the text into evidence files with `printf`. For a third, the launch skill never ran: a shell `if` wrote the "agent response" the evidence quoted. The round's evidence check passed all three, because it checks only the manifest's shape and that each excerpt appears in its file. The page showed them as real output, and one of its concerns repeated the false claim. A reviewer cannot tell typed text from real output, so no command evidence on a page can be fully trusted.

## What Changes

- The pack gives the tester a recorder. The tester runs each command whose output it may cite through it. The recorder runs the command and saves its full output, the command, its exit status, the revision it ran on, and a checksum of the output.
- A command evidence entry no longer gives its own command and revision. The tester gives the title, what it shows, the excerpt, and the recorded output file. The page and the ranking take the command and the revision from the record.
- The evidence check accepts a command evidence entry only when its output file has a record and the file still matches the record's checksum. An entry that fails is bad evidence, as a missing output or a wrong excerpt is today: the handoff gets the problem, and an entry still bad is left off the page and listed in the factory item for bad acceptance evidence.
- In the handoff, the tester fixes an output that was not recorded by running the command again through the recorder and pointing the entry at the new output, or by removing the entry. It never writes or edits an output or a record.
- The acceptance-test and handoff instructions say how to use the recorder and fix an unrecorded entry.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`: the tester records command evidence through the recorder; an unrecorded or changed output is bad evidence; the handoff's fix for it.

## High-Level Approach

- The recorder is a small shell script in the pack. It needs only a POSIX shell and git, so it works when Bun is not on `PATH`, as with a release binary of Archon. The pack's rule against shell scripts gains an exception for helpers an agent runs itself; checks stay TypeScript.
- The tester passes the command on standard input, so it needs no extra quoting. The recorder runs it in bash, records the revision of the branch under test whatever folder the command ran in, and uses git's blob hash of the output's raw bytes as the checksum.
- The script step that starts each acceptance round, and the one that starts a feedback round's retest, give the tester the recorder's command for that round's evidence folder, the way the CI step gives the handoff a trusted comments command. The handoff gets it too, to record a command again.
- The evidence check in `factory-workflows/archon/.shared/lib/review-media.ts` reads each entry's record and checks the checksum. Every reader of command evidence, the handoff and the page included, goes through that check, so all of them get the new problems and the recorded command with no other change.

Decisions:
- A recorder, not a check against Archon's log of the tester's commands. The recorder is provider-neutral and simple. It stops output that was retyped or made up after the fact, which is what happened. A tester that deliberately forged a record would not be caught. Checking Archon's log would catch that, but ties the pack to each provider's log format, and long outputs can be cut short there.
- An unrecorded entry is bad evidence, not a reason the round is not ready. Leaving it off the page already keeps typed text from passing as output. Making the round not ready would send it to the implementor's fix, and the implementor cannot fix the tester's evidence.

## Out of Scope

- Screenshots and journey records.
- Evidence that an agent followed written instructions, such as the launch skill. That is not a command, and the tester has to say it was not exercised.
- Making evidence problems a condition for a ready round.
- Catching a record the tester forged on purpose.
- Showing a command's exit status on the page.
- The tester editing its exploration log to remove a note that a case was not exercised.

## Impact

- Pack files: a new recorder script in `factory-workflows/archon/.shared/scripts/`; `review-media.ts` in `.shared/lib/`; the round-start scripts `acceptance/scripts/reset-round-evidence.ts` and `feedback/scripts/prepare-retest.ts`; `acceptance/acceptance.yaml` and `feedback/feedback.yaml`; the `acceptance-test` and `acceptance-handoff` commands in `.shared/commands/`; `factory-workflows/archon/AGENTS.md`; their tests and fixtures.
- Tests that write command evidence by hand change to write it with records, through a shared helper.
- Runs started before this change keep the pack they started with, so their pages are unchanged.
