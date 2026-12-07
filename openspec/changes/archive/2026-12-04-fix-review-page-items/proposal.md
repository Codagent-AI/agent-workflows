# Proposal

This change is for the Archon pack in `factory-workflows/archon/`. Paths below are from the repository root. `<pack>` stands for `factory-workflows/archon/.archon/workflows/codagent`.

## Why

Every run's review page has several problems, even after seven changes that reworded the ranker or added checks on its output. Two recent pages had 14 between them: claims their evidence does not show, agent history shown as concerns, false alarms, a factory card that blames the pack for a repository rule, and plain code bugs. The same kinds return each run because nothing checks the page's claims against the run's records. The only check tests the ranking's shape. A blind test on the two saved pages showed that a fresh agent on a strong model, given the records, finds most of these problems. A run also pushed its trial branch to a fixture repository's `main`, and nothing on the page explained it. Finally, a project that does not want the generated page has no way to turn it off and still get a finished pull request.

## What Changes

**Page review**
- A new step reviews each page's content before it is published. It runs after the ranking's check, repair and placing, on the settled ranking.
- A fresh agent on the `@lead` role reads the assembled page data, the run's records and the diff against the base branch, without editing the checkout. Its brief is a question, not a rule list: is each item true against the records, judged against the base branch, still in the pull request, with sensible options and evidence that shows what it claims?
- It traces each factory item the ranker wrote, and any run behavior nobody explained, to a cause in the run's records, and adds the cause and evidence. A factory item whose cause is in the pull request becomes a High Failure concern. Factory items a script writes are not traced.
- It returns its fixes as a short list of edits to items: remove an item, move it to another tier, replace its text or options, add one, or put back a decision that was left off. A script applies the edits. The ranking check and the placing of required items then run once more.
- A concern the page review adds or promotes has its own kind of source, so the check accepts it.
- When the review finds that a tester's sentence overstates its output, the entry leaves key evidence or the problem becomes a concern. Nothing rewrites the tester's sentence.

**What must be on the page**
- Failures and open disputes stay required, as today. An open decision log entry no longer has to be an item. It may be left off with a reason, which the page review checks. The list of entries left off is not shown on the page. A decision the approved definition already settled can then stay off the page.

**Ranker instructions**
- Judge each item's impact against the base branch, never against an earlier round of the same run.
- Do not offer "File a follow-up issue" for testing work that was not done.

**Script fixes**
- After ranking, the script removes commit sources that are not on the late-commit list, and drops an item left with none.
- A script fix that only adds a missing tag makes no factory card. Any other fix gets a card that names each item it moved, added or changed, and what it did.
- Key evidence uses the tester's own sentence and excerpt for each entry. The ranker only picks which entries lead.
- The page shows each evidence entry once. A picked entry shows in key evidence, and the other places that cite it link there. Each evidence entry links to its saved full output, the one link the page makes into the run's own files.

**Page**
- Every link that leaves the page opens in a new tab. Links within the page do not.
- Acceptance rounds count from 1 everywhere: in agent prompts, folder and file names, and on the page. The page stops adding 1.

**Pushes**
- Every push the pack makes targets the branch of the same name and sets it as the upstream. A branch that tracks `main` can no longer push to `main`.
- The draft pull request's first push moves from the agent into the same script helper. No agent runs `git push`.

**Archive**
- After the archive moves the change folder, the archive step rewrites relative links in the moved folder's documents that point outside the folder, so they still resolve.

**Settings**
- A new setting, `review_page`, on by default, in both `codagent-implement-change` and `codagent-implement-maintenance`. When it is off, the run builds no review package and no page. It still commits the logs, archives the change and finalizes the pull request, then ends, whatever `review_wait` says. The pull request description keeps the summary and the run's state, without page links. The person reviews and merges on GitHub.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `review-handoff`: the page review step and its edits, the rule for which log entries must appear, the two ranker instructions, factory items traced to a cause, sources for concerns the review adds, late-commit sources, the script's fix card, who writes key evidence, and the state line when the page is off.
- `review-page`: new-tab links, rounds counted from 1, each evidence entry shown once, with its comment shown once, and the link to each evidence entry's saved output.
- `acceptance-rounds`: rounds numbered from 1, and every push targeting the same-name branch with its upstream set.
- `draft-pull-request`: the first push made by the script helper instead of the agent, and no page list in the description when the page is off.
- `change-archive`: relative links that leave the archived change folder rewritten after the move.
- `pack-settings-and-run-files`: the `review_page` setting, the `@lead` role on the page review, and round file names from 1.

