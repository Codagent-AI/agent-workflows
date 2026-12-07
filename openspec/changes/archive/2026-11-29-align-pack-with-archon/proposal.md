## Why

This change is for the Archon pack in `factory-workflows/archon/` and the `codagent-archon` plugin in `human-workflows/archon/`.

The pack reads pull request comments with its own `gh` GraphQL query. Its finalize fixer replies to and resolves review threads with `gh`, and the acceptance handoff re-reads comments with `gh`. The reason the pack gives is that the forge's actor record has no account type, so only GraphQL's `__typename` can tell a bot from a person. That is no longer true:

- Archon's forge now gives every actor a `type`: `user`, `bot` or `organization`.
- The forge has operations to read review threads, read conversation comments, reply to a thread and resolve one.

So the pack keeps a second path to GitHub, with its own paging limit and its own credential use, for work the forge already does and audits.

Archon does not know that two runs are about the same change:

- The launch skill finds a change's runs by scanning recent runs and matching their inputs.
- Nothing stops a second run on a change while the first one waits at its review page.

Archon's items are made for this. A run started for an item belongs to it, and Archon lists an item's runs.

The skill also stops following a run at its review page. It gives the person the page and then watches nothing, so it does not know when the person submits the page, and does not report the next round's page or the merge.

These are worth doing before the first release for three reasons:

- they are small;
- they remove code rather than add it;
- they put the pack on Archon's own records instead of beside them.

## What Changes

- **Pull request comments go through the forge.**
  - The CI wait reads review threads with `pr.threads` and conversation comments with `workitem.comments`. It tells a bot from a person by the author's `type`.
  - The acceptance handoff's re-read of comments goes through the forge too.
  - The forge reads every page, so the error for more than 100 threads or comments goes.
  - The forge check at the start of a run also checks the four thread and comment operations. It refuses a forge plugin too old to report the author's `type`, and names the update that fixes it.
- **A script posts the fixer's replies.**
  - The CI report carries each thread's id.
  - The finalize fixer records one decision per thread: fixed or declined, with its reply.
  - After the push, a script resolves the threads marked fixed with `pr.thread.resolve`, and posts each declined thread's reply with `pr.thread.reply`, ending it with the pack's reply marker.
  - Nothing is posted for a cycle whose fixer reported it was blocked.
  - The pack's own code no longer runs `gh`. A `gh` login stays one of the ways to give the forge its credential.
- **Each run is on its change's item.**
  - The `implement-change` skill starts every run with the change name as its item.
  - Before it launches, the skill reads the item's runs. If any run on the change is still open, including one waiting at its review page, the skill refuses and names that run. This holds whatever the workflow's name.
  - To find a change's latest review page, the skill reads the item's runs. It keeps the recent-runs scan for runs on no item and for lookup by pull request.
- **The skill follows the run through review.**
  - After it gives the review page, the skill keeps watching the run with its wait script.
  - When the person submits the page, or answers from Archon's CLI or UI, the skill says what the answer was and watches the next round.
  - It gives each new round's page, and stops watching when the run ends, reporting the merged or closed pull request.

## Capabilities

### New Capabilities
- `change-launch`: how the `implement-change` skill starts a run on the change's item, and what it does when another run already holds the change.

### Modified Capabilities
- `draft-pull-request`: changes in three places:
  - the forge check covers the thread and comment operations and the actor's type;
  - comments are read through the forge, bots are told apart by the actor's type, and there is no page limit;
  - the CI report carries thread ids.
- `pull-request-finalization`: the fixer records a decision per thread, and a script posts the replies and resolves the fixed threads through the forge.
- `review-response`: the skill finds a change's latest page through the change's item first, and follows the run through each review round until it ends.

## Technical Approach

- `.shared/lib/ci-comments.ts` builds its feedback from `pr.threads` and `workitem.comments`, called through `archon forge` like the pack's other forge reads.
  - The rules for what counts as feedback stay the same. The bot test reads `type` instead of `__typename`.
  - An absent `type` counts as a person, as a missing `__typename` does today, so missing metadata cannot hide feedback.
  - The forge gives an outdated thread no line, where GraphQL gave `originalLine`.
