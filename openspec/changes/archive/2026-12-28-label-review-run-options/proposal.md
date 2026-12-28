# Proposal

## Why

This change is for the codagent-archon plugin in `human-workflows/archon/`.

When a person decides a review round in conversation, they should see at a glance which options are less work than the recommended one and which are more. Today they have to work that out or ask.

The define plugin already does this. Its `ask-questions` skill puts the recommended option first, and ends each other option's title with "(simpler)" or "(more complex)". The `define-questions` spec limits that rule to questions asked during a define. The `review-run` skill has its own rule for questions, which asks only for lettered options and both recommendations. In a recent review the options came without the labels, and the person had to ask for them.

## What Changes

- **Where.** The rule covers each multiple-choice question that `review-run` asks individually about what to do with an item, including an item the skill raised itself.
- **Order.** The option the skill recommends comes first. The factory's recommendation stays marked as the factory's, whether the two agree or not.
- **Labels.** Each other option that is less or more work ends its title with "(simpler)" or "(more complex)", compared with the skill's recommended option. Its description ends by saying loosely how much, in concrete terms. Work includes what the choice starts, such as another round, a retest or only a filed issue, as well as the size of the edit. An option of about the same work has no label, and its description says so. A free-text Other has no label.
- **Guide.** `docs/reviewing-a-run.md` mentions the labels where it describes a review in conversation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `conversational-review`: how the options of a question about one item are ordered and labelled.

## High-Level Approach

Add the rule to the part of `human-workflows/archon/plugin/skills/review-run/SKILL.md` that says how to ask an individual question.

- **The rule is written in the skill, not linked.** The two plugins are installed separately, and a skill reaches only files inside its own plugin. A person can have `codagent-archon` without the define plugin, so `review-run` cannot rely on `ask-questions`.
- **Compared with the skill's own recommendation.** The skill gives a second opinion, so its pick is the one the person is weighing. The published data lists the factory's recommendation first, so the skill reorders the options when the two differ.
- **Two orders are kept apart.** The skill says that the first option in the round's data is the factory's recommendation, and its example says "The factory recommends option A". Both are reworded so that they still hold when the skill shows another option first. Answers use option IDs, so the order shown does not affect what is sent.
- **Other questions keep no labels.** The batch confirmation, the choice to file or skip a factory problem, and the final approval offer no choice between amounts of work.

**How we will know.** In the next review done in conversation that asks about an item on its own, read the questions and check their order, labels and attribution. Do it once where the skill agrees with the factory and once where it does not. The repository does not test prompt wording.

## Out of Scope

- The questions on the published review page, and the factory step that writes them.
- The define plugin's rule and its `ask-questions` skill.
- Which items the skill asks about, and in what order.

## Impact

- `human-workflows/archon/plugin/skills/review-run/SKILL.md`
- `docs/reviewing-a-run.md`
- `openspec/specs/conversational-review/spec.md`, through this change's delta
- No code, script or workflow changes.
