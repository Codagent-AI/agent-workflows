---
name: crosscheck
description: Run independent reviews of the code, diff, document, or plan you name, then report checked findings.
disable-model-invocation: true
---

# Crosscheck

1. Use the subject the user named. Write a self-contained review prompt with the subject, scope, relevant context and any review instructions. Include the instructions as text. Strictly tell reviewers to change nothing.
2. Call `crosscheck` once with that prompt. Supply `change_name` only to record the review against a named OpenSpec define in progress. If the tool reports missing configuration or acpx, use the setup skill.
3. While the result is `running`, call `get_crosscheck` with its `crosscheck_id` until it finishes. Use `cancel_crosscheck` with that ID if the user asks to stop.
4. Verify each finding against the relevant source. Combine duplicates, explain confirmed disagreements, and report one combined result. Include every failed reviewer and every changed path the tool reports.

## Running a reviewer by hand

Prefer the `crosscheck` tool. If you must call acpx yourself, a config entry's `cli` is the reviewer's CLI, not always an acpx agent name. Pass `claude` and `codex` as positional agent names. Pass agy as a custom agent command: `acpx --cwd <dir> --approve-reads --model <model> --timeout 900 --agent "agy acp" exec -f <prompt-file>`. Positional `agy` hangs at `initialize` and ignores `--timeout`. With `--approve-reads`, tell the reviewer to use file read and search tools only: acpx denies a shell command and ends the run with exit code 5 and no report.
