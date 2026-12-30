# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`.

When acceptance ends ready, the person should be able to trust that every check they approved was made on code it still holds for, or is named as open with a reason the run could not remove. Today a run that needs a second acceptance round often breaks that. The later round tests only the last fix, drops the required checks that are still open, and ends ready.

The specs already forbid this: a required check stays open until it is made, and each later round makes the open ones. In the records of recent runs, all eight that had more than one acceptance round broke the rule. In one, round 1 left a required check unmade and part of another untested. Round 2 tested one fixed behavior and reported ready.

The records show two causes, both in the tester's instructions:

- **The tester is not told which kind of round it is in.** Ordinary rounds and the retest a person asks for on the review page share one prompt. It opens with "If the selected journeys below are present, this is a review retest" and then shows the list, which is empty in an ordinary round. A later round also has a file named `acceptance-retest-reason.txt`, in which the fix step names what to retest. Testers took that file for the selection. Their logs say "this is a review retest limited to the selected journey", and one says the user asked for it. The prompt then tells a review retest to ignore open required checks, so the tester did as it was told.
- **The ban on test suites is read too widely.** Acceptance must not run the project's suites, linters or validator. One tester skipped a required check of an agent following a skill because the skill's own steps run a verifier. The ban is about how the tester checks the change, not about what a tested agent or the product does.

The archived change `run-planned-acceptance-checks` made open checks carry over into later rounds, and exempted review retests. It changed the rule but left the tester to work out which kind of round it was in. It said that if a tester ignored a clear instruction again, the answer was a stronger model and not another rule. This is a different case. The instruction is not clear, and testers misread it the same way in run after run.

## What Changes

- **The workflow tells the tester what the round covers.** The acceptance rounds say it is an ordinary acceptance round and what that includes. The review page's retest says it is a review retest and gives its journeys. A tester in an ordinary round no longer reads anything about review retests, so there is no exception to misapply.
- **Open checks come first in a later round.** The tester starts from the earlier rounds' logs and findings, and lists the required checks that are still open or that a change has reopened, before it sizes anything from the latest fix.
- **The fix step's retest note adds to an ordinary round and never limits it.** The round still makes every open required check, reproduces earlier findings and explores the new changes.
- **An ordinary round is not ready while a required check is open without an accepted reason.** The accepted reasons stay as they are: something outside the run's control, or an agent check that was still inconclusive after its repeat or with no repeat allowed. "This round only retested the fix" is not one. The rule applies when the tester reports ready before the CI wait, while it can still make the check, and again at the handoff.
- **The ban on suites is about purpose.** Acceptance does not run the project's suites, linters or validator to check the change. Running one as part of using the product, or because the instructions being checked call for it, is allowed within the plan's limits. That holds for an agent under test, for a tester who follows the instructions itself, and for a command the change delivers. The ban is not a reason to skip a required check.

Review retests keep their behavior: they run only what the person chose, and open required checks do not affect them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`: the tester is told what the round covers, a retest note does not limit an ordinary round, an open required check needs an accepted reason before the round can be ready, and the suite ban does not stop a required check that uses the product or follows its instructions.

## High-Level Approach

```
today:     empty journey list + retest note -> tester guesses "review retest" -> open checks dropped -> READY
proposed:  workflow says "ordinary round"   -> open checks + note + new changes -> READY, or open for a named reason
```

- **Each caller states the round's scope.** The two workflow steps that run the tester already pass it different inputs. Each now passes a short text saying what the round covers, and the review retest's text includes its journeys and its exceptions. This replaces the journey list the prompt has to interpret today. The handoff continues the same session, so the scope still applies there.
- **One shared prompt stays.** Splitting it into two prompts and a shared guide would also keep the exception out of ordinary rounds. It would move about half of a long prompt and give every tester another document to read. Moving only the exception to its caller gets the same result with less change.
- **The gate stays as it is.** Checking coverage in a script would mean matching requirements, reopened checks and reasons written as prose, which is fragile. The review page's ranking already reads the plan and the logs and raises a required check that was not made.
- **No script, setting or run file is added.**

**Cost.** Later rounds will do more work than they do now, because they stop skipping checks. A run whose first round made every check it could should change little.

**How we will know.** Read every acceptance round of the next runs, round 1 included, until three runs have had more than one round. For each, work out the required checks from the approved specs and test plan, and compare them with what the tester's saved commands, sessions and output show, not only with its log. Each check was made, still holds from an earlier round, or is open for an accepted reason. No check was skipped because an agent or the product runs tests. Also read the next review retest and confirm that it ran only the chosen journeys. Note which changed rules each run used, and treat a rule that none used as unproven. If later rounds still drop open checks, use a stronger tester model instead of more wording.

## Out of Scope

- What a review retest covers.
- Which checks are required, and how the plan names them.
- Renaming `acceptance-retest-reason.txt`. Its name matters less once ordinary rounds say nothing about review retests and the prompt says the note only adds work.
- What test plans may ask of acceptance. Plan writers already ask for checks of this kind.
- The tester role's model, the number of rounds, and the steps between rounds.

## Impact

- **Workflow files** under `factory-workflows/archon/`: `acceptance/acceptance.yaml` and `feedback/feedback.yaml`, the inputs they give the tester.
- **Prompts** under `factory-workflows/archon/.shared/commands/`: `acceptance-test.md` and `acceptance-handoff.md`.
- **Docs**, where they describe later rounds or the suite ban.
- No change to scripts, settings, or the files a run writes.
