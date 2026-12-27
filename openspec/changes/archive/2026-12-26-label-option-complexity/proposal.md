# Proposal

## Why

A person answering a define question should be able to weigh the options by cost without working the cost out themselves. Today they can't: the define plugin's `ask-questions` skill only says "Recommend a path and briefly state the trade-off", so an option can be offered without saying whether it is less or more work than the recommended one. Two things cause this: the skill lacks the instruction, and some of the plugin's questions are never sent through the skill.

Paul has used the proposed instruction in his own global instructions, where it works well (issue #149). No earlier change aimed at this.

## What Changes

This change is for the define-openspec-change plugin in `human-workflows/openspec/`.

- When the define plugin asks a multiple-choice question about requirements or design, the recommended option comes first.
- Every other option's title ends with "(simpler)" or "(more complex)", compared with the recommended option. An option of about the same complexity has no label, and its description says so.
- That option's description ends by saying loosely how much simpler or more complex it is, in concrete terms, such as "one less rule in the wait script".
- The rule reaches every step in both modes, including quick mode's stop questions and the discussion of review findings.

## Capabilities

### New Capabilities
- `define-questions`: how the define plugin presents the questions it asks the user. It starts with one requirement, the cost comparison on options.

### Modified Capabilities

None. `define-step-sequencing` covers the order of the steps and the question of how to finish, and neither changes.

## High-Level Approach

Two small edits to the plugin's text:

1. Add the issue's instruction to `human-workflows/openspec/plugin/skills/ask-questions/SKILL.md`, under "Write useful questions", reworded from "me" to "the user". It applies with the question tool and in plain text.
2. Add one line to the text every step shares, `every_step` in `human-workflows/openspec/plugin/workflow.yaml`, outside the mode sections: when the step calls for a question, follow the `ask-questions` skill for how to ask it. Today the interactive proposal, specs, design and test plan steps and the quick proposal step name the skill. Quick mode's stop cases, the quick design step and the discussions of review findings do not.

Key decisions:

- The skill stays the only home of the rule. The shared line only points to it, so the shared quick prompt stays short, and it does not say when to ask, so quick mode asks no more than before.
- The existing "Recommend a path and briefly state the trade-off" line stays. It also covers questions that are not multiple choice.
- The wording follows the issue closely, because that text is known to work. One sentence is added for options of about the same complexity.

## Out of Scope

- Questions that are not about requirements or design, such as the approval gates and the question of how to finish a define.
- Questions asked by other plugins and by the Archon pack, including the review page's questions.
- Any check in the server that a question follows the rule. The server does not see the questions.
- A test of the skill's text. The repository does not test static content.

## Impact

- `human-workflows/openspec/plugin/skills/ask-questions/SKILL.md`: one added instruction, and a longer description.
- `human-workflows/openspec/plugin/workflow.yaml`: one added line in `every_step`.
- `docs/defining-a-change.md`: one sentence for users.
- `openspec/specs/define-questions/spec.md`: new, once the change is archived.
- No server code, bundle, dependency or API changes.
