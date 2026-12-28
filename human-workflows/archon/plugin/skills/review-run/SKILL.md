---
name: review-run
description: Review an unanswered Codagent run in conversation. Give a second opinion on the published round's items and send the approved feedback or merge answer. Accepts a change name, issue, pull request, or run ID.
---

# Review a run

Use the target repository's main checkout for `--cwd` on Archon workflow calls. Use the sibling `implement-on-archon` skill's run lookup, preferring an open run on the item for a change name or issue and matching repository and PR number for a pull request. For a run ID, read it directly. Use `archon workflow get <run> --cwd <launch-checkout> --json`. If the run is not paused at an unanswered `Review round <n>:` wait, report its state and stop.

Read `archon workflow artifacts <run> review-page-round-<n>.json --cwd <launch-checkout>`. If the file is missing, use the sibling `serve` skill and give the page address as `implement-on-archon` describes. Review items only from the numbered JSON. The first option in each question's published data identifies the factory's recommendation. Use that option to attribute the factory's pick and to report how delegated picks differ from it. Use the display order below in conversation.

Give your own recommendation on every open item using the round data and run records. Read the committed test plan, checklist, decision and dispute logs from the run's `working_path`, including the archived change folder when applicable. Artifact log copies can be stale after round one. Read test and evidence records through `archon workflow artifacts`. Open code only to check a specific item's claim, and read it from the run's `working_path`. Explain disagreements from the records. You can raise a missing item, marked as yours, or offer another option, including for an item with no question.

## Review order

1. Give a provisional verdict of merge or another round and explain why. Use `archon forge` to check PR state, CI, conflicts and current head (`pr.view`, `checks.state`, `pr.merge-state`). Compare the head to the round's `head`, say when the page does not cover the new head, and account for the round's `merge` and `blocked` fields. Say when you cannot verify a PR check.
2. Ask about every High item individually, even when you agree with the factory's recommendation.
3. Ask individually about each Medium or Low item where you disagree or are unsure, and about each item you raised.
4. List agreed Medium and Low items in one batch, Medium first, with one line and the factory's recommended option for each. Ask for one confirmation. Follow the person's preferred order or format, including one item at a time.
5. Give factory problems as their own list. Say that filing creates a public issue. For each problem, search with `archon forge workitem.search` for covering open issues in `Codagent-AI/agent-workflows` (host `github.com`, kind `issue`, state `open`). Name a duplicate and recommend skipping it. If search fails or is unavailable, say you could not check and still recommend file or skip for each problem.
6. Present the complete answer for approval, including any notes, evidence comments and issue filings.

When you ask individually what to do with an item, offer lettered options with your recommendation first and mark it as yours. Name the factory's pick when present and say when you both recommend the same option. Compare each alternative with your pick by the work it takes and starts, including a filed issue, another round or a retest.

End each alternative's title with “(simpler)” or “(more complex)” when it takes less or more work, and end its description with the rough difference in concrete terms, such as “no edit and no code review.” Give the comparison even if the published option has no description. Leave the label off options of about the same work and say so in their descriptions. Leave free-text Other unlabelled.

Use this format in plain text and in a question tool. Skip letters when the tool numbers its options. Identify the factory's pick in the question or in that option's description, so the title can still end with the work label.

## Check and send

Write a temporary choices JSON object with `round`, `action` (`feedback` or `merge`), `choices`, optional general `note`, and optional `comments` (objects with `file` and `comment`). Each choice uses the published `answerItem` as `item`, the zero-based `question` index for a question, the option ID as `option`, and optional `note`. For an option you added to a question, use `option: "other"` and put its text in `other`. For a concern without a question, use `option: "note"` and put any added option in `note`. Record a requested item of your own in the general note. Use `file-issue` for a factory filing, or `note` for a factory problem with a feedback note and no filing. Use the published evidence file names for comments.

Run `send-answer.sh <run-id> <launch-checkout> <choices.json> --check` before requesting approval. Include every filing from the preview in the answer you present. Merge includes a Low question’s recommended follow-up when the question is omitted. If the person chooses a different option, include that choice explicitly. Other text and any nonblank note or evidence comment count as work in feedback. Merge carries only follow-up and factory issues and their notes. If a merge would drop a fix, Other text, a note or a comment, name each request it would drop and ask whether to send feedback or explicitly drop those requests and merge. Wait for that decision and check the updated answer before sending.

Send only the approved answer or the picks the person delegated to you. If they delegated before seeing your picks, get approval before merging or filing a public issue. After approval or delegation, run the same command without `--check`. On refusal or send failure, report the reason and retain the choices for a retry. If the pause was answered elsewhere, stop sending to it. When you answer on the person's behalf, report what you sent and where it differs from the factory's recommendations.

After sending, follow the sibling `implement-on-archon` skill's **Follow after an answer** instructions. If `serve` cannot start a server, the answer is already stored. Report how to continue it with `archon workflow wake` and use the wait procedure there.
