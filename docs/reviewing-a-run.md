---
title: Reviewing a run
group: Guides
order: 4
description: How to review a finished change in conversation or on the review page, how concerns are ranked, the decision and dispute logs, and how to answer, retest and merge.
---

# Reviewing a run

Your review comes at the end of a run. The run ranks what needs your call and waits. You review the items, then send feedback, which runs another round, or you merge.

Review [in conversation](#review-in-conversation) with the `review-change` skill. The run also publishes an experimental [review page](#the-review-page) with the same items.

The wait has no time limit, and the run keeps its worktree while it waits. With `review_page: false` or `stop_after: acceptance`, the run publishes no round and does not wait, so there is nothing for `review-change` to answer. See [Roles and settings](roles-and-settings.md#pack-settings).

## Review in conversation

This is the recommended way to review. When the run waits, ask your agent to review the change, or start the `codagent-archon` plugin's `review-change` skill with a change name, issue, pull request, or run ID:

| CLI | Command |
|---|---|
| Claude Code | `/codagent-archon:review-change <target>` |
| Codex | `$review-change <target>` |

The skill gives you a second opinion. It reads the published round data and the run's records, gives its merge or another-round verdict, and walks you through the open items with its own recommendations. You can go through every item individually. In questions about what to do with an item, the skill puts its own recommendation first and labels alternatives that take less or more work as “(simpler)” or “(more complex)”.

The last question tells you what your choice will send. The skill needs your yes to merge. If you decline and request no work, the run keeps waiting. Once your decisions settle the answer, the skill sends it, tells you what it sent, and follows the run to the next page or its outcome. Factory issues you choose to file are public.

Each published round has a `review-page-round-<n>.json` artifact. If the round was published before the pack saved this file, the skill gives you the review page address.

## The review page

The review page shows the round's items in a browser, with the screenshots and command output behind them. Use it when you want to look at the evidence yourself, or answer there instead of in conversation.

> **The review page is experimental.** It may change in any release, including how you answer from it. If it doesn't work for you, use `review-change`, or see [Answer from Archon's CLI or UI](#answer-from-archons-cli-or-ui).

The page for the latest round is at one fixed address for the run:

```text
<archon address>/api/artifacts/<run-id>/review-page.html
```

The `implement-on-archon` skill gives you this address when the run waits, then stops following. Tell the agent when you have answered the page so it can follow the next round or report the outcome. Ask it for the page of a change name or a pull request, and it finds the run. Each round's page is also its own file, `review-page-round-<n>.html`, and the pull request description links each round's page when the `archon_url` setting names your Archon server.

The pull request description holds the change summary and the run's state: succeeded, or needs attention. It says how many high concerns need your call, and names the archive or finalize failure that hides Merge, if there is one. The page itself does not show the run's state.

### What the page shows

In this order:

1. **Header.** The round, the repository, a link to the pull request, the head the page shows, the run, links to the committed decision and dispute logs, and the number of concerns.
2. **Description.** The change summary and a size count by language, from `cloc`, for the pull request against its base. Lock files aren't counted. From round 2, it opens with "Since round n", a list of what the last round did: the answers that got work done, the follow-up issues filed, its other commits, the base merge and the retest. It also names each finding the round's code reviews made and what became of it: fixed, on this page, or left as minor. Answers that needed nothing done aren't listed.
3. **Key evidence.** Up to five screenshots or command outputs the ranking picked, with the tester’s title, outcome and links to any results it recorded. Older entries use their recorded note. Open a command entry to see its command and excerpt of up to 20 lines. The full output stays in the run. A line of JSON wider than 100 characters shows indented, one field to a line, when only its spacing changes. Other long lines, and the command, wrap instead of scrolling sideways. A quote taller than its box scrolls down inside it.
4. **All acceptance evidence,** grouped by acceptance round. Each screenshot opens in a viewer that fits the width, and zooms with buttons, ctrl and the scroll wheel, or a pinch. Fit returns it to the width.
5. **Concerns.** High, then Medium, then Low, numbered across the page.
6. **Factory problems.** Factory mistakes appear when they cost lost work or a needed check, left a false statement on the page, PR or committed record, gave you an extra decision, wasted a whole round or pass, or caused an unapproved or unexplained outside change. Factory items can also cover run-only disputes or failed acceptance. Check "File issue" to report one in `Codagent-AI/agent-workflows`, which is public. The issue holds the item's title and text, your note and the run's ID. Unless the run is in `agent-workflows` itself, the workflow doesn't add the repository's name or pull request. Read the text before you file it.

A contents list sits beside the page. Every link that leaves the page goes to GitHub: the pull request, a committed file and line range at the page's head, a log, or a commit. Nothing links to the machine that ran the run.

The page shows no white items and no testing evidence section. What went right stays out, apart from the key evidence.

## Concerns and tiers

Every item that needs a person is a concern. The reviewer ranks each one into exactly one tier. The page labels the tiers High, Medium and Low.

| Tier | Meaning | Examples |
|---|---|---|
| High (red) | Check before you merge. Always shown. | A spec behavior that failed. A behavior still not verified without CI credit, including a live check whose allowance was used up. Acceptance, the archive or finalize failed. A decision that departs from the definition. |
| Medium (orange) | Needs your judgment. | A coverage gap the ranking agent recommends checking. Commits made after acceptance. A dispute that needs a spec change, unless its gap should block the merge, which makes it High. A review finding still disputed or never fixed. An audit finding the implementor didn't fix. A pull request comment left unfixed that could change behavior. A decision that changes scope, weakens a guarantee, affects other callers or is costly to reverse. |
| Low (yellow) | Probably fine. | An untried known risk area, a required acceptance check that is open or inconclusive, or a spec behavior that acceptance and tests both missed, when the ranking agent leaves the decision to you. A new decision or dispute that repeats an item you already answered, shown with your earlier answer. Any other decision or dispute, such as a style comment left unfixed. |

There is no white tier: what passed is not an item.

A script finds each item the run's own files require, places omissions, and raises items below their required tier. The Factory section reports dropped items that the page could not otherwise show and page review edits the script skipped. A repeat of an item you already answered is required only at Low. Items that share a root cause become one item, in the highest tier any of them reaches.

When a `not verified` row names a test covered by CI and finalize CI passed at the current head, the review page gives the row CI credit. The row can appear at Low or on the “Not tried live” list. The page uses the suite result and the test citation to award credit. If the row also names a live test whose plan entry does not say `Live in CI: yes`, the row receives no CI credit and stays High.

Each concern has a type tag:

| Type | What it covers |
|---|---|
| Risk | A spec behavior that is not verified, a required acceptance check still open, or a known risk area left untried |
| Failure | A spec behavior that failed, or a failed step: acceptance, a retest, the archive or finalize |
| Agent decision | An entry in the decision log |
| Dispute | An entry in the dispute log |
| Late commit | Unreviewed commits after the accepted head |
| Human check | A check the test plan leaves to you |

A merged item lists each type it covers. Item text is written for a person, without decision codes or file paths in the prose.

## Questions

Each High, Medium and Low concern ends with one or more questions. A question offers two to four options, the recommended one first, then Other for free text. Every question takes an optional note.

- Low questions start with the recommended option chosen.
- High and Medium questions start with nothing chosen. You must answer them before you can send feedback.
- The page does not keep answers across a reload.

An item you accept or send to a follow-up without a note or Other text stays off later pages. A reorganized decision or dispute log entry stays closed. A genuinely new problem gets a new log entry. A failed checklist row or step can return when its underlying record changes. A work request stays open until the response records that it was handled. A requested code-review finding remains open until the review confirms a fix and can return as a dispute or a decision explaining an accepted decline.

You can also comment on any screenshot or command output, and in a box under the summary for anything without its own place. These go with your feedback.

A failed step is a High concern. Its first line says what failed. Its options fit the cause. When the setup kept the tester from testing, it says nothing was tested and why, and doesn't offer to fix it in the next round.

## Send feedback

**Send feedback** can always be clicked. Before you click, the page says how many concerns have unanswered High or Medium questions. If any are unanswered, nothing is sent. The page marks them, links to each concern, and scrolls to the first. The page also requires a work choice or written feedback, except when archive or finalize needs a retry.

Feedback is one answer to the run's wait: every answer, note and comment, the page's round, and its head. Then the page shows what was sent and when, and both buttons are disabled. Reopening the page later shows it as a read-only record, even from a copy of the artifacts.

A feedback round then:

1. Files a GitHub issue for each answer that chose "File a follow-up issue", with the item's title, its text and its log entry. The issue's link goes on your answer and in the next page's "Since round n". An issue that can't be filed becomes at least a Medium concern, and each later round tries again until it is filed or you answer that concern without asking for work.
2. Merges in the latest base branch, and the pull request branch's remote tip if it moved. It resolves conflicts and records any judgment call in the decision log. A conflict that needs a person becomes a High concern on the next page.
3. Has the implementor address each answer, note and comment.
4. Runs code review, with one fix round, and pushes.
5. Reruns the archive if it hadn't passed, then finalize. With code review on, each fix finalize makes for CI gets its own review, with one fix round, before it is pushed.
6. Ranks again and publishes the next page.

There is no limit on rounds. A round with nothing to change still writes a new page. A failure in a step becomes a High concern on the next page, and the run still waits. An agent that fails outright fails the run, and resuming continues that round from your saved answers.

### Feedback that needs a spec change

The implementor does not change approved behavior on its own. If your answer asks for behavior the specs rule out, it logs a dispute, and the next page shows it as a Medium concern, or High when the gap should block the merge. It has three options: a spec edit the page describes in plain words, filing a follow-up issue and merging without it, or dropping it. A request for a new capability or a large revision gets only the follow-up and drop options.

The spec edit changes the spec and the code together, in the change's delta before the archive has passed and in `openspec/specs/` after it.

### Retest and review a late commit

A Late commit concern covers commits after acceptance that no code review read. A code review removes every commit it read from later Late commit lists, including during feedback and finalize. It lists each acceptance journey those commits could affect, with its code, title and the commit that touches it.

- **Retest** reruns the listed journeys in a new acceptance round, whose evidence joins the page. If it passes, the commits leave the concern. If it fails, the round doesn't fix it. The failure is a High concern on the next page.
- **Run a review round** has the reviewer review the commit, the implementor fix what it finds, and the reviewer check the fixes. It isn't offered when code review is off.

A commit stays on the page until a review round has read it, or you pick another option for it.

## Merge

**Merge** appears only when the archive and finalize passed. If High or Medium concerns are open, it first counts them and tells you which follow-up and factory issues will be filed. It sends Merge, the page's round and head, and the selected issue choices.

The run merges the pull request at that head, files the selected issues and ends. If filing fails, the final status lists the missing issues, with their titles and bodies saved in the run artifacts.

- If the branch moved or no longer merges cleanly, the forge refuses. The next round files any selected issues, resolves conflicts, and publishes a new page that says why the merge was refused.
- If the repository's rules refuse, for example it needs an approval, the run asks again with the forge's reason and starts no round.
- If the forge can't say whether the merge happened, the run reads the pull request back.
- If you merged or closed the pull request yourself, your next answer ends the run: as merged, or as failed when it was closed.

The run never merges unless you choose Merge, and with the review page off or the run cancelled the pull request stays open.

## Answer from Archon's CLI or UI

The page sends through Archon. It can't send when opened as a file, or when the run is no longer waiting for that page's round. Then it says why, keeps your answers, and offers them as text to copy with the Archon command that sends them.

Archon's CLI and web UI answer the same wait with plain text:

- `merge` merges at the current page's head.
- Any other text is feedback for the current round, with the text as a note.
- An answer carrying an earlier round, or an empty answer, starts nothing. The run keeps waiting.

From a shell, look up the wait's id, then send the answer:

```sh
run=<run-id>
pause=$(archon workflow get "$run" --json | jq -er '.metadata.wait.pauseId')
archon workflow answer --ref "$run:$pause" --text merge
```

For feedback, pass your note as the `--text` value instead of `merge`. An answer for an earlier pause is refused, and Archon names the current one.

## What an answered run needs to continue

Archon stores your answer, but the run goes on only on a host that is running. Use `archon serve`, or run `archon workflow wake`. The host also needs the forge and provider logins, and optionally `cloc`. The fork release binary provides Bun for the pack’s scripts. If the host runs the fork from source, put `bun` on `PATH`.

The page sends only to an Archon server without web login, or with its web UI origin configured. If the page can't reach the wait, it says so. See [Troubleshooting](troubleshooting.md#a-review-page-answer-does-not-continue-the-run).

To request work on the forge, use a review thread, a requested-changes review, or a submitted comment review with text. Finalize acts on a comment review until its body is handled. Acceptance and retests list unhandled bodies for the tester to judge while keeping the CI status. Top-level conversation comments and approval notes are informational.

## The two logs

The agents write both logs as they work. After acceptance a script numbers the entries and commits them in the change folder, so the archive keeps them and CI covers the commit. Later entries go into the committed logs. The page links to the logs and doesn't show their entries. The concerns on the page are the ranked view of them.

**The decision log**, `decision-log.md`, holds each point the definition didn't settle that an agent settled itself and that could change behavior, scope or integration. It also holds each high or medium review finding that the agents agreed not to fix. It has no entry for work that went as expected. Entries are numbered `DECIDE-1`, `DECIDE-2` and so on.

An illustrative entry:

```text
## DECIDE-7: Kept the CSV endpoint beside the new PDF export
- Step: acceptance fix, round 2
- Question: remove the CSV endpoint, or keep it?
- Decision: keep it
- Alternatives: remove it, or point it at PDF
- What breaks if wrong: callers of the CSV endpoint lose their data
- Rationale: two other callers use it
```

**The dispute log**, `dispute-log.md`, holds each high or medium review finding still disputed or never fixed, each audit finding the implementor held isn't a violation, and each pull request comment the finalize fixer didn't fix, with both sides. Entries are numbered `DISPUTE-1` and so on.

An illustrative entry:

```text
## DISPUTE-2: File names from titles aren't cleaned
- Reviewer: a "/" in a title breaks the path.
- Implementor: titles are checked on save.
```

The round’s response names any log entries it wrote while carrying out your answer. The logs keep settled disputes as records.
