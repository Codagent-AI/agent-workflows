# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`, with one small addition to the define plugin's test plan step in `human-workflows/openspec/plugin/`.

When acceptance ends ready, the person should be able to trust that the checks they approved in the test plan were made, and made in a way that could have failed. Today they often find on the review page that one was not. Three public issues describe this, and each has happened at least twice:

- **"Acceptance can end ready without following the instructions the change adds for an agent."** A run left out the agent behavior the change was about and ended ready. Later, another run's plan asked for a separate agent session. The tester called the script under the skill instead, and its handoff did not say the session was missing.
- **"The first acceptance round could not run its live trial inside scratch space."** Two runs each lost an acceptance round, and one also lost an approved live run and never made a second approved check.
- **"Acceptance counted live checks that could not see what they were checking."** A tester started agents with the skills hidden, asked which skill they chose, and recorded the answers as passed. When the person asked for the checks again, the feedback step told the agents what to look for and recorded five passes.

A fourth issue, "Acceptance skipped a reading check the test plan gave it", has the same cause as the first.

The records of these runs point at the pack's own instructions:

- **The scratch rule covers too much.** It says all temporary files and clones go in the tester's scratch folder, with no exception for tools the plan approves. So the tester moved the live trial's clone into scratch. Archon refused it, since the repository was already registered from its usual clone. The tester got the trial running another way, then cancelled it because Archon kept the logs in Archon's own home. It skipped the setup trial because its scripts use `/tmp`, which is inside a container.
- **Nothing makes the plan's own checks required.** The tester's required list comes from the specs. The prompt says that nobody hands it a list, and never says what to do when the plan asks for a particular check. For agent instructions it says "you are that agent", which contradicts a plan that asks for a separate session.
- **A missed check is forgotten.** Later rounds are told that the required list does not apply again. A check that round 1 could not make is made later only if the retest note happens to describe it in full.
- **Nothing says what makes a check of an agent valid.** The steps chose their own ways to keep the tested agent from changing files, and those ways hid or gave away the answer.

Earlier changes aimed at the same trust. The instruction "you are that agent" was added so that skills would be tried at all. It worked in some runs only, and it left no room for a plan that wanted more. `raise-factory-issue-bar` limited which factory problems are reported and which retests are asked for. It did not look at which checks acceptance must make.

## What Changes

In this change, the tester's **required checks** are the user-visible behaviors in the specs, or the outcome and what must keep working when there are none, plus each check the test plan asks acceptance to make.

- **The scratch rule covers only what the tester creates itself.** A tool or project script the plan approves runs the way its documentation says and keeps its files where it normally does. The tester does not redirect them, and cleans up what the tool leaves, as the plan or the documentation says. The tester's own temporary files, clones, fixtures and servers stay in scratch, and so does an output folder the tool asks the tester to choose.
- **Checks the test plan asks for are required, and made the way it says.** Reading checks count. When the plan and the tester's standing instructions differ on how to make a check, such as reading or running, or a separate agent session or playing the agent, the plan wins. It wins on nothing else: automated suites stay with the implement step and CI, the plan's limits hold, and a check still has to show what it claims. Permission to do something is not a request to do it.
- **The test plan can name them.** The acceptance envelope gets a `Required checks` line for the few checks that exploration would not make by itself, or that must be made in a certain way. Usually it says `None`. It is not a list of test cases.
- **A required check stays open until it is made.** The tester makes every required check it can before its round ends. A later round makes each one that is still open. A change that affects a check already made opens it again. The tester alone keeps track, from the plan and the earlier rounds' logs. The fix step's retest note names a check and points to the plan, and does not describe it again. The final handoff says, for every required check, which round made it or why it could not be made. A retest the person asks for on the review page still runs only what they asked for.
- **A check that runs an agent matches ordinary use.** The tested agent gets the request a user would send, its usual tools and no added hints or limits. It works in a throwaway copy, so it can change files freely. The step may stop it from outside once the behavior has shown. Before counting the check, the step confirms from the output that the agent could see what is being checked. It reports with the result anything it added, removed or changed. When that could have decided the answer, the check is inconclusive and counts as not made. This holds for the tester and for every step that updates checklist evidence or answers review feedback.
- **Playing the agent shows less.** The tester starts a separate agent session for a required check when the plan allows one. A plan that says nothing about agent sessions does not allow one. A session counts as a live run only when it changes an outside system. Without a session, the tester may follow the instructions itself, as now, and says so in the result. That shows the instructions can be followed. It does not show that an agent would find or choose them, so such a check stays not made.
- **The review page raises a required check that was not made.** The ranking step now raises any authorized live check that did not run, even when it was only allowed. It will raise a check the plan asked for that was not made, live or not, and a spec behavior that neither acceptance nor a test checked. A spec behavior that only tests checked stays on the page's list, as today. Unused permission is left alone.
- **The tester's instructions get shorter.** They state the scratch rule three times, the required list three times and the later-round rule twice, and they number the first round both 0 and 1. Each rule this change touches is stated once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-rounds`: what the scratch rule covers, which checks are required and how they are made, how a missed one carries over and is accounted for, and what makes a check that runs an agent count.
- `change-implementation`: when a checklist row is checked by running an agent, the check matches ordinary use, and an inconclusive one does not verify the row. Rows checked by reading are not affected.
- `review-handoff`: the page raises a required check that was not made, instead of an authorized live check that did not run.
- `quick-define`: a quick plan allows no agent sessions, as it allows no live runs, unless the person asked for one.

