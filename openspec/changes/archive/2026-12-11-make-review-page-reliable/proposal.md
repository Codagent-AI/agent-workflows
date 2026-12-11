# Proposal

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are from the repository root.

## Why

The review page has had about ten changes and holds about 90 requirements, yet no run has produced a page without problems. Six open issues show why. Each one comes from a fact with more than one owner:

- **Whether an item is open has eight owners.** Each round a script rebuilds it from the reviewer's answers, the implementor's responses, the log text and its `Settled in review round` lines, text fingerprints per round, the factory cards shown, failed checklist rows, the reviewed and retested commit lists and pending review rounds, plus four special cases. Decisions answered on one page came back on the next because the implementor wrote its settled line in bold, which the pattern missed and the fingerprint counted as a change.
- **Which commits a review read has two owners.** Finalize and feedback rounds record it in different files, and the Late commit list reads only one. Commits a feedback round's review read were listed as still needing review.
- **Facts the scripts know are retyped by agents.** The ranker and the page review retype an item's type, a commit's link and size, and a `Tests:` sentence, and scripts check the retyped prose. A page-review correction that changed one sentence had to resend every field; it missed a type label and the script dropped it, publishing text the page review had found false.
- **What an option does is guessed from its id.** Scripts know "no work" only by the ids `leave`, `keep` and `drop`. The ranker's `keep-earlier` read as a request for work and moved five items to orange. Four files check ids this way.
- **What the reviewer asked to fix passes through three translations.** A fix the reviewer asked for on a low finding was never checked, because the request counted only for option id `fix`, or when the implementor listed it, and only for a finding already handed off.
- **Nothing says whether feedback asks for work.** Feedback whose every answer asked for no work still started a round, and a follow-up issue could only be filed by sitting through one.

Fixing each bug as it shows up has not worked, because the next run hits another pair of owners that disagree. This change gives each fact one owner and removes the rest: the reviewer's answers decide what is open, scripts own the facts, and agents own the wording and the judgment.

The page's Key evidence also shows the tester's step title, a one-line note and raw command output. A reviewer has to read JSON or CLI output to learn what happened, and nothing links to what the run made. Each entry should say in plain words what the tester did as a user and what came of it, and link to the result.

## What Changes

**The reviewer's answers decide what is open**
- An item stays on the page until the reviewer answers it. An answer that asks for no work (accept or follow-up) closes it. An answer that asks for work keeps it open until the round's checked response says the work was done; a requested code-review finding stays open until the reviewer confirms the fix.
- An answered decision or dispute stays closed whatever happens to its log text. A genuinely new problem gets a new log entry, with a new id, and is asked on its own. **BREAKING** for the rule that a changed entry comes back.
- Decision and dispute logs become records only. No script reads them to decide what is open, and agents no longer write `Settled in review round` lines.
- When the implementor logs a decision or dispute while carrying out an answer, its response names the entry, and the entry closes with that answer.
- An answer that asked for work and has no response, or whose work the implementor declined, stays open and shows again.
- The ranker no longer matches new items to earlier answers. **BREAKING** for repeat matching and the earlier-answer line on repeated items.

**Scripts own the facts**
- Item types come from a fixed list in the ranker's and the page review's output schemas.
- Scripts fill in every fact they own after the ranker and again after the page review: each item's type and sources, a Late commit's link and size from git, and the standard questions. Scripts no longer check agent prose for a size or a `Tests:` sentence.
- A page-review edit names only the fields it changes and finds its item by id. An edit is rejected only for breaking a rule the scripts guard, such as removing a failure or an open dispute, and is reported as today.

**Options say what they do**
- Every option carries a kind: `accept`, `follow-up` or `work`. Standard options (fix, leave, follow-up, review round, keep, retest, spec edit) come from scripts with fixed ids, kinds and wording. An option the ranker writes must carry a kind, and only its kind is read.
- The run reads each answer's kind from the saved page, not from what the page sends back.
- A fix the reviewer asks for is read straight from the answer: choosing a work option on a code-review finding sends that finding to the next code review, whatever its severity and whether or not it was handed off before. A finding the implementor declines to fix is not counted as fixed.

**Feedback and Merge**
- The page holds back Send feedback when no answer asks for work and there are no notes, Other text or evidence comments, and says why. The run refuses such feedback from the CLI or Archon's UI too. A failed archive or finalize still allows a round to retry it.
- Merge files the follow-up issues the reviewer chose, along with the factory issues it already files, and its confirmation says how many of each.

**Reviewed commits**
- Every code review records the commits it read the same way, in feedback rounds and in finalize.
- The Late commit list shows only commits no code review has read. **BREAKING** for the rule that a feedback round's commits stay listed, and for the Retest offer those items carried.

**Key evidence in plain words**
- The tester records, for each screenshot and command evidence entry, an outcome: one or two plain sentences on what it did as a user and what came of it. For new entries the outcome replaces the one-line note. When the behavior made something with its own address, such as a ticket, a page, a pull request or a deployed resource, the tester records a labeled link to it, and says when it cleaned that up.
- A Key evidence entry leads with the outcome and its links. The command and its excerpt stay in the entry, collapsed. Screenshots keep showing the image. Entries recorded before this change show their note as today.
- A malformed outcome or link is dropped on its own, and the evidence check reports it so the tester can fix it before handoff.
- Among equally relevant entries, the ranker prefers ones with an outcome and a link. The page review checks that each outcome matches its evidence.

