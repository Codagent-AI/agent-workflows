## Outcome check

With bun tests on `renderReport` in `factory-workflows/archon/tests/`:

- A result with successful and skipped checks renders `## CI Status: passed, <n> skipped` with the right count. Each skipped check is under `### Skipped Checks` and not under `### Passing Checks`; each successful check is under `### Passing Checks`.
- A result whose checks were all skipped renders the count and the skipped heading, with no `### Passing Checks` section.
- A result with no skipped check renders the status line with no suffix and no skipped heading.

At least the first case should fail against the code before the change.

## What must keep working

- Skipped checks do not block: a wait whose checks include skipped ones (forge `state: green`, `nativeResult: skipped`) still ends before the deadline with `status: passed`, and `finalizeProblems` on that result lists no problem.
- A `neutral` check stays under "Passing Checks".
- Failed, pending, comment and error reports render as before when nothing was skipped.
- The existing checks pass, run from `factory-workflows/archon/` after `bun install`:

```sh
bun test tests/
bun run test:fixtures
bun run lint
```

## Acceptance limits

The work item gives no limits, so:

- Local testing only: the commands above, and rendering a report locally from a fake forge result.
- No paid use. No live trial.
- No changes to outside systems: do not push to, open or edit anything on a forge as part of testing, and do not touch the source issue or pull request.
- No credentials or services are needed.
- Cleanup: remove any temporary files or repositories the testing created outside the tests' own sandboxes.