## High-Level Approach

```
scratch     today:     every file -> scratch -> approved trial redirected, refused, cancelled
            proposed:  tester's own files -> scratch; approved tools -> run as documented

required    today:     specs only, round 1 only
            proposed:  specs + checks the plan asks for -> open until made, in any round

agents      today:     each step invents its own way to keep the agent harmless
            proposed:  ordinary request, usual tools, throwaway copy -> confirmed visible -> counted
```

- **Wording only.** The change edits prompts and one step of the define plugin. It adds no workflow step, script, setting or run file.
- **Remove a rule where that works.** The live trial needs no new launcher option. It works when the tester stops redirecting it.
- **One place for the agent rule.** The tester and the steps that update checklist evidence or answer feedback read the same short document, so they cannot drift apart.
- **The gate stays as it is.** A script could compare a list of required checks with the tester's report. But the tester writes both, so the script would pass a confident wrong report. The review page's ranking and review already read the test plan, the logs and the run's records, so they are the backstop.

**Known limit.** In the first run above, the instruction was clear and the tester did not follow it. Shorter instructions may help, but this change does not prevent that. If it happens again, the next step is a stronger model for the tester role, not another rule.

**How we will know.** Read the records of the next five runs of the pack, not only their pages:

- **Checks:** compare each required check, and each agent that acceptance, a fix or a feedback round ran, with the actual commands, the tools the agent had, the output and the reported result. Each check was made as described, or is named with a reason outside the tester's control, and no agent check was counted that could not have failed.
- **Side effects:** no approved tool was redirected or cancelled over scratch, nothing it created was left behind, no round was spent with nothing to do, and no retest the person asked for grew.
- **What was not seen:** note which of the changed rules the five runs used. A rule none of them used is still unproven, and stays on the list for later runs.

## Out of Scope

- A separate Archon home for live trials. It needs its own role bindings and run store, and commands from the outer run are refused there.
- A script or an extra agent that audits what acceptance covered.
- Changing the tester role's model.
- Trimming the tester's instructions beyond the rules this change touches.
- Whether text shown to a user is accurate, which is the tester's judgment.

## Impact

- **Pack prompts** under `factory-workflows/archon/`: `.shared/commands/acceptance-test.md`, `.shared/commands/acceptance-handoff.md`, `acceptance/commands/acceptance-fix.md`, `feedback/commands/address-feedback.md`, `review-package/commands/rank-review.md` and `.shared/verify-behavior.md`, with a new shared document for checks that run an agent.
- **Define plugin:** `human-workflows/openspec/plugin/steps/test-plan.md`.
- **Docs:** `docs/implementing-a-change.md`, `docs/reviewing-a-run.md`, `docs/workflow-reference.md` and the layout in `factory-workflows/archon/AGENTS.md`.
- **No change** to scripts, workflow files, the run's inputs or the files a run writes. The repository does not test prompt wording, so review and the next runs are the check.
