# Design

This change is for the Archon pack in `factory-workflows/archon/`. Paths are from the repository root. `<pack>` stands for `factory-workflows/archon/.archon/workflows/codagent`.

## Context

`review_wait` is declared in `<pack>/.pack/pack.yaml`, passed by the entry workflows to `codagent-setup`, `codagent-setup-maintenance` and `codagent-review-rounds`, and read in these places:

- `validate-inputs` through `packInputProblems` in `<pack>/.shared/lib/params.ts`.
- `check-forge.ts`, which passes it to `checkForgeAccess` to decide whether to ask for `pr.merge` and `workitem.create`.
- `wait-for-review` in `review-rounds.yaml`, whose `when` includes it.
- `finish-run.ts` and `publish-review.ts`, which pass it as `wait` to the page data.
- `review-page.js`, which hides every button and disables every field when `data.wait` is false.

## Decisions

1. Remove the setting everywhere it is passed. No other part of the wait changes.
2. The forge check needs the review operations when the run publishes a page. That is when `stop_after` is not `acceptance` and `review_page` is not `false`. `setup.yaml` and `setup-maintenance.yaml` pass those two settings to `check-forge`, which reads them from the environment. This keeps `stop_after: acceptance` runs, such as the evaluation's, from needing `pr.merge`.
3. `wait` leaves the publish options and the page data. The page always shows Send feedback, and Merge when the archive and finalize passed.
4. The pack adds no handling for a leftover `--input review_wait=...`. Archon refuses an input the workflow does not declare, naming the declared inputs and pack settings. Checked on Archon 0.18.0: `Cannot run workflow 'codagent-implement-change': it does not declare input 'review_wait'`.
5. Fixtures that ended after `publish-review-package` with `review_wait: "false"` now pause at the wait. They expect `paused`, as the feedback fixtures already do.

## Risks

- A project that sets `review_wait` in `.archon/packs/codagent.yaml` gets a refusal at launch. The migration is to delete the line.
- The `needs attention` and `succeeded` outcomes after a written page are no longer reachable without a wait. Their remaining path, `review_page: false`, keeps its tests.
- The troubleshooting note that suggested `review_wait: false` for stock Archon is replaced by "install the fork".
