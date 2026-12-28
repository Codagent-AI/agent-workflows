# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`.

When acceptance checks something by running a separate agent, that check should be settled in the round that runs it, on evidence that proves the result. An extra round should mean the product needs work, not that the tester ran the check badly.

The archived change `run-planned-acceptance-checks` let the tester run separate agent sessions. It said what makes a session valid, but little about how to run one so that its result can be judged. In three recent runs of the same change definition, the testers of two runs started 12 sessions between them. Both runs took three acceptance rounds. Acceptance took about twice as long as in earlier runs and cost several times as much. The third run's tester played the agent and needed one round. The records of the two longer runs show four causes:

- **The tester could not see what the agent did.** In two rounds the tester had only the agent's closing summary. The planned check was whether the agent hit a failure, repaired it and checked again. The final files cannot show that. The proof was in the session's own record, which the tester had not kept.
- **The request left out the instructions being checked.** The plan's check was an agent following a named skill. The tester sent a plain request that did not name the skill, and the agent edited the file without reading it. That showed something about whether agents find the skill, which the plan did not ask, and nothing about the check it did ask for.
- **A badly run check cost a whole round.** The tester could have run the session again within minutes. Instead it recorded an impediment, and the workflow went through a fix step, CI and a new tester before the check was made again.
- **Some agents were not separate.** Four sessions started with a copy of the tester's whole conversation, including what was being checked and what had gone wrong before. One required check was passed that way. Each of those sessions also began with 5 to 10 times the context of a clean one.

One session also had to be repeated because the fault the tester had planted did not show, so there was nothing for the agent to repair.

## What Changes

All of these are instructions to a step that runs an agent as a check.

- **Start the agent clean.** The tested agent starts without the tester's conversation, findings or expectations. An agent that was given them does not count as separate, and its check is inconclusive.
- **Keep the session's record and judge from it.** The tester starts the session in a way that leaves a full record of what the agent did: its messages, its commands and their output. The record is kept with the run's evidence, outside scratch, and the tester decides from it, not from the agent's own summary. A tested agent that did not save its own evidence is a finding only when the instructions being checked tell it to.
- **Name the instructions unless finding them is the check.** When the check is whether an agent can follow a skill or other instructions, the request names them, as a user who wants them would. When the check is whether an agent finds or chooses them, or when they are meant to apply without being asked for, the request stays plain and does not name them.
- **Confirm a planted fault first.** When the check needs a fault for the agent to deal with, the tester confirms that the fault shows before it starts the session. Running the one check that should fail, in the throwaway copy, is setup and not an automated suite.
- **Repeat a badly run check in the same step.** When the way a check was run made it inconclusive, the tester first looks for the session's record, which may settle it. If that does not, it corrects the method and runs the check once more before its step ends, within the plan's limits. A check that showed the product misbehaving is a finding and is not repeated to get a better answer.
- **A check the tester could not run well does not cost a round.** If the repeat is inconclusive too, or cannot be made, the check stays open with its reason. It is not an impediment, because the fix step cannot repair the tester's method, so on its own it does not keep the round from being ready. The review page already lists each check the plan asked for that is still open or was inconclusive, so the person sees it and decides.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`: how a check that runs an agent is started, recorded, judged and repeated, when the request names the instructions being checked, and what an inconclusive check does to the round.
- `change-implementation`: a step that runs an agent for a checklist row or for review feedback also repeats a badly run check once before it reports the check as inconclusive. It already follows the other acceptance rules.

## High-Level Approach

```
today:     start session -> agent's summary -> cannot tell -> impediment -> fix step, CI, new round
proposed:  confirm fault -> start clean -> keep record -> judge from record
                                             |-> method was wrong -> correct it, run once more
                                             |                        |-> still unclear -> open check, shown on the review page
                                             |-> product was wrong -> finding
```

- **Wording only, with one home for the rules.** They go in `factory-workflows/archon/.shared/agent-checks.md`, which the tester, the checklist guide and the feedback step already read. No script, workflow step or setting changes, and session records go in the run's existing `evidence/` folder.
- **Say what must hold, not which command.** The document names no provider, CLI or flag. The tester picks a way to start the agent that starts clean and leaves a record. Where a built-in way to start agents cannot do that, running the agent's CLI as a command can.
- **One repeat, not a loop.** One corrected attempt covers the cases seen. More would let a tester retry until it got the answer it wanted. A later round that runs for another reason still makes open checks, as today.

**Known limit.** The tester has to follow the instructions, and these rules cannot force it. They also do not lower the cost of a session that is run well, which is the price of testing with a separate agent.

**How we will know.** Read the records of the next three runs whose test plan asks for or authorizes an agent session, including a run whose tester starts none. In each, list every session from the tester's own commands, discarded ones included. Check that each started without the tester's conversation, that its full record was kept, that its request gave nothing away, and that the result follows from the record. No round should be spent only because of how a check was run. Note which of these rules each run used, and treat a rule that no run used as unproven. If a run still loses a round to how a session was started or recorded, do not add more wording: give the tester a command that starts and records a session, or a stronger model.

## Out of Scope

- Whether the tester should run separate sessions at all, and which plans allow them.
- The tester role's model, the number of acceptance rounds, and the steps between rounds.
- Counting the usage of an agent the tester starts as a command.
- Limiting how much a tested agent does or spends.

## Impact

- `factory-workflows/archon/.shared/agent-checks.md`, which holds the rules.
- `factory-workflows/archon/.shared/commands/acceptance-test.md` and `factory-workflows/archon/.shared/commands/acceptance-handoff.md`, where they say what an open check does to the round.
- `factory-workflows/archon/.shared/verify-behavior.md` and `factory-workflows/archon/feedback/commands/address-feedback.md`, where they say what to do with an inconclusive check.
- `docs/implementing-a-change.md`, in its description of the acceptance rounds.
- `factory-workflows/archon/AGENTS.md` and `docs/workflow-reference.md`, where their tables of run files describe `evidence/`.
- No change to code, workflow files, run inputs or the define plugin. The repository does not test prompt wording, so review and the next runs are the check.
