# Design

## Context

The tester's prompt is `factory-workflows/archon/.shared/commands/acceptance-test.md`. An ordinary round and a Retest from the review page both use it. The proposal's trial ran that prompt, at the revision the tester failed on, with the three edits below. The first edit has since gained the words "or diff", after review. The rest is the wording that was tried, and both sessions that had it read the diff in full.

## Goals / Non-Goals

**Goals:**

- What the exploration log says was read reached the tester.
- The prompt stops leading the tester to print documents through the recorder.

**Non-Goals:**

- Showing by code that a document was read.
- Better judgment about what was read. See the proposal, "What the wording does not fix".

## Approach

All three edits are in `acceptance-test.md`. Nothing else states either rule, so no other prompt or doc changes.

**1. "Check methods".** Add this paragraph at the end of the section:

> Read in full the approved artifacts and every document or diff a check made by reading covers. Text counts as read only when it reached you. When a reply is cut short, read the missing part before you rely on the text or report the check as made. Read a long document or diff in parts. Search hits, selected lines and a saved copy do not replace reading it.

**2. The recorder.** Replace the first sentence of the paragraph that introduces it, "Run any command whose output you might cite through the recorder on its first run, especially if its effects would prevent a rerun.", with:

> Run each command whose output shows a behavior you are checking through the recorder on its first run, especially if its effects would prevent a rerun. Do not record the reading of documents or diffs. The revision already fixes their text, and a saved copy does not show that you read it.

**3. "Report".** After the sentence on what `exploration-log.md` records for every required check, add:

> For a check made by reading, say what you read and compared, and cite the file and line behind each finding.

**When something goes wrong.** A cut reply is the normal case, and the tester reads on. A document that is missing or cannot be read is a defect or an impediment, and the prompt's existing rules cover both. There is no new state for a half-read document, because the tester can always finish reading a local file or diff.

**Retest.** A Retest still runs only the journeys it was given. The new paragraph adds no check to it.

## Decisions

**Say what reading takes, in the tester's prompt.** The alternatives:

- *Make the recorder refuse or split long output.* It cannot see the cap, which the agent sets in its own tool call. It would also damage real command evidence.
- *Keep the recorder rule broad and add an exception.* The spec already limits command evidence to output that shows a behavior. Narrowing the sentence removes the conflict.
- *Require quoted passages for every reading check.* Both reviewers pointed out that quotes cannot show that something is absent, and that one passage looked up by search would satisfy the rule. The log names what was read, and cites lines only for what was found.
- *Leave an unread document's check open.* An open check needs a reason the tester could not change, and a cap on its own output is not one. Reading on is always possible.

**Put it in one prompt, not a shared file.** Only the tester has the problem today. A shared file would add an indirection for five sentences.

**Name no tool, cap or notice.** CLIs cut output in different ways and use different words for it.

## Verification

There is nothing to run for prompt text, and the repository does not test it. The implementor checks the edited prompt by reading it whole: the three edits are in place, and no other sentence in it asks for a document to be recorded or lets a partial read count.

## Risks / Trade-offs

- **The trial was small:** two sessions for each wording, on one set of documents. The proposal's reading of later runs covers this.
- **A tester skips a document without saying so.** One trial session with the new wording did not read one file the check covered. Its log did not claim it, so a reader can see the gap by comparing the log with the plan.
- **Reading everything takes longer and costs more.** The proposal gives the figures.
- **An honest log can still miss a contradiction.** The model behind `@tester` decides that, and the person decides the model.

## Declined review findings

- **Decide the tester's model in this change.** Both reviewers pointed out that the earlier change named a stronger model as the next step. The trial was run because of this. It shows that the wording alone fixes the false report, and that the model matters for a different problem, finding contradictions. That is a cost decision for the person.
- **Also name earlier rounds' logs as something to read in full.** The spec already has the tester read them, they are short, and no cut has been seen in one.
