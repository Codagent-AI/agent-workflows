# Design

## Context

See `proposal.md` for the motivation. The whole change is wording in one skill, `human-workflows/archon/plugin/skills/review-run/SKILL.md`, and one guide.

- The skill's second paragraph says that each question's first option in the round's data is the factory's recommendation. That stays true of the data.
- Step 3 of its review order holds the rule for every individual question: lettered options, the skill's own recommendation, and the factory's recommendation named "using wording such as “The factory recommends option A.”" Step 2, for High items, does not repeat the rule.
- `send-answer.sh` and `review-answer.jq` match choices by option ID, so the order shown does not reach them.

## Goals / Non-Goals

**Goals:**
- One place in the skill holds the rule for an individual question, for High items as well as for Medium, Low and raised ones.

**Non-Goals:**
- A shared question skill for the `codagent-archon` plugin. `review-run` is its only skill that asks what to do with review items.

## Approach

**`review-run/SKILL.md`**
- In the paragraph about the round's data, keep the sentence about the first option and say that it is about the data. The order shown to the person follows the skill's recommendation.
- In the review order, state the rule for individual questions once, where both step 2 and step 3 are covered by it. It says:
  - offer lettered options, the skill's recommended one first;
  - mark which option the skill recommends and which the factory recommends, if it recommends one, and say so when they are the same;
  - end the title of each other option that is less or more work with "(simpler)" or "(more complex)", compared with the skill's recommended one, and end its description with how much, in concrete terms;
  - count what the choice starts, such as another round or a retest;
  - leave the label off an option of about the same work and say so, and leave it off a free-text answer;
  - do the same in a question tool and in plain text, and also when the published option has no description. A question tool may number its options itself. There, letters are not needed, and the factory's pick is named in the question or in that option's description, so that its title can still end with the label.
- Replace the example "The factory recommends option A" with one that does not suggest that the factory's option is always A.
- Batch confirmations, factory problems and the final approval keep their current steps with no labels.
- Keep the added text to a few sentences, in the skill's own style.

**`docs/reviewing-a-run.md`**, "Review in conversation": one sentence saying that the skill puts its own recommendation first and marks the other options as simpler or more complex.

**Failure behavior.** Nothing new can fail. If the agent orders or labels an option wrongly, the answer still carries the option the person picked, and the person approves the full answer before it is sent.

## Decisions

- **State the rule in the skill.** Pointing to the define plugin's `ask-questions` skill would keep one copy, but that plugin may not be installed. The cost is two copies of a short rule that can drift apart.
- **Compare by work, not only by complexity of the edit.** Most options for a review item differ in what they start: nothing, a filed issue, or another round. Judged by the edit alone, a retest and an acceptance would look the same. The labels stay the same words as in a define, so the person learns one pair.
- **Compare with the skill's pick.** Labels written into the published data would be compared with the factory's pick, and would be wrong whenever the skill disagrees.

## Risks / Trade-offs

- [The agent may not follow the wording] → The rule sits at the step that tells it how to ask. The next reviews in conversation show whether it holds.
- [The two copies of the rule drift apart] → Accepted. Both are short, and each has its own spec.

## Declined review findings

- **Fold the new rule into the existing requirement "Both recommendations are shown".** Declined. That requirement says what is shown, and the new ones say in what order and with what labels. They do not conflict, and adding leaves the approved text alone.