**Tests through the real scripts**
- A few three-round cases in the existing suites drive the real scripts on realistic agent output, so the scripts write their own in-between files. They cover: an accepted item that stays closed across rounds; a new decision logged after an earlier one was accepted; feedback, re-review and finalize fixes recorded as reviewed; a requested low finding that stays open until its fix is confirmed; a page-review correction that reaches the published page; feedback that asks for no work, and Merge filing a follow-up.
- Cases feed the scripts outputs the schemas allow, such as bold markdown in logs, unfamiliar option ids with a valid kind and omitted optional fields, and check that each is either used correctly or rejected with a reason.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `review-handoff`: item types from a fixed list; scripts fill owned facts after the ranker and the page review; page-review edits are partial and found by id; options carry kinds and standard options are script-owned; no repeat matching; Key evidence picks prefer entries with an outcome and a link.
- `review-response`: open items decided by answers and checked responses only; answered decisions and disputes stay closed; logs are records only; responses cover every work answer and name log entries written for an answer; every code review records the commits it read; feedback that asks for no work is refused; Merge files chosen follow-up issues.
- `review-page`: Send feedback is held back when nothing asks for work; Merge's confirmation counts follow-up issues; Key evidence entries lead with the outcome and links, with the command and excerpt collapsed; outcome links may leave GitHub.
- `change-review`: a finding the reviewer asks to fix is checked by the next review whatever its severity or earlier handoff, and a declined fix is not counted as fixed; Late commit items list only commits no review read.
- `acceptance-rounds`: the tester records an outcome and optional links for each screenshot and command evidence entry.

## High-Level Approach

The ranking flow keeps its shape: gather, rank, check, repair, place, page review, apply edits, publish. Most of the change is subtraction.

- **Open items.** The inventory lists the items the run found (failed checklist rows, log entries, review findings, unreviewed commits, step failures) and drops those the reviewer's latest answer closed or whose requested work the checked response marks done. Log entries lose their fingerprints and the settled-line pattern. Fingerprints stay only for items the run makes again, such as a step that fails again, where a change means a new failure. The response check matches responses against the saved answers.
- **Owned facts.** `placeRanking` fills the owned facts after both agents. The per-edit check keeps only the guardrails, and the full check runs once on the result. `replace` and `move` become partial patches found by id.
- **Option kinds.** The option type gains `kind`. The code that settles questions, files follow-ups, collects requested fixes, recognizes retest questions and refuses empty feedback reads kinds or script-owned ids, never ranker ids.
- **Reviewed commits.** The feedback round's review records its range with the same call finalize uses. The separate feedback-round record goes away.
- **Removed.** Repeat matching and its page line; the settled-line pattern and the prompt text that writes it; the separate feedback-round review record; the prose checks for a size and a `Tests:` sentence; id checks outside the standard options.
- **Key evidence.** The screenshot and command manifests gain optional `outcome` and `links` fields. The evidence check validates them. The page data carries them to the page, which shows the outcome in place of the note.

## Out of Scope

- Larger redesigns considered and not taken: one script-built page model each round, merging the ranker and the page review into one agent, and retesting the recorded journeys at the head instead of tracking acceptance per commit.
- The ranker offering a live-trial target that the maintenance workflow must refuse.
- Run cost and tokens on the page. It waits on an Archon change.
- Problems that reach the page from acceptance or CI: a merge conflict reported as missing CI, the acceptance fixer not given the CI result, testing that passed wrong output shown to the user, and checklist rows left stale by later fixes.
- Rewording the ranker's or the page review's instructions beyond what the changes above need.

## Impact

- Scripts in `factory-workflows/archon/.shared/lib/`: `review-inventory.ts`, `review-prints.ts`, `review-questions.ts`, `review-dispute-questions.ts`, `review-repeats.ts` (removed), `review-send.ts`, `settle-ranking.ts`, `review-package.ts`, `page-review.ts`, `page-edit-actions.ts`, `review-revisions.ts`, `review-work.ts`, `review-round.ts`, `review-filing.ts`, `review.ts`, `review-media.ts`, `review-page-data.ts`, `review-page.js` and `review-page.css`.
- Scripts `factory-workflows/archon/.shared/scripts/record-review.ts` and `prepare-review.ts`, and `factory-workflows/archon/review-cycle/scripts/end-review-round.ts`.
- Workflows and commands: `factory-workflows/archon/review-package/review-package.yaml` and its `commands/`, `factory-workflows/archon/feedback/commands/address-feedback.md`, and `factory-workflows/archon/.shared/commands/acceptance-test.md`.
- Existing test suites under `factory-workflows/archon/`.
- `docs/reviewing-a-run.md` where it describes answering, Merge, Late commits or Key evidence.
- A run in progress keeps its pinned pack; the change applies to runs started after it lands.
