## DECIDE-1: Implementation audit: does the new question rule need to name factory problems as excluded?

- **Step:** audit of the implementation of `label-review-run-options`.
- **Question:** The rule in `review-run/SKILL.md` applies "when you ask individually what to do with an item" and does not name the three excluded questions. A factory problem asked about on its own (for example, when the person asks to go through everything one at a time) could be read as such a question. Is that a gap?
- **Requirement:** spec scenario "Questions that are not about what to do with an item" (a choice to file or skip a factory problem "need[s] no label"); design "Approach" (factory problems keep their current steps with no labels).
- **Decision:** Not a finding. Keep the wording. The skill treats factory problems as their own list in step 5, apart from the item questions, and that step is unchanged.
- **Alternatives:** Report it and have the skill state that batch confirmation, file-or-skip and final approval take no labels.
- **Rationale:** The spec says those choices need no label, not that a label is forbidden. The design asks for a few sentences, and their current steps are unchanged.
- **What breaks if wrong:** An agent may put "(simpler)" or "(more complex)" on a file-or-skip choice. The option ID sent is unaffected, and the person still approves the full answer.

## DECIDE-2: Acceptance round 1 — factory problem wording with a one-at-a-time preference

- Step and round: Acceptance, round 1, additional scope exploration.
- Question: Does asking about a separately listed factory problem on its own bring File issue and Skip into the shared rule's wording about “an item”?
- Requirement: The spec scenario “Questions that are not about what to do with an item” says the choices need no label. The design preserves the factory step with no labels.
- Reading tested: The factory entry remains a distinct question type even when asked on its own. The scripted exchange rendered “File issue” and “Skip” with the public-issue warning.
- Alternative: Treat every isolated factory prompt as an individual item question and label the filing choice by the public issue and triage it starts.
- Rationale: The unchanged factory-list step in `SKILL.md:20` and the fixture's separate `factory` list support the first reading. The broad wording in `SKILL.md:23` leaves the second reading possible. The walkthrough establishes what can be followed locally. Actual agent interpretation remains open.
- What breaks if wrong: The reviewer may see a work suffix on File issue even though the design keeps this question plain. This does not affect which action the reviewer selects.
- Evidence: `acceptance-synthetic-exchange-round-1.md`, “One at a time preference,” and `acceptance-synthetic-round-1.json`.
