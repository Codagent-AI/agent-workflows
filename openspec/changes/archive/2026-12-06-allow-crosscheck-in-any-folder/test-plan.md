## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

The change is for the define plugin's server in `human-workflows/openspec/server`. Tests cover code only. The tool description, the `crosscheck` skill and `docs/crosschecks.md` are static content, and no test reads them.

## Integration Tests

### INTEG-1: a crosscheck of another folder
- Covers: the new requirements in `crosscheck-review` (another folder, a folder that does not exist, a named folder not recorded in a define) and the modified trust requirement.
- Boundary: `crosscheck` against the fixture's fake `acpx`, a second git repository, and the fixture's trust records for both CLIs.
- Setup: the fixture in `human-workflows/openspec/server/test/helpers.ts`, a second repository next to it, the session's folder trusted and the second repository not.
- Action: start a crosscheck naming a subfolder of the second repository, trust its root, start again with an absolute and a relative path, then start with no folder; also name a missing path, a file, and `folder` with `change_name`.
- Assertions: the untrusted folder is refused with `folder_not_trusted` and the fake acpx logs nothing; once trusted, every reviewer's `--cwd` is the second repository's root; with no folder the session's repository is checked and used; a missing path or a file gives `folder_not_found`, and `folder` with `change_name` gives `invalid_request`, each with no acpx process.
- Execution: `human-workflows/openspec/server/test/bundle.test.ts`, run by `npm run check` in `human-workflows/openspec/server`, which also checks that the committed bundle matches a fresh build. The same file's stdio test pins the tool's input schema.

## End-to-End Tests

No new automated end-to-end test is warranted. The integration test drives the same server code through the fake acpx.

## Acceptance Testing Envelope

No acceptance pass beyond the integration test. A live crosscheck of another repository is optional and needs paid agent usage.

## Human-Only Testing

None.
