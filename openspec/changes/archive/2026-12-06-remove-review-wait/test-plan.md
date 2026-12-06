## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration obligations and the acceptance testing envelope.

This change is for the Archon pack in `factory-workflows/archon/`. Workflow paths are relative to `factory-workflows/archon/.archon/workflows/codagent/`. The pack has two automated layers, and both run in the archon CI job. No new suite or CI job is added.

- **Bun tests** in `factory-workflows/archon/tests/`, run by `bun test tests/`.
- **Archon dry-run fixtures** in `implement-change/fixtures/` and `implement-maintenance/fixtures/`, run by `bun run test:fixtures`.

The docs, the skill's `SKILL.md` and the workflow prompts are static content and get no tests. The removed setting's own test, the `review_wait` input check in `tests/params.test.ts`, is deleted.

## Integration Tests

### INTEG-1: The pack declares no `review_wait`
- Setup: `tests/params.test.ts`, the test that lists the pack's settings.
- Check: the list is `acceptance_fix_scope`, `acceptance_rounds`, `archon_url`, `review_page`, `review_strategy` and `stop_after`.

### INTEG-2: The page offers its answers in every published page
- Setup: `tests/review-package.test.ts` and `tests/review-page.test.ts`, with the publish options and the page data given no `wait`.
- Check: a published page's data has no `wait` field, and the page renders its feedback button, and its Merge button when merge is allowed. A failed archive or finalize still hides Merge.

### INTEG-3: The forge check follows the page
- Setup: the existing `checkForgeAccess` tests in `tests/forge-access.test.ts` and `tests/pull-request.test.ts`, whose flag now means the run publishes a page.
- Check: with the flag on, a plugin without `pr.merge` fails the check and the operations include `pr.merge` and `workitem.create`. With it off they are not asked for.

### INTEG-4: A published run waits
- Setup: the dry-run fixtures that end after `publish-review-package`.
- Check: each reports `paused` and reaches `publish-review-package`. The `review-page-off` fixtures still complete without a wait.

## Acceptance testing envelope

- Local tests only: `bun run lint`, `bun test tests/` and `bun run test:fixtures` in `factory-workflows/archon/`.
- One dry-run launch with `--input review_wait=false` shows Archon's refusal of an undeclared input.
- No live Archon run, forge call or push beyond the branch's own pull request; no paid use.
