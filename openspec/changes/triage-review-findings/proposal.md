# Proposal

## Why

The review page that ends each `codagent-implement-change` run, in the Archon pack in `factory-workflows/archon/`, keeps putting non-issues in front of the person reviewing, ranked too high and explained in the pipeline's terms. In run `f3e11780` the change had no product defect, yet the person needed an agent to explain every item that asked for a decision. Four earlier changes reworded the ranking prompt or added checks on top of it. The problem persists because code, not the prompt, forces most of what the page shows:

- **Fixed red.** A failed acceptance and bad command evidence are red failed steps, and the ranking check rejects any lower tier. Both red items in `f3e11780` were of this kind. Bad command evidence was also the only red item on the first page of an earlier run, and stayed red on all three of its pages.
- **Every item needs a question.** The check rejects an item without a question of two to four options. So yellow items get questions whose options all leave the run doing nothing, as three of the eight in `f3e11780` did.
- **Coverage gaps as concerns.** Each feature that only automated tests checked becomes its own yellow concern with a question. Every recent run had several.
- **The reader check makes items worse.** On both pages since it shipped, it flagged every item (9 of 9, then 11 of 11), including terms the person knows. The rewrite put background first and made the page 8% longer.
- **Factory mistakes look like the change's.** After main is merged in, the next acceptance round and its code review also cover main's commits, so a stale line from main failed the last round of `f3e11780`. The acceptance fixer is not pointed at the round's CI report, so a merge conflict with main wasted a round.

## What Changes

1. **Red means the change or the merge is wrong.**
   - Bad acceptance evidence, a screenshot, command or journey record that cannot be shown, is no longer a failed step. A bad or duplicate entry stays off the page, as today, and becomes a factory item.
   - An acceptance that ended not ready keeps an item, with no fixed tier. It is ranked by what stopped it: red for an open product defect or a change that was never tested, orange when a fix waits on the person's call, yellow when the cause is outside the change. When the fallback places it, it is red.
   - A failed archive, finalize, retest, base merge, `address-feedback` or response check stays red. A follow-up issue that could not be filed and a description that was not updated become orange.
   - The page never uses the word "converge". It says how acceptance ended in plain words, such as "Acceptance didn't end ready after 3 rounds." That fixed line says only what the run knows, and the item's summary says what stopped it.
2. **Factory problems get their own section.**
   - A factory item says what the run itself did wrong while the change was fine, such as a false alarm, a wasted round or bad bookkeeping, and what it cost.
   - The section follows the concerns, shown open, with no tier.
   - Each factory item offers "File issue". Only that choice files an issue, in `Codagent-AI/agent-workflows`, whatever repository the run is in. The run files it whether the person then sends feedback or merges.
   - On Merge, the run files the issues after the merge, and a failure never blocks or undoes it. The run's final status names each issue it could not file, and the run folder keeps its text. When the merge is refused, the next round files them as it starts. The Merge dialog says the chosen issues will be filed and other answers will not be sent.
   - A factory item never covers the pull request's content. When a factory mistake changed the pull request, the fix it needs is an ordinary concern, and the mistake behind it can also be a factory item.
   - A factory item can stand in for an open decision, a dispute or a failed acceptance whose entry is only about what the run did and changed nothing in the pull request. The item then counts as that required item, so the same mistake does not appear twice.
   - A factory item rests after the page that shows it, filed or not, and comes back only when its problem changes. A filed one appears under "Since round N" with its issue.
   - A script writes two factory items: one for bad acceptance evidence, and one when the ranking still failed its check after the repair and the fallback placed the items. The ranker writes the others.
3. **Behaviors acceptance never tried live move to a list.**
   - The page gets a "Not tried live" list: one line per feature, naming the tests that cover it, with no question. It shows even when the run has no screenshots or command evidence.
   - A checklist row acceptance did not verify, whose cited test passed in CI, goes on the list unless one of the cases below makes it a concern. Today it is a required yellow concern. A row with no passing test stays red.
   - A gap becomes a concern only in two cases, each judged as a whole rather than feature by feature: a known risk area in the test plan that acceptance never tried live, or a live check the acceptance envelope authorizes that acceptance did not run. Each is one concern. A feature that only tests checked, in an area acceptance did try live, goes on the list.
   - Such a concern is usually yellow, orange when the ranker recommends seeing it run live, and never red.
4. **Questions only where the answer changes what happens.**
   - A yellow item may have no question. It gets a note box instead. Sending feedback with that note blank accepts the item, so it stays off later pages like an item answered "keep". A note goes to the next round as feedback.
   - Red and orange items keep a required question, except a late commit the run can do nothing about: with code review off and no journeys to retest, it gets a note box even when orange.
   - The check rejects a question where every option asks the run for no work: "keep", "leave" and "drop". Any other option, including one the ranker names itself, counts as work.
   - When the ranker's repair still fails, the fallback removes such a question from a yellow item, and gives a red or orange item the standard question.
5. **The reader check and its rewrite are removed.** The five steps after the ranking go, with `review-reader.ts` and their two commands. The ranking prompt loses the rules that make items read like the pipeline: what the tester did, expected and saw; explaining a cause from the run's result files; and the required list of what covers a behavior and what remains untested.
6. **Each item leads with a short summary.**
   - An item's free-form detail becomes a summary, of about 400 characters, saying what is wrong or at stake, and optional details.
   - The page shows the title, the summary and the questions. Details are collapsed under "More".
   - The check rejects only a summary past about 600 characters, so a slightly long one costs no repair call. When the repair still fails, the fallback keeps the summary's first part and moves the rest into details.
