# Design

## Context

See `proposal.md` for why. The change is for the Archon pack in `factory-workflows/archon/` and one step of the define plugin, `human-workflows/openspec/plugin/steps/test-plan.md`. Paths below start at `factory-workflows/archon/` unless they start with `docs/`, `openspec/` or `human-workflows/`.

Current state that shapes the approach:

- **The tester's prompt has two layers.** `.shared/commands/acceptance-test.md` opens with rules written for the workflow. Below "Acceptance preparation instructions" it repeats many of them in general form, for a caller that no longer exists. The scratch rule appears in the opening, in "Scratch space" and in "Out of scope". The coverage floor appears in the opening, in "Coverage floor" and in "When to stop". The later-round rule appears in the opening and in "After a fix".
- **It calls the first round "Round index 0".** Rounds are numbered from 1 everywhere else.
- **One prompt, two uses.** The acceptance rounds and the feedback round's Retest both run `acceptance-test` and `acceptance-handoff`. Only the Retest passes `journeys`.
- **The logs carry the history.** Each round's `exploration-log.md` lists the floor items and what became of them. The workflow keeps earlier ones as `exploration-log-round-<n>.md`. `exploration-plan.md` is overwritten each round.
- **Who reads `verify-behavior.md`.** Every step that updates the checklist: implement, continue, the audit fixes, the review fix, the acceptance fix, the pull request fix and the feedback step. The tester does not.
- **Fresh sessions read shared documents through `$PACK_DIR`.** `factory-problems.md` is the precedent for a short document that several prompts point to.

## Goals / Non-Goals

**Goals:**

- One home for each rule, and every prompt that touches the rule agrees with it.
- `acceptance-test.md` ends up with fewer words than it has now, 3,990.
- Rules say what must hold and leave the method to the agent.

**Non-Goals:**

- A change to any script, workflow file, output format, setting, input or run file.
- A general rewrite of the tester's prompt. The sections on sizing, targeting, evidence and blame stay as they are.

## Approach

### 1. Where each rule lives

This table is the checklist for the edits. Before finishing, search the pack, `docs/` and `human-workflows/` for each rule once more, and fix any file that still says otherwise.

| Rule | Stated in | Also edited to agree | Relies on it, no edit |
| --- | --- | --- | --- |
| Scratch is for the tester's own files | `acceptance-test.md`, "Scratch space" | the opening and "Out of scope" of the same file | `reset-round-evidence.ts`, which makes the folder |
| What the required checks are, and that the plan decides the method | `acceptance-test.md`, "Required checks" (was "Coverage floor") | in the same file: the opening, the "A first pass has two parts" paragraph (delete it), "Size exploration beyond the floor", "Before blaming the environment", "When to stop", the paragraph after it on signs of drift, and "Report". Also the test plan step | `triage/commands/triage.md` |
| A required check stays open until it is made | `acceptance-test.md`, "Required checks" | the opening and "After a fix" of the same file, `acceptance/commands/acceptance-fix.md` | `checkProgress` in `.shared/lib/acceptance.ts` |
| The handoff accounts for each one | `.shared/commands/acceptance-handoff.md`, item 3 | none | the feedback round's Retest, which uses the same prompt |
| A check that runs an agent | `.shared/agent-checks.md` (new) | `acceptance-test.md`, `.shared/verify-behavior.md`, `feedback/commands/address-feedback.md` | every step that follows `verify-behavior.md` |
| A required check that was not made reaches the page | `review-package/commands/rank-review.md` | `docs/reviewing-a-run.md` | `review-package/commands/review-page.md` |

The edits to `rank-review.md` are to its "Not tried live" paragraph and its evidence paragraph.

### 2. The scratch rule

"Scratch space" keeps the safety checks on the folder and the rule for the tester's own files. It adds:

- An approved tool or project script runs with its documented defaults and keeps its files where it normally does. The tester does not redirect it, and files outside scratch are not a reason to stop or skip it.
- An output folder the tool asks for goes in scratch.
- The tester cleans up what the tool leaves, as the plan or the tool's documentation says.

The opening keeps the scratch folder's path in its list of inputs and drops its own copy of the rule. "Stop every server and long-running command you started" stays.