- The forge check reads `actor.self` and refuses when the read succeeds without a `type`.
  - A GitHub App token can't read `actor.self`, and the check passes in that case.
- The fixer's thread decisions are part of the result it already returns, which a script node in finalize's loop posts. This follows the pack's rule that scripts own the pull request's state. Archon's own delivery workflow does the same in `sdlc/deliver/scripts/threads.ts`.
- The skill launches with `--item <change-name>` and `--no-wait`.
  - With `--detach`, Archon acknowledges a launch before it checks the item, and the child then cancels the run. So the skill's own check comes first, and `--no-wait` is the backstop for a launch at nearly the same moment.
  - A launch that comes back cancelled because the item was held is reported as held.
  - Archon holds an item against the same workflow name only. The skill's check covers every run on the item, so the installed pack's new workflow name does not open a gap.
- The design records two Archon item behaviors that do not change what the skill does:
  - A fresh run on an item reuses the `--config` file of the item's last run. The skill passes an empty one, so the run reads the install's config.
  - A merge through `archon forge pr.merge` records the pull request's base, the default branch, as the item's landing branch.
- Items need Archon's database store, which is its default. A launch under the file store fails, and the docs say the plugin needs the database store.
- A failed item read is an error, never an empty history. The skill registers the repository with `archon project add` before it reads, so an unregistered repository is not mistaken for a failed read.
- The skill's wait script, `wait-run.sh`, gets a mode that waits while the run is paused at its review page and returns when the pause is answered. It reads what the answer was from the item. The skill then starts the ordinary wait again, which returns at the next page or the end. Each return wakes the agent; the waits themselves use no model time.
- Launches that do not use the skill, such as evaluation launches, are not affected, and no run's end state changes.

## Out of Scope

- Showing a run's cost and tokens on the review page and the pull request. It is filed as the issue "Show a run's cost and tokens on the review page and the pull request", because Archon writes a run's usage totals only when a pass ends.
- Installing the pack with `archon plugin add`. That belongs to the plugin's install change.
- Leaving a blocked run's question on its item and starting the run again when it is answered.
- Run budgets, metrics, `workflow:` sub-runs and typed answer forms.
- Trying Archon's own review workflow in place of the pack's reviewer, or renaming `review_strategy`.
- Proposing the fork's changes upstream, and the address `archon serve` listens on.
- Moving the pack's own state files onto Archon's loop and return records.

## Impact

- Pack code, all under `factory-workflows/archon/.archon/workflows/codagent/`:
  - `.shared/lib/ci-comments.ts`, `.shared/lib/ci.ts` and `.shared/lib/ci-report.ts`;
  - the forge check in `.shared/lib/forge.ts`;
  - a new finish step that posts the fixer's replies, and its node in the CI loop of `finalize/finalize.yaml`;
  - the CI wait's output in `acceptance/acceptance.yaml` and `feedback/feedback.yaml`, for the handoff's re-read.
- Agent instructions: `finalize/commands/fix-pr.md`, `finalize/commands/repair-ci-wait.md` and `.shared/commands/acceptance-handoff.md`.
- The launch skill: `human-workflows/archon/plugin/skills/implement-change/SKILL.md` and its `wait-run.sh`. The plugin's version does not change.
- Docs:
  - the forge section of `factory-workflows/archon/AGENTS.md`;
  - `docs/glossary.md`;
  - `docs/setup.md`, where `gh` leaves the pack's requirements. It stays for define's finish.
  - `human-workflows/archon/README.md`, which lists `gh` among the pack's requirements.
- Archon's attention list:
  - A failed or stopped run now leaves its change listed as stopped in `archon workflow attention` and Archon's UI, until another run starts on the change.
  - A recorded merge clears it.
- Users need a forge GitHub plugin that supports the four thread and comment operations and reports the author's `type`. The forge check refuses a run before any agent spends when it does not.