## High-Level Approach

The review package becomes: prepare the ranking, rank, check, repair once, recheck, place, review the page, apply its edits, check and place again, publish.

- The page review reads the assembled page data, not the HTML. One builder assembles it for both the review and publish, so the review sees the items, evidence, excerpts, options and links that will be published. The parts that need GitHub, such as the header, are added at publish. Problems that exist only in the HTML, such as link targets or round labels, are code and are tested in code.
- The page review runs on `@lead`, with the large tier as fallback. The ranker stays on `@reviewer`. A separate role lets the review run on a stronger model than the ranker without raising the cost of the ranker and the code reviews, which also use `@reviewer`. The pack has not used `@lead` before.
- The page review returns edits, not a new ranking. A script applies them, so the fix comes from the model that found the problem, without passing back through the ranker's session. Each item needs a stable identity for the edits to point at.
- The check and the placing of required items run again after the edits. Failures reach the page whatever an agent decides.
- The other fixes are local: the ranking prompt, the scripts in `<pack>/.shared/lib/` that assemble and render the page, the push helper and its callers, the round counter in acceptance, and the archive step.
- The `review_page` setting gates the review package, publishing and the wait in the review rounds. With it off, the round ends after finalize and writes the pull request description without page links.

Decisions:
- One strong-model review over more rules. Earlier changes added prompt rules and shape checks, and the same kinds of problem returned.
- Review the assembled data rather than the ranker's output, because several problems appear only after the scripts combine the ranker's text with other files.
- The reviewer returns edits a script applies, rather than findings for the ranker to apply. An earlier fresh reader check handed findings back to the ranker, the pages got worse, and it was removed.
- Keep the deterministic check and placing after the review.

## Out of Scope

- First-person wording in items. The ranking prompt already forbids it, and no change is made.
- Moving the maintenance workflow's triage onto `@lead`. That is a separate change.
- Any change outside this repository. The implementation edits only files in this repository. It does not edit the agent-evals repository, its eval harness or its launcher, the local Archon config, or the role bindings in `~/.archon/config.yaml`. The agent-evals attribution fix for `@lead` is made separately, in its own pull request in that repository.
- Command evidence that can be retested from the page.
- Resetting the fixture repository's `main` after the stray push.
- Other problems found on the two pages that this change does not address: acceptance scripts the run did not keep, a pull request that does not close its issue, CI results missing from the page, and evidence recorded at an older head than the page shows.
- Waiting for a typed answer when the page is off.
- The maintenance pull request's skill self-hold.
- Splitting `pack-settings-and-run-files` into capabilities by topic: launch inputs, roles, check and repair loops, settings, run files and failed steps. That is a separate change that only moves requirements.

## Impact

- Pack files under `<pack>/`: `review-package/review-package.yaml` and `review-package/commands/rank-review.md`, a new command for the page review, `review-rounds/review-rounds.yaml`, `implement-change/implement-change.yaml`, `implement-maintenance/implement-maintenance.yaml`, `setup/setup.yaml`, `draft-pr/draft-pr.yaml` and `draft-pr/commands/open-draft-pr.md`, `.pack/pack.yaml`, the acceptance and archive workflows and their prompts, and in `.shared/lib/`: `review-package.ts`, `review-inventory.ts`, `review-factory.ts`, `review-revisions.ts`, `review-media.ts`, `publish-review.ts`, `review-pages.ts`, `review-page.js`, `review-links.ts`, `pull-request.ts`, `acceptance.ts`, `archive.ts` and `finish-run.ts`, with their tests and fixtures.
- `docs/roles-and-settings.md` gains `@lead` and `review_page`. The `implement-on-archon` skill in `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md` checks that `@lead` is bound, as it does for the other three roles.
- Each published page costs one more strong-model session, about 5 to 8 minutes.
- Agent Evals: its cost reports tell roles apart by their binding, and it binds `@lead` like `@reviewer`. Once the pack names `@lead`, the harness needs a change so it can still credit the reviewer's attempts. That change is out of scope here: it is made separately in the agent-evals repository, not by this change's implementation. Its evidence scan already accepts runs whose first round is 1.
- The local Archon config binds `@lead` to the strongest model. That binding is outside this repository and out of scope here.
- Runs started before this change keep their round-0 files. Pages are built per run, so old runs are not rewritten.
