---
name: crosscheck
description: Run independent reviews of the code, diff, document, or plan you name, then report checked findings.
---

# Crosscheck

1. Use the subject the user named. Write a self-contained review prompt with the subject, what it is meant to achieve, scope, relevant context and any review instructions. If the user has agreed changes to the subject that are not written into it yet, list them and ask reviewers to review it as changed. Include the instructions as text. Strictly tell reviewers to change nothing.
2. Call `crosscheck` once with that prompt. Supply `change_name` only to record the review against a named OpenSpec define in progress. To review another folder, such as a different repository, supply `folder`; reviewers then run in that folder's git root, which your CLI must already trust. Do not combine `folder` with `change_name`. If the tool reports missing configuration or acpx, use the setup skill.
3. While the result is `running`, call `get_crosscheck` with its `crosscheck_id` until it finishes. Use `cancel_crosscheck` with that ID if the user asks to stop.
4. Verify each finding against the relevant source. Combine duplicates, explain confirmed disagreements, and report one combined result. Include every failed reviewer and every changed path the tool reports.
