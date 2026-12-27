# Proposal

## Why

A run ends at a review page that asks a person to decide its open items. Some people do not answer on the page. They ask an agent in an interactive session to walk them through the items, give a second opinion on each recommendation, and send the answer. This change makes that a supported way to review: a person can decide a finished round in conversation, with a checked second opinion on each open item, and send the answer without opening the page.

It works badly today because nothing supports it. The page's final data exists only inside the page's HTML. The `review-page-data.json` file beside it is a draft from before the page review's last edits, and it lacks the round, the head and the merge state. The answer's format is not written down for an agent. In past sessions this led to:

- a session that read the draft, saw 2 factory problems and advised on those, when the page had 5;
- a session that missed five "File issue" choices and first told the person there were 3 decisions, not 8;
- an answer that used the page's display IDs, so the run dropped every response entry (issue 129);
- a session that sent picks that differed from the page's recommendations without saying so.

The `implement-on-archon` skill also keeps watching the run while the page waits for its answer. That is no use when the review happens in the same conversation, and it is unwelcome when the person answers on the page. They would rather submit, then tell the agent.

## What Changes

For the Archon pack, `factory-workflows/archon/`:

- Each review round also saves the published page's data as `review-page-round-<n>.json` in the run's artifacts. The file adds the decisions the ranking left off the page, with the reasons, the code an answer to each item must use, and the steps that keep Merge off the page. What the person sees on the page does not change.

For the `codagent-archon` plugin, `human-workflows/archon/plugin/`:

- A new skill, `review-run`, reviews a round in conversation and sends the answer.
- A script beside the skill checks the answer against the round's data and sends it to the run.
- **BREAKING**: `implement-on-archon` no longer waits for the review page to be answered. It gives the page's address, offers `review-run`, and stops. It no longer notices an answer, reports what kind it was, or continues on its own. When the person says they have answered, or `review-run` has sent an answer, it follows the run to the next page or the end.
- **BREAKING**: `wait-run.sh` loses its answer mode, the `--answer` and `--pause` options.

## Capabilities

### New Capabilities

- `conversational-review`: reviewing a round in conversation. It covers the second opinion and the order items are presented in, the person's go-ahead, and the checks an answer passes before it is sent.

### Modified Capabilities

- `review-page`: each round's final page data is also saved as a file, with the left-off decisions and the answer codes.
- `pack-settings-and-run-files`: the files a review round keeps include the data file.
- `review-response`: the skill stops at the review page instead of watching for the answer. The requirements on reporting a submitted answer and on a long review are removed. Following the run after an answer and picking up a run in a later session change to match.

## High-Level Approach

**Data file.** The code that builds the page already holds the final data, so it writes the data file when it writes the page. The file does not change when the round is answered. The pack works out each item's answer code once, and the page and the new script both use it. Today only the page's own script works it out, from three separate rules. The skill and script never read the HTML or the draft. A run published before this change has no such file, and the skill points the person to its page.

The alternative was to extract the data from the block inside the HTML. That needs no pack change and works on older runs, but it ties a separately installed plugin to the page's markup.

**Finding the run.** `review-run` takes a change name, an issue, a pull request or a run, and finds the run the way `implement-on-archon` does.

**Review flow.** The skill reads the round's data and the run's records: the test plan and what was tested, and the decision and dispute logs. It reads the logs, the test plan and any code from the run's worktree, because the log copies in the artifacts folder are out of date after the first round. It opens code only to check a specific item's claim. It then presents, in this order:

1. A verdict: merge or another round, and why. This includes whether the pull request can merge: its CI, its conflicts, and whether its head is still the one the page shows. The verdict is provisional until the open items are decided.
2. Every High item, one at a time.
3. The Medium and Low items where the skill disagrees with the page or is unsure, and anything it found itself, marked as its own, one at a time.
4. The Medium and Low items where it agrees with the page, as one batch, Medium above Low, one line each with the option. The person confirms the batch once.
5. The factory problems, as their own list, with a pick to file or skip each. It looks for duplicates first and says that filed issues are public. If it cannot look, it says so and goes on.
6. The complete answer, for the person's go-ahead.

Each question in steps 2 and 3 has lettered options and shows both the factory's recommendation and the skill's. An item the skill found itself has only the skill's. The skill may also offer options the page does not have. An added option is sent as Other with its text, or as the item's note when the item has no question.

It sends nothing without that go-ahead, unless the person told it to answer for them. The person can also ask to go through every item one at a time.

**Sending.** The script takes the choices and builds the answer the run expects. It supports what the page supports: the published options, "Other" with text, notes, comments on evidence, a general note, and filing a factory issue. Something the skill found itself goes in the general note. The run already fills in each option's wording and meaning from its own page.

The script refuses any answer that names an item or option the round does not have, or that is for a round the run is no longer waiting on. The other rules depend on the action, as they do on the page:

- **Feedback** needs an answer to every High and Medium question, and must ask for some work unless it retries a failed archive or finalize. Low questions that were not discussed get the recommended option, so they do not come back in the next round.
- **Merge** is refused when the page would not offer it. A merge carries only follow-up and factory issues, with the notes on them, and the run drops everything else. So when the person has chosen a fix or left any other note and then says to merge, the skill asks which they want before it sends anything.

**Continuing the run.** Archon's CLI stores an answer but does not continue the run, so the skill uses `serve` to make sure a server is running. When no server can be started, it still sends the answer and says how to continue the run.

**Following the run.** The background wait stays for the time a run is working: from launch to its first page, and from an answer to the next page or the end. Only the wait for a person goes. If the person says they answered and the run is still waiting at the page, the skill says so. What the skill does when a run does not continue after an answer stays as it is today.

**Main risk.** The second opinion can be wrong, or only repeat the page. Showing both recommendations, asking about every High item, checking claims against the records, and requiring the go-ahead limit this.

## Out of Scope

- A second code review, or comparing a feedback round's changes with what the person asked for. A check like that belongs in the pack, and issue 148 records it.
- Replacing the review page, or running without one.
- Changing how the run reads or applies an answer.
- Remembering a person's review preferences between runs.
- Reviewing rounds published before this change.

## Impact

- `factory-workflows/archon/.shared/lib/`: the page data and publishing code, the page's script, and the "What a run writes" table in `factory-workflows/archon/AGENTS.md`.
- `factory-workflows/archon/tests/`: the existing suite also checks that the run accepts what the new script sends for a published round.
- `human-workflows/archon/plugin/skills/review-run/`: the new skill and its script.
- `human-workflows/archon/plugin/skills/implement-on-archon/`: `SKILL.md` and `wait-run.sh`.
- `human-workflows/archon/`: `README.md`, the layout in `AGENTS.md`, and the descriptions in both plugin manifests.
- `docs/reviewing-a-run.md`: a section on reviewing in conversation, and what to do after answering on the page.
- `.claude/skills/setup-trial/scripts/workflow.sh`: it uses the wait script's answer mode after it answers a run, so it needs another way to see that the answer arrived.
- No new dependencies. The script needs `archon` and `jq`, as the plugin's other scripts do.