The live trial then works with no code change. Its launcher uses the clone Archon already has registered, and the run lives in the same Archon home as the outer run. So the trial's commands recognise the run they come from, and the role bindings are already there. The plan's own limits still apply, such as leaving other runs alone.

### 3. Required checks

"Coverage floor" becomes "Required checks". It says, once:

- The list is each user-visible behavior the specs add or change, or the outcome and what must keep working when there are none, plus each check the test plan asks acceptance to make. The plan may ask under `Required checks` or anywhere else in the envelope. Permission alone is not a request.
- A check made by reading counts. The sentence that forbids planning a long list of cases stays about exploration only.
- The plan decides how its check is made. It does not change the limits, who runs automated suites, or what counts as evidence.
- Make every one this round can. "Out of budget" is still not a reason.
- In a later round, take the open ones from the earlier logs. A change that affects a check already made opens it again. Make the open ones, along with what the retest note names. Read how to make each one in the test plan.
- When `journeys` is present, none of this applies. The retest runs those journeys only, and open checks do not make it not ready.

The exploration log keeps listing each required check with where it was made or why not, for every round so far. That list is what the next round's tester and the handoff read, so no new file is needed. Item 3 of the handoff names an earlier round for a check only when nothing since then affects its result. On a review page Retest, item 3 covers the selected journeys only.

A check that something in the run stopped, such as a broken setup, is an impediment, as today. The round is not ready, and the fix can repair the setup. A check stopped for a reason nobody in the run can change does not hold the round back. It is named with its reason, and the page raises it.

`acceptance-fix.md` gets one sentence where it describes the retest note: when the note names a check from the test plan, name it and point to the plan without describing how to make it. The step still does not audit the tester's records.

### 4. A check that runs an agent

`.shared/agent-checks.md` is new and about 150 words. It holds the rules in the specs:

- run an agent only when the test plan or the person's request allows it, and never because nothing forbids it;
- the plain request a user would send, the usual tools, no added hints or limits;
- a throwaway copy, so edits are harmless, and stopping from outside once the behavior has shown;
- confirm from the output that the agent could see what is being checked;
- report anything added, removed or changed, and what makes a check inconclusive;
- following the instructions yourself never shows that an agent would find or choose them.

It names no provider, CLI or flag. The plan's limits still hold. An agent session is not a live run unless it changes an outside system, so `Live runs: 0` does not rule one out, and `live-runs.md` does not list it. When a limit makes a valid check impossible, the check is reported as not made.

`acceptance-test.md` keeps one rule of its own beside the pointer, in place of "you are that agent": start a separate session when the plan allows one, otherwise follow the instructions yourself and say so with the result. It is not in the shared document because the other steps may not play the user.

Three prompts point to the document: `acceptance-test.md`, `verify-behavior.md` in "Recording evidence", and `address-feedback.md`, where a request may name no checklist row. An inconclusive check leaves its row `not verified`, and a feedback response for it is `declined` with a note, since work remains.

### 5. The test plan step

`human-workflows/openspec/plugin/steps/test-plan.md` changes like this:

- Outside the mode sections, one paragraph after the envelope list. Name under `Required checks` the few checks acceptance would not make by exploring or that must be made a certain way, with what each checks and how. Write `None` otherwise.
- "The plan's job is to say what that pass is allowed to do, not what it must check" goes. It contradicts the new line.
- In the interactive section, "write in the envelope that the acceptance pass may do it, and the pass does it" goes too, because permission alone is no longer a request. When the user agrees, the plan authorizes the effect, and names the check under `Required checks` when acceptance must make it.
- Also in the interactive section: when a change adds instructions for an agent, ask whether a separate agent session should try them. A quick define does not raise this. Its rule on live runs already says to allow only what the person asked for and to say what is left untested. That rule covers agent sessions too, and says so.
- A `Required checks` line in the artifact template, and a `Live runs` line, which the text already asks for and the template lacks.

"Do not enumerate acceptance test cases" stays. A quick plan can still ask for a reading check, and says what is left untested.

The define plugin's server embeds none of this text, so its bundle does not change.

### 6. The review page

