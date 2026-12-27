# Design

## Context

See `proposal.md` for the motivation and `specs/define-questions/spec.md` for the behavior.

The define-openspec-change plugin's question rules live in one skill, `human-workflows/openspec/plugin/skills/ask-questions/SKILL.md`. The server adds `every_step` from `human-workflows/openspec/plugin/workflow.yaml` after each step's prompt, in both modes. It reads that file at run time, so a text edit needs no rebuild of `server.mjs`. Text outside the `{{#interactive}}` and `{{#quick}}` markers appears in both modes.

The agent writes the questions itself and the server never sees them. So the behavior can only come from instructions.

## Goals / Non-Goals

**Goals:**
- One copy of the rule, reached from every question about requirements or design in a define.

**Non-Goals:**
- Changing when either mode asks a question.
- Changing the other rules in `ask-questions`.

## Approach

1. **`human-workflows/openspec/plugin/skills/ask-questions/SKILL.md`**. Under "Write useful questions", add one bullet after "Recommend a path and briefly state the trade-off":

   > When you ask the user a multiple-choice question about requirements or design, with the question tool or in plain text, put your recommended option first. End every other option's title with "(simpler)" or "(more complex)", compared with the recommended one, such as "Keep the current spec (simpler)". End that option's description, after what it does, by saying loosely how much simpler or more complex it is, in concrete terms, such as "one extra rule in the wait script" or "one less rule in the wait script". If an option is about as complex as the recommended one, leave the label off and say so in its description.

   Also extend the skill's frontmatter `description` to say that it covers how to order and label options, so an agent that sees only the description knows the rule is there.

2. **`human-workflows/openspec/plugin/workflow.yaml`**. In `every_step`, add one line of its own after the `{{#quick}}` section and outside every mode section:

   > When this step calls for a question to the user, follow `define-openspec-change:ask-questions` for how to ask it.

3. **`docs/defining-a-change.md`**. Extend the sentence that says the agent can use `ask-questions`: in multiple-choice questions about requirements or design, the recommended option comes first, and the others are marked simpler or more complex.

The step files keep their own mentions of the skill, because they also say which questions to ask. When a step needs a question, the agent loads the skill if it has not yet, and writes the options by its rules. If the agent does not load the skill, the question is still asked, only without the labels. Nothing else depends on them.

## Decisions

- **The rule goes in the skill, and the shared text points to it.** The issue asks for the skill, and it already holds the plugin's other question rules.
  - Declined proposal finding: put the whole rule in `every_step` instead. It would always be in context, but it splits the question rules over two files and roughly doubles the shared quick prompt, which was just cut to about 65 words.
  - Declined proposal finding: fold the whole skill into `every_step` and retire it. It changes how every question rule is delivered, which is more than this change needs.
- **The issue's wording is kept, with one sentence added.** The wording is known to work. It does not say what to do when an option costs about the same, such as a different default value. Forcing a label there would invent a cost difference, so the label is left off and the description says the two are about the same. A third label was considered, but it adds a term for the user to read and says no more than the description.

## Verification

`npm run check` in `human-workflows/openspec/server` covers what code does with the text: the shipped `workflow.yaml` still loads, and its mode sections still render. No test checks the wording. A read of the rendered step text in both modes confirms the shared line is there once and outside the mode sections.

## Risks / Trade-offs

- [The agent asks without loading the skill] → The shared line is in every step's prompt, in both modes, and the skill's description names the rule. That an agent then loads the skill and follows it is not tested, because a quick define plans no live runs. The first real defines show it.
- [Quick mode asks more often because its prompt now mentions questions] → The line covers only how to ask, and only when the step calls for a question. The quick section still says when. This is not tested either.
- [The label on a design question makes the simplest option look best] → The recommended option still comes first, and the agent still states the trade-off.