7. **Acceptance looks only at the branch's own changes.**
   - After a base merge, a later round's tester and that round's code review leave out the commits main brought in, as feedback rounds already do.
   - A problem that came from main, and that the branch did not cause, is not a finding for this change. A problem the branch causes is a finding wherever it shows.
   - When the acceptance fixer merges main, it checks what main changed, fixes what the change now needs, and names in its retest note the features main's changes could affect. The tester rechecks what the note names in every round, not only in a round with no product change.
   - The acceptance fixer reads the round's CI report, so a merge conflict or failing check found after the tester's pass is fixed in that round.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `review-handoff`: the tiers of failed steps; factory items, which can stand in for a required decision, dispute or failed acceptance; optional questions on yellow items and no questions where every option asks no work; the "Not tried live" list and when a gap is a concern; summary and details; the reader check removed.
- `review-page`: the factory section and its "File issue", and the Merge dialog's wording; the "Not tried live" list, shown even without screenshots; the summary with collapsed details; a note box on a yellow item without a question; plain wording for how acceptance ended.
- `review-response`: filing a factory issue when the person chose "File issue", on feedback or after a merge, and naming one that could not be filed after a merge; a factory item resting after its page; a yellow item without a question accepted when its note is blank; an unfiled follow-up issue is orange.
- `acceptance-rounds`: later rounds look at the branch's own changes; a fixer that merges main names what main's changes need retested; the fixer reads the round's CI report; bad acceptance evidence is a factory item, not a failed step.
- `change-review`: an acceptance round's review leaves out the commits brought in from the base branch.

## High-Level Approach

- **Inventory.** In `.shared/lib/review-inventory.ts`, bad acceptance evidence leaves the failed steps, and the publisher writes its factory item. A checklist row not verified, whose test passed in CI, is no longer a required concern: it must be on the list or in an item. A failed acceptance stays a required item with no minimum tier, which the fallback places red. The follow-up and description failures get an orange minimum. Every open decision and dispute is still required.
- **Ranking check and fallback.** `.shared/lib/review-package.ts` and `review-questions.ts` accept a yellow item without questions, reject a question whose options all ask no work, enforce the summary's length, and accept factory items, counting one as the required item it stands in for, and the "Not tried live" list. The fallback that places the ranking follows the same rules, and adds a factory item saying it ran.
- **Ranking prompt.** `review-package/commands/rank-review.md` gets shorter: the rules named in item 5 go, and it describes factory items, the list and the summary.
- **Workflow.** The `review-package` block, `review-package/review-package.yaml`, loses the five reader steps. The ranking's output schema gains the summary, details, factory items and the list.
- **Page.** `review-page.js`, `review-page.css` and `publish-review.ts` show the summary with collapsed details, the factory section with "File issue", the list, and note boxes on yellow items without questions.
- **Factory issues.** A "File issue" choice is saved with the answer. Filing reuses the forge's issue operation that follow-up issues use, with `Codagent-AI/agent-workflows` on github.com as the repository, and its marker keeps a resumed round from filing twice.
- **Acceptance scope.** A round's script gives the tester the branch's own changes since the tested revision, computed by `.shared/lib/review-revisions.ts` as feedback rounds already are. It refreshes its copy of main first, since the fixer's merge does not update it. `.shared/scripts/prepare-review.ts` uses the same scope for an acceptance round's review, which reads those commits one at a time, as a feedback review does, plus the fixer's uncommitted changes. `acceptance-fix` gets the round's CI report as an input and, after merging main, writes what to recheck in `acceptance-retest-reason.txt`, which `acceptance-test` reads in every round.

## Out of Scope

- A separate agent that writes the page's text from the ranker's facts.
- Leaving items off the page. Every open decision and dispute still appears.
- Filing factory issues automatically, or looking for an existing issue first.
- A setting for where factory issues go.
- Fixing the factory bugs that factory items will report.
- The define plugin in `human-workflows/openspec/`.

## Impact

- **Pack code** in `factory-workflows/archon/.archon/workflows/codagent/`: the inventory, ranking check, fallback, publisher, page script and style, the round and review-range scripts, and the workflow YAML.
- **The `codagent-archon` plugin** in `human-workflows/archon/`: after a merge, its `implement-change` skill reports each factory issue the run could not file and where its text is saved. The plugin's version goes up in both manifests.
- **Removed:** `.shared/lib/review-reader.ts`, `review-package/commands/read-review.md` and `rewrite-items.md`. The run stops writing `review/reader-items.md`, `review/reader-flags.json` and `review/ranking-before-rewrite.json`.
- **Cost:** two fewer agent calls on each review page.
- **Tests:** script tests and fixtures for the reader check go or change. New cases cover the tiers, the question rule, the summary length, factory items and their filing, and the acceptance scope.
- **`review-attention.json` changes shape:** summary and details replace detail, yellow questions are optional, and factory items and the list are new. Nothing outside the pack reads it.
- **The person reviewing** sees fewer and shorter items, a factory section, and no question on an item with nothing to decide.
