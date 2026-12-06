# Proposal

This change is for the Archon pack in `factory-workflows/archon/`, with one line in the `implement-on-archon` skill and the pack's docs. Paths are from the repository root.

## Why

The `review_wait` setting, on by default, makes a run wait at its review page for feedback or a merge. With `false`, the run publishes the page and ends, and the page shows no buttons. Only the evaluation harness turns it off, and it also sets `stop_after: acceptance`, which already skips the page and the wait. Nobody else needs a page that cannot be answered. The setting adds a path to every layer: the pack settings, three setup workflows, the review rounds, the forge check, the page and the docs.

## What Changes

- **BREAKING** The pack no longer declares `review_wait`. A run that publishes its review page always waits. `stop_after: acceptance` and `review_page: false` still skip the page and the wait.
- A launch with `--input review_wait=...` is refused by Archon as an undeclared input, as for any unknown input.
- The forge check asks for `pr.merge` and `workitem.create` when the run publishes a page. Before, it asked when `review_wait` was true. With `stop_after: acceptance` or `review_page: false` it does not ask.
- The review page always offers its buttons. The "no buttons" mode is gone.
- Docs and the skill stop naming the setting.

## Out of scope

- The evaluation harness. Whether it must change is reported separately.
- Any change to what a run does when it publishes a page.

## How to observe it

- `.pack/pack.yaml` has no `review_wait`, and `archon workflow run codagent-implement-change --input review_wait=false` is refused as undeclared.
- A run with the defaults pauses at `wait-for-review` after `publish-review-package`.
- A run with `stop_after: acceptance` or `review_page: false` passes the forge check on a plugin that offers no `pr.merge`.
