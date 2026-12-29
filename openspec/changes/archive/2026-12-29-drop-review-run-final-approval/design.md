# Design

## Context

See `proposal.md` for the motivation and `specs/conversational-review/spec.md` for the behavior.

`human-workflows/archon/plugin/skills/review-run/SKILL.md` has two sections that matter here. "Review order" ends with step 6, which presents the complete answer for approval. "Check and send" runs `send-answer.sh --check` before that approval, tells the agent to put every filing from the preview in the answer it presents, and allows sending only an approved or delegated answer.

`send-answer.sh` and `review-answer.jq` behave differently for the two actions:

- Feedback is refused when a High or Medium question has no answer. It is also refused when it asks for no work and the page offers Merge.
- A merge is refused when the page does not offer it, or when a choice, note or comment in the choices file asks for work. A High or Medium question missing from the file is not noticed. A missing Low question gets its recommended follow-up issue.

## Goals / Non-Goals

**Goals:**

- Every decision in the answer comes from a question the person already had to answer.
- The skill stays short. It states what must be true before sending, not a script for the conversation.

**Non-Goals:**

- New checks in the script. The scheduled maintenance skill in this repository uses the same script and does not change.

## Approach

All behavior changes are in `SKILL.md`. Its frontmatter description also drops "approved" from "send the approved feedback or merge answer".

- **Verdict (step 1).** With no open items, ask here whether to merge, or whether to send feedback that retries the failed step.
- **Agreed batch (step 4).** Say which of the recommended options file an issue.
- **Factory problems (step 5).** Ask for a file or skip choice on each. One reply can settle them all.
- **Last question (replaces step 6).** Whichever question turns out to be last says what is sent after it. If the page offers Merge, nothing so far asks for work, and the person has not decided about merging, it settles that too. An agreed batch asks to confirm and merge only when none of its recommended options is work. Otherwise it says that confirming sends feedback. For a single item, the question says which options merge and which start another round. If the last reply leaves no work and the merge is still undecided, ask about the merge before sending. If the person declines the merge and asks for no work, send nothing and leave the run waiting.
- **Check and send.** Write every pick into the choices file, for a merge too. Run `--check` once the answer is settled, and compare its output with the person's decisions. Ask only about something they have not decided. Then run the command without `--check`, and say what was sent.

The rule that only an approved answer is sent becomes: the person's decisions are the approval. When the person delegates, at the start or partway through, the skill still asks before a merge or public issue it had not yet shown them as its pick. Delegating after seeing the pick counts as a yes. So does the paragraph on what a merge would drop. In that case the person still chooses between feedback and dropping the requests, and the skill then sends without another approval.

When the check refuses the answer, the agent fixes its own mistake in the file, or asks the one question that is missing. It does not go back through the items.

Two documents describe the approval and change with the skill:

- `docs/reviewing-a-run.md`, "Review in conversation": the sentence that says the skill shows the complete answer for approval.
- `human-workflows/archon/README.md`: "send your approved answer".

## Decisions

**Settle the merge in the last question.** See "Why settle the merge in the last question" in the proposal. The first draft asked at the start. The crosscheck showed that this asks for a merge before the person has seen any item, and that a "no" there followed by no work leaves nothing valid to send.

**Keep `--check`.** The sending command makes the same checks, so a refused answer never reaches the run. The preview still matters because it shows filings the script adds by default. The agent now reads it instead of the person.

**Write every pick for a merge instead of changing the script.** The script then refuses a merge that drops work the person asked for. A stricter check for merges would also work, but it would need an option, because other callers send a merge with no choices. It is more than this change needs.

## Risks / Trade-offs

- [The agent records a pick wrongly and nobody sees it before it is sent] → It compares the check's output with the decisions, and says what it sent. Wrong feedback ends at another review page. A merge needs a yes to a question that named it.
- [The agent does not know which question is the last, because an answer opens a new one] → The skill sends only when nothing is open. If the merge is still undecided then, it asks.
- [The person expected one more chance to add a note] → The last question says that the answer is sent after it.

## Declined Review Findings

None were declined outright. One reviewer offered two ways to cover missing picks on a merge, and the lighter one was taken.
