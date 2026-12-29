# Proposal

## Why

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`.

The outcome to reach: in every quick define, the person confirms what will be built before the agent specifies, designs and launches it, and still does not have to approve anything else.

Today a quick define goes from the request to a launched implementation without showing the person the proposal. The person first sees how the agent understood the request in the summary, after the run has started. If the agent chose the wrong scope or approach, the specs, the design, the second crosscheck and an implementation run have already been spent on it.

The cause is a rule, not a gap: the `add-quick-define` change removed every approval so that small changes would not cost the person attention at each step. It relied on the crosschecks, the five cases where the agent stops to ask, and the summary to catch a wrong decision. None of these shows the person the direction while it is still cheap to change. The proposal is the one document where a short look settles the direction, so it is the one approval worth bringing back.

## What Changes

- After the proposal crosscheck, once the agent has applied the findings it agrees with, a quick define shows the person the reviewed proposal and waits for their confirmation. It does this every time, however small or clear the change is.
- The agent shows it in the conversation, briefly: the outcome, what changes, the approach, what is out of scope, the assumptions and defaults it chose, the findings it declined, any reviewer that failed, any doubt about whether the change is worth making, and whether the change will have no specs. It gives the path of the full file.
- If the person asks for changes, the agent makes them, shows what changed, and asks again. It does not run the crosscheck again, unless the person asks for that or their changes replace the approach the reviewers read.
- The define does not go on to the next step until the person confirms.
- What the person confirmed stands for the rest of the define. A later finding that would reverse it is declined, recorded in `design.md` and named in the summary. If it turns out to make the change impossible, the agent stops to ask. Decisions made before a handover to quick mode already work this way.
- When an interactive define is handed over to quick mode during the proposal step, the agent asks for the confirmation unless the person already approved the proposal as it stands after its review. An approved draft that the review left unchanged counts as approved. When it is handed over at a later step, the agent does not ask, because the person already approved the proposal.
- Everything after the proposal stays as it is: no approval of the specs, design, test plan or review updates, no question about how to finish, and the same five cases where the agent stops to ask.
- The `quick-define` skill's description, the README and the docs say that quick mode asks for this one confirmation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `quick-define`: quick mode asks the person to confirm the reviewed proposal, and decides the rest without approval after that. What they confirm stands.
- `live-test-allowance`: its reason for naming live tests in the summary, that a quick define asks for no approval, becomes that it asks for no approval of the test plan.

## High-Level Approach

- **Change the quick instructions only.** The confirmation goes in the quick section of the proposal step, after the crosscheck findings are handled and before the call that completes the step. The shared quick rule, which every step returns, gets this one exception. It also says that the confirmed proposal stands, so later steps and later sessions get that rule too. Interactive text does not change.
- **No server change.** The server does not check that the person confirmed, just as it does not check approvals in an interactive define. A recorded confirmation would only be the agent's own claim.
- **Confirm after the review, not before.** The person reads one version, with the reviewers' corrections already in it. The cost is that a wrong direction is caught after one crosscheck instead of before it.

Alternatives considered:

- Confirm the draft before the crosscheck. This saves a crosscheck when the direction is wrong, but the review can then change what the person confirmed, so they would need to look twice.
- Ask only when the agent is unsure or the change is large. The agent would judge its own understanding, and that is what the confirmation is there to check.
- Use `define` when a confirmation is wanted. It also asks for approval of the specs, design, test plan and review updates.

## Out of Scope

- Any other approval in quick mode, and any change to when it stops to ask.
- A setting that turns the confirmation off.
- Changes to interactive defines, the server, the crosscheck, or the `codagent-archon` plugin.

## Impact

- `human-workflows/openspec/plugin/workflow.yaml` and `steps/proposal.md`: the quick sections. The step file now holds a doubt about the change's value for the end summary, and will raise it at the confirmation.
- `human-workflows/openspec/plugin/skills/quick-define/SKILL.md`: the description.
- `human-workflows/openspec/README.md` and `docs/defining-a-change.md`.
- `human-workflows/openspec/AGENTS.md`: its rule that approval instructions belong only in interactive sections gets this exception.
- A quick define can no longer run from request to launch unattended. It waits at the proposal until the person answers.
- No new dependencies, and no change to saved progress. A quick define already past the proposal step is not affected.
