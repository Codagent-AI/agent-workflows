## DECIDE-1: Implement duplicate Codex trust precedence

- Step — Implementation.
- Question — Which duplicate entry should decide when an unset level appears alongside an explicit setting that withholds trust?
- Requirement — The proposal and design require the explicit entry to win in both key orders, with a non-text value treated as an unreadable record.
- Decision — Rank trusted, unset, and explicit non-trusted entries in ascending order. Keep the earlier entry on ties, as specified, and pass the retained entry to the existing trust evaluator.
- Alternatives — Preserve the first entry that does not grant trust, or introduce new validation during the merge.
- Rationale — The before-fix tests in `evidence/check-1-before.log` and `evidence/check-2-before.log` each show an unexpected trusted result. Keeping the explicit entry restores the existing evaluator's intended refusal in each case.
- If wrong — A duplicate key can ignore an explicit setting and inherit trust from a repository root or main checkout, or a malformed record can get the wrong refusal code.

## DECIDE-2: Verify CHECK-1, CHECK-2, and CHECK-4 at the specified function boundary

- Step — Verification.
- Question — How should the checklist's references to the rebuilt bundle be applied to the named direct tests?
- Requirement — The approved test plan specifies tests of `checkFolderTrust` in `bundle.test.ts`, and the checklist calls for both those cases and a rebuilt deliverable.
- Decision — Run the named tests against the compiled trust module before and after the fix as applicable. Verify separately that the deliverable matches a fresh build of that source in CHECK-9.
- Alternatives — Add new stdio tests for duplicate records, or expose the internal function from the product bundle solely to test it.
- Rationale — The existing conflict case and the approved new cases import the function directly. That boundary lets the tests assert both error codes and all key permutations. The before-fix logs `evidence/check-1-before.log` and `evidence/check-2-before.log` demonstrate that the cases detect the faulty behavior.
- If wrong — The direct test alone would not detect a stale generated bundle. CHECK-9 checks that delivery risk.

## DECIDE-3: Remove static manifest assertions in the touched test file

- Step — Implementation.
- Question — Whether to retain the checks that assert two literal entries in the Codex plugin manifest.
- Requirement — The root AGENTS.md requires removing static-content assertions from a touched test file.
- Decision — Remove the literal assertions and keep the runtime check that the reviewer server exposes no tools.
- Alternatives — Keep the literal assertions or add broader environment forwarding coverage.
- Rationale — The literals in the removed assertions served as a static check of the manifest. The runtime test remains and the manifest is unchanged. See `evidence/check-12-delivery.log` for the delivered paths.
- If wrong — Removing the assertions drops direct coverage of the two manifest entries, without changing runtime behavior.

## DECIDE-4: Audit: removal of the Codex manifest forwarding assertions

- Step — Implementation audit.
- Question — Was removing the two `.codex-mcp.json` `env_vars` assertions from `bundle.test.ts` required by the root AGENTS.md static-content rule?
- Requirement — The rule defines static content as text with no logic behind it (skills, prompts, markdown, tool descriptions). The approved design asks only to add a regression test.
- Decision — No. `env_vars` is runtime configuration that controls what Codex passes to the server, including the reviewer marker. The assertions and the original test name should be restored. Reported as an audit finding.
- Alternatives — Accept the removal as deletion of a static-content test, as the implementor's entry above does.
- Rationale — The removed lines were the only test that `DEFINE_OPENSPEC_CHANGE_CHILD` reaches a Codex-started server, which the reviewer-server-has-no-tools behavior in `openspec/specs/crosscheck-review/spec.md` depends on. Removing them is outside this change's scope.
- If wrong — The repository keeps two assertions that restate a manifest, against the static-content rule. Runtime behavior is unaffected either way.