`rank-review.md` changes which gaps become a concern: a risk area nobody tried, a check the plan asked for that is still open or was inconclusive, or a spec behavior that neither acceptance nor a test checked. A spec behavior that only tests checked stays on the "Not tried live" list. An authorized live run that was not used is no longer a concern.

The script drops an item with no source or no committed link. So a concern for a check uses the checklist codes it covers, or `plan-check:<slug>` when no row covers it, with the same slug in every round. It links to the lines of `test-plan.md` that ask for the check, or to the spec. The script accepts this today. The evidence paragraph lists required checks beside risk areas and live checks. The tiers do not change.

### 7. Docs

- `docs/implementing-a-change.md`, step 10: acceptance also makes the checks the plan asks for, and a later round makes any still open.
- `docs/reviewing-a-run.md`, the tiers table: a check the plan asked for that was not made is a concern.
- `docs/workflow-reference.md` and `AGENTS.md`: the lists and counts of shared documents.

## Decisions

- **Change the scratch rule instead of giving the live trial its own Archon home.** A separate home would need role bindings, a run store and a clone for each trial. Commands from the outer run are refused there. It would not help the setup trial or any other project's tools.
- **Keep the gate as it is.** The tester writes both the list and the result, so a script would confirm a confident wrong report. The ranking and the page review already read the plan and the run's records.
- **The tester alone tracks open checks.** The alternative was to have the fix step describe each missed check in the retest note. That copy is what lost the separate session in the run that prompted this change.
- **One shared document for agent checks.** Stating the rules in both `acceptance-test.md` and `verify-behavior.md` would let them drift. Pointing the tester to all of `verify-behavior.md` would give it rules about a checklist it does not keep.
- **A line in the plan, and a rule that does not depend on it.** The line makes the request plain to whoever writes and approves the plan. The tester's rule covers older plans and triaged ones, which have no such line.
- **An agent session needs permission, and is not a live run.** A live run means a change to an outside system, and its count protects those systems. A session in a scratch project changes none. Counting it would change what the record means for every step. What a session costs is model usage, which the person controls by allowing it.

### Review findings declined

- **Add the new line to the triage step's test plans.** A triaged plan already names the outcome check and what must keep working, and both are required checks. The tester's rule covers any other check a plan asks for, with or without the line.
- **Add the agent rule to the audit.** The audit already checks that each row's evidence proves its claim, and it reads only what the implement step recorded. The rule reaches that step through `verify-behavior.md`.
- **Add the agent rule to the page review.** It already asks whether each piece of evidence shows what the tester claims, against the run log. In the run described above, the first review page showed that the skills had been hidden.
- **Count agent sessions against `Live runs`.** See the last decision above. The finding was right that the plan's silence must not allow a session, and that rule was added.
- **Raise only checks the plan asks for, and never an unchecked spec behavior.** That would leave a skill nobody tried off the page when the plan does not name it. Behaviors a test covers stay on the list, which was the concern.
- **Move the tester to a stronger model now.** The instructions were missing or contradictory in most of these cases, so they come first. The known limit above says when to revisit this.

## Risks / Trade-offs

- [The tester ignores a clear rule] → Fewer and shorter rules, and the page raises a required check that was not made. If it still happens, the next step is a stronger model for the role.
- [Plans start listing every test case under `Required checks`] → The step says what belongs there and that `None` is usual. The person sees the list before approving it in an interactive define.
- [An approved tool leaves something behind] → Cleanup is part of the rule, and the plan names it. The five-run reading looks for leftovers.
- [Agent sessions cost more] → Only a check the plan asks for or a spec behavior needs one, and only within the plan's limits.
- [A shorter prompt loses a rule] → The implementor compares the old and new text of each merged section, and the audit reads the diff for a dropped rule.
- [No run has used the new wording when this merges] → The repository does not test prompt wording. The proposal says how the next five runs are read, and which rules stay unproven.

## Verification

- `openspec validate` on the change.
- The pack's existing tests, fixtures and lint, and the define plugin's `npm run check`, still pass. No test is added, because no code changes and static content is not tested.
- For each row in the table above, read every file it names and confirm they agree.
- `wc -w` shows `acceptance-test.md` below 3,990 words.
