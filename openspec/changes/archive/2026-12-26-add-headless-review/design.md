# Design

## Context

See `proposal.md` for the motivation. This change touches the Archon pack in `factory-workflows/archon/` and the `codagent-archon` plugin in `human-workflows/archon/plugin/`. These facts shape the design:

- `publishPackage` in `factory-workflows/archon/.shared/lib/publish-review.ts` builds the page's final data and embeds it in the HTML through `renderPage` and `pageHtml`. No file holds it. `review-page-data.json` is the page reviewer's draft, written earlier by `page-review.ts`.
- The run matches an answer to an item by a source code, such as `DECIDE-3`. The item's `id`, such as `orange-1`, is for display and page edits only. `review-page.js` chooses which source to send, with one rule for a question, one for an item with no question and one for a factory item.
- The run reads the published items back from the page's HTML (`publishedItems` in `review-pages.ts`), and fills in each choice's label, detail and kind itself. It refuses a stale round or head and feedback that asks for no work. It does not check for unanswered questions, and it counts an unknown option as work.
- On feedback, an item that the answer leaves out stays open and comes back on the next page. The page therefore sends every Low question, and a blank `note` choice for every concern with no question.
- On a merge, the run keeps only follow-up and `file-issue` choices.
- `archon workflow answer` stores an answer. A server, or `archon workflow wake`, continues the run.
- The plugin and the pack are installed separately. The plugin's helpers are shell scripts that need only `archon`, `jq` and `curl`.

## Goals / Non-Goals

**Goals:**

- One place decides an item's answer code, and both the page and the plugin use it.
- The rules an answer must pass are enforced by a script, not by the agent's care.
- The skill's text stays short and leaves judgment to the agent.

**Non-Goals:**

- Changing how the run reads the published page or an answer.
- Sharing code between the page's browser script and the plugin's shell script.

## Approach

### Data file (pack)

`renderPage` in `publish-review.ts` splits into two steps: build the final data object, then render it with `pageHtml`. `publishPackage` writes `review-page-round-<n>.json` with that object plus two fields: `leftOff`, the ranking's left-off entries with their sources and reasons, and `blocked`, the steps from `blockedSteps` that keep Merge off the page, such as `["finalize"]`. Both go only in the JSON file, so the page does not carry data it does not show. `recordAnswer` still updates only the HTML.

`buildPageData` in `review-page-data.ts` adds `answerItem`, the source code an answer must use:

- on each question: the question's own `source` when it has one, otherwise the item's first source that no question owns and that is not in `unlinkedSources`, otherwise the item's first source;
- on each concern with no question: its first source that is not in `unlinkedSources`, otherwise its first source;
- on each factory item: its `factory:` source.

These are the rules in `review-page.js` today. The page script drops its own copies and reads `answerItem`. The HTML holds its data and its script together, so pages that are already published keep working.

The "What a run writes" table in `factory-workflows/archon/AGENTS.md` gets a row for the file.

### `review-run` (plugin)

`human-workflows/archon/plugin/skills/review-run/` holds `SKILL.md` and `send-answer.sh`.

The skill finds the run with the lookup that `implement-on-archon` describes. It reads the round from the wait message, which begins `Review round <n>:`, and reads the data file with `archon workflow artifacts <run> review-page-round-<n>.json`. That works with no server running. When the file is missing, it uses `serve` and gives the page's address. It reads the run's other records the same way, and the committed logs, test plan, checklist and code from the run's `working_path`. It reads the pull request's state with `archon forge`, and looks for existing factory issues with `archon forge workitem.search` in `Codagent-AI/agent-workflows`.

`SKILL.md` states the order of presentation, that the skill may add items and options, and when it needs approval. Beyond that it gives only facts the agent cannot guess:

- In feedback, Other text and any note count as work, so they start another round. A merge keeps only follow-up and factory issues, with the notes on them, and drops everything else.
- An item that the skill raised goes in the general note. An option it added goes as Other on a question, or as the item's note when the item has no question.
- Filed factory issues are public.
- The logs in the artifacts folder are out of date after the first round.

It does not prescribe how to review.

### `send-answer.sh`

```text
send-answer.sh <run-id> <launch-checkout> <choices.json> [--check]
```

The skill writes the choices file:

```json
{
  "round": 2,
  "action": "feedback",
  "choices": [
    { "item": "DECIDE-3", "question": 0, "option": "run-live", "note": "" },
    { "item": "DECIDE-7", "question": 0, "option": "other", "other": "Keep the old flag for one release" },
    { "item": "factory:live-run-overcount", "option": "file-issue" }
  ],
  "note": "Also add the missing timeout test.",
  "comments": [{ "file": "evidence/round-1/list.png", "comment": "The title is cut off" }]
}
```

The script works in this order:

1. Read the run with `archon workflow get --json`. Refuse unless it is paused at an unanswered wait whose message begins `Review round <round>:`. Keep the pause ID, with the same fallback for an old wait that `wait-run.sh` uses. Every `archon workflow` call here passes `--cwd <launch-checkout>`.
2. Read the round's data file.
3. Check each choice against the data. The item and question must match an `answerItem`. The option must be one of the question's options, or `other` with text. `note` is valid for an item with no question, and for a factory item. `file-issue` is valid only for a factory item. Each comment's file must be one of the round's screenshots or commands. Two choices for the same question or item, or two comments on one file, are refused.
4. For feedback, refuse when a High or Medium question has no choice. Add each missing Low question with its first option, which is the recommended one, and a blank `note` choice for each concern with no question that the choices leave out. Refuse when nothing asks for work and the data's `merge` is true. A choice asks for work when its option's kind is `work` or it has a note or Other text. A comment or a general note also asks for work. A follow-up or a `file-issue` choice alone does not, as on the page.
5. For a merge, refuse when the data's `merge` is false, and name the steps in `blocked`. Keep follow-up and `file-issue` choices with their notes, which go into the issue. Leave out accept choices and `note` choices that have no note text. Refuse everything else, because the run would drop it, and name each one: a work or Other choice, a note on any other choice, a comment, and a general note.
6. Build the answer in the page's format, with the data's `round` and `head`, and a general note as the choice `{ "item": "note", "question": 0, "option": "", "note": ... }`. Leave out a blank general note, because the run counts any general note as work. Feedback always has both comment lists, empty or not: `screenshotComments` with `file`, `round` and `comment`, and `commandComments` with `ref`, which is the command's file, `round` and `comment`. Here `round` is the acceptance round of the evidence entry, not the review round.
7. With `--check`, print the answer and stop. Otherwise send it with `archon workflow answer --data-file <file> --cwd <launch-checkout> --json` and report the result. Archon does not accept `--ref` beside `--data-file`, so the file holds `{ "ref": "<run>:<pause>", "text": "<the answer as a JSON string>" }`.

A refusal exits non-zero, lists every problem found and sends nothing. A failed send also exits non-zero with Archon's message, and the choices file stays for a retry. When the round is answered elsewhere between the check and the send, Archon refuses the old pause ID.

The skill runs `--check` before it asks for the go-ahead, so an approved answer is not refused for a mistake in it. After sending, it uses `serve` and follows the run as `implement-on-archon` describes.

### `implement-on-archon` (plugin)

`wait-run.sh` loses `--answer`, `--pause`, `poll_answer` and `answer_kind`. Its ordinary mode does not change, including `--continuation-since` and `--quiet-continuation`.

In `SKILL.md`:

- When the wait stops at a review page, the skill gives the address, mentions `review-run` and stops.
- When the person says they answered, or `review-run` sent an answer, it uses `serve` and starts the ordinary wait. If no answer arrived, that wait stops at once at the unanswered pause, and the skill says so. If the answer is stored but the run has not continued, the existing steps for `not-continued` apply unchanged. When `serve` already failed before the wait, the skill has told the person how to continue the run, so it starts the wait with `--quiet-continuation`.
- In a later session, a run that waits at an unanswered page gets its address and no wait. Any other open run gets the ordinary wait.
- The skill's description no longer says that it watches through the final outcome.

### Other files

- `.claude/skills/setup-trial/scripts/workflow.sh` waits for its merge answer by polling the run's record until the pause it answered has `answeredAt` or is no longer the current pause. It then starts the ordinary wait. It keeps its time limit and its `NOT-ANSWERED` report.
- `docs/reviewing-a-run.md` gets a section on reviewing in conversation, and says to tell the agent after answering on the page. `human-workflows/archon/README.md`, the layout in `human-workflows/archon/AGENTS.md` and both plugin manifests' descriptions name the new skill.
- `.github/workflows/ci.yml` adds `human-workflows/archon/plugin/**` to the `archon` path filter, because the suite now runs both of the plugin's scripts named above.

### Verification

`factory-workflows/archon/tests/review-send.test.ts` publishes a round, runs `send-answer.sh` with the suite's fake `archon`, and passes the sent text to `startRound`. This checks the contract between the pack and the plugin from both sides. It also covers the script's refusals and the values it fills in. The tests of the page cover `answerItem`. No test reads skill text.

## Decisions

**Save the final data as a file, not extract it from the HTML.** Extraction needs no pack change and works on older runs. But it ties a separately installed plugin to the page's markup, and it still leaves the answer code rules in the page's script.

**Work out answer codes in the pack.** The alternative is to copy the three rules into the shell script. The copies would drift, and a wrong code is silent: the run drops the response entries.

**Read files through Archon's CLI, not its server.** A review then works when no server can start. Only continuing the run needs a server.

**Put the rules in a script.** Past sessions missed choices and used the wrong codes. A script finds this every time. The agent keeps the judgment: what to recommend, what to raise and how to explain it.

**Use a small input format, not the page's full answer.** The agent writes only what was decided. The script adds the head, the defaults and the comment lists, which are mechanical and easy to get wrong.

**Use shell and `jq`.** The plugin's other helpers do, and people who install a release of Archon may have no `bun` on their PATH.

**Refuse a merge that would drop something.** The run drops it silently. A refusal that names it does not depend on the agent noticing.

## Risks / Trade-offs

- [The script's rules repeat some that the page and the pack have] → The test runs the script's output through the pack's own answer code, so a difference fails the suite.
- [The plugin and pack versions differ] → A new plugin with an older pack finds no data file and gives the page. An older plugin with a new pack works as before.
- [A CI change to the path filter is easy to lose] → It is one line in an existing filter, and the suite still runs on every pack change.
- [`workitem.search` may be missing or refused] → The skill says that it could not check for duplicates and continues.

## Migration Plan

No data migration. Runs already waiting at a page have no data file, and are answered on the page. People who relied on the skill to notice their answer must now tell it. The release notes say so.
