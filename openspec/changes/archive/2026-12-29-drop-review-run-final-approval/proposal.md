# Proposal

## Why

When a person reviews a run in conversation, their picks should be the answer. Today the `review-run` skill in `human-workflows/archon/plugin/` asks about each item, then presents the complete answer and waits for one more approval. By then the person has decided every item, so the last stop repeats what they just said and delays the run.

The stop exists because it is the only place where some things are settled. The skill gives a verdict of merge or another round, but never asks for that decision. It recommends filing or skipping each factory problem, but does not say to ask for the choice. A Low question that nobody discussed can add a follow-up issue to a merge, and only the final preview shows it. Removing the stop alone would leave those to the agent, so each one moves to an earlier question.

## What Changes

For the `codagent-archon` plugin:

- `review-run` sends the answer as soon as the person's decisions settle it. It no longer presents the complete answer for approval, and it does not ask again about anything the person already decided.
- The last open question says what the skill sends once it is answered: feedback, or a merge. When the page offers Merge and the answer can leave no work requested, that question also settles the merge, for example "Accept these five and merge?". With no open items, the skill asks with its verdict.
- Without a yes to merging, the skill does not merge. If the person declines and asks for no work, it sends nothing and the run keeps waiting.
- When a pick asks for work, or the page does not offer Merge, the answer is feedback and the skill does not ask about merging.
- Each factory problem gets an explicit file or skip choice. They can be answered together.
- The batch of agreed Medium and Low items says which picks file an issue.
- Before it sends, the skill compares the checked answer with what the person decided. It asks only about something in it that they have not decided.
- After it sends, the skill says briefly what it sent.

- When the person says to answer for them, the skill still asks before a merge or a public issue that they had not yet seen it recommend. Today this covers only a person who says so before seeing any picks. The final preview covered the rest.

The warning when a merge would drop requested work or a note stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `conversational-review`: the person's decisions during the review are the approval to send. The last open question settles the merge, factory problems get an explicit choice, and the agreed batch names the issues it files.

## High-Level Approach

This is an edit to the instructions in `human-workflows/archon/plugin/skills/review-run/SKILL.md`, and to the two places that describe the approval: "Review in conversation" in `docs/reviewing-a-run.md`, and the README in `human-workflows/archon/`.

`send-answer.sh` and its `--check` option do not change. The check was the preview the person approved. It becomes the agent's own comparison of the answer with the person's decisions. On a merge the script does not notice a High or Medium pick that the agent left out of the choices, so the skill writes every pick into them. The script then refuses a merge that would drop work.

The main trade-off is that a misheard pick is no longer caught by a last look. For feedback the risk is small, because the round it starts ends at another review page. For a merge, the person has said yes to merging in a question that named it.

**Why settle the merge in the last question.** Asking at the start would have the person agree to a merge before they saw any item, and would waste a question in every round that ends in feedback. Asking after the last item would bring back the final confirmation. The last question already has to be asked, and by then the person has seen everything.

## Out of Scope

- The review page, the pack, and the format of the answer.
- `send-answer.sh` and `review-answer.jq`.
- The order in which items are presented, and how options are ordered and labelled.
- Questions the `implement-on-archon` skill asks.

## Impact

- `human-workflows/archon/plugin/skills/review-run/SKILL.md`
- `docs/reviewing-a-run.md` and `human-workflows/archon/README.md`
- `openspec/specs/conversational-review/spec.md`, when the change is archived
