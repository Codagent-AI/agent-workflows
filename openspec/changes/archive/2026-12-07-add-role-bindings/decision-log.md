## DECIDE-1: Implement change verification

The question is how to meet the automated testing request when the approved plan allows no new test suite and the repository prohibits tests of static prompts. The requirements are to test shell behavior, preserve the checklist methods, and keep static content out of automated tests. Use targeted automated shell unit checks outside the repository for detector code and record direct file inspections as checklist evidence for the prompts and docs. The alternatives were to add a committed suite or drive the skills with an agent. The former exceeds the approved test scope and the latter belongs to acceptance. If this reading is wrong, prompt behavior would lack the required automated coverage. Evidence for the approved test boundary is in `evidence/approved-test-scope.txt`.

## DECIDE-2: Implement change setup trial

The question is whether the checkout should update the setup trial. The approved definition requires this only if the trial is on main when built. Leave the trial out because the remote main matches the local tracking ref and has no trial directory. The alternative was to update or bring in the trial from its separate branch, which would exceed the approved condition. If the ref evidence is wrong, the live trial would still use its old approval procedure. See `evidence/main-setup-trial.txt`.

## DECIDE-3: Implement launch preflight target selection

The question is which copy of the target repository config to read when the person launches from a selected ref or reuses an implementation branch. The spec requires the target repository's `.archon/config.yaml` to supply bindings Archon's alias listing does not see. Use the config that reaches the run worktree, applying the launch skill's existing rules for pack settings. Reading only the caller's current checkout could accept a role the run cannot resolve or reject one it can. See `evidence/launch-config-source.txt` for how the launch already selects project configuration.

## DECIDE-4: Audit: launch preflight config source (replaces "Implement launch preflight target selection")

- **Step:** implementation audit.
- **Question:** which copy of the target's `.archon/config.yaml` should preflight step 8 read?
- **Requirement:** `specs/change-launch/spec.md`, "Unbound roles stop the launch": a role resolves through the alias listing or the target repository's `.archon/config.yaml`.
- **Decision:** read the copy Archon reads for the run, which is not the run worktree's. For a `--workflow-source` launch it is `<main>/.archon/config.yaml` as on disk. For an installed pack it is the base branch's file with `<main>`'s uncommitted edits laid over it. Never the implementation branch head or the `--from` branch.
- **Alternatives:** keep the implementor's rule (branch head or start ref, plus `copyFiles`); always read `<main>`'s file on disk, which is simpler but differs for an installed pack when `<main>` is behind or off the base branch.
- **Rationale:** Archon source at 0.18.0-codagent.1: `packages/cli/src/commands/workflow-run-launch.ts` says repo config comes from where the operator launched, even when `--branch` reuses a worktree, and `runDefinitionsPlan` / `preparedSourceConfigRoot` substitute base plus local edits for a run with base definitions. The docs on `main` said the same about `--cwd`.
- **What breaks if wrong:** preflight passes a role the run cannot resolve, which then silently uses a tier default, or stops a launch whose roles are bound.

Settled in review round 1

## DECIDE-5: Audit fixes for setup configuration handoffs

The question is which approval to request when the role section contains only manual bind commands. The setup spec requires the handoff in part 2 during planning and one approval when only one part has changes. Show the handoff in Configuration without an approval of its own, after part 1 approval if an installation plan is present and before any changes or the report. If Configuration has approved writes, apply the usual approval gate. The alternatives were to drop the notices until the report or ask the user to approve a part that performs no work. Either would miss one of the combined requirements. If the distinction is applied incorrectly, setup could omit applicable commands or add a redundant approval. See `evidence/audit-check-3.txt` and `evidence/audit-check-10.txt`.

## DECIDE-6: Audit fixes for alias stderr cleanup

The question is how the cleanup test can observe the file on macOS. Use an explicit mktemp template under TMPDIR so production cleanup and the test observe the same location. A harness-only mock of mktemp would leave the platform-specific default unchecked. If the template is wrong, alias detection could stop before the probe or leave a file outside the test directory. The test observes the file during the stubbed probe and checks removal after each failure. See `evidence/audit-check-13.txt`.

## DECIDE-7: Audit verification of the launch config source

I verified the config selection against the installed pack's resolved base and uncommitted checkout layer, and against the launch checkout for an explicit workflow source. This supersedes the implementation-branch selection. The pinned Archon source is saved in `evidence/audit-launch-config-source.txt`, with the two preflight traces in `evidence/audit-check-24.txt` and `evidence/audit-check-25.txt`.

Settled in review round 1

## DECIDE-8: Before-PR review fixes for inventory diagnostics

The roles-only recheck needed a way to expose the failed inventory while keeping its approved stdout schema. I retained the full check's diagnostic on stdout and used stderr for the same diagnostic in roles-only mode. Release provider availability stays unknown until inventory can be read. The pre-write guard defers writes for the three maintained providers on a release when inventory is unavailable. Source builds supply these providers, and custom providers retain their existing handling. The alternatives were to extend roles-only stdout or risk using a failed inventory as evidence of absence. If the guard ignored stderr, setup could reinstall an existing provider or try an unchecked binding. See `evidence/review-fix-check-17.txt` and `evidence/review-fix-check-18.txt`.

## DECIDE-9: Before-PR review fixes for alias failure detail

I kept the first Archon alias-list error summary on nonzero exit and stripped control characters so the diagnostic stays one TSV record. Unrecognized stderr falls back to the command name. Forwarding all stderr could expose unrelated output or split records. If future Archon releases change the diagnostic prefix, setup will still block writes and report the failed alias command, with less detail. See `evidence/review-fix-check-13.txt`.

## DECIDE-10: PR review of installed-pack config conflict detection

During PR review the question was what counts as a conflict in launch preflight. The approved launch check must use the project config Archon will use. Keep the audited config sources and clarify the installed-pack gate to match Archon v0.18.0+codagent.1. The launch file must be uncommitted relative to its HEAD, the base must differ from the merge base, and the launch and base versions must differ. The alternative was to check whether individual edits overlap. That would let preflight pass a config with edits on different lines that Archon then refuses. Identical versions can proceed. See `evidence/fix-pr-archon-conflict-source.txt` and `evidence/fix-pr-check-24.txt`.

Settled in review round 1

## DECIDE-11: PR review of the explanation for binding roles

During PR review the question was how to explain role bindings in the setup plan. Retain the approved fallback rationale and distinguish the entry points. The skill checks that all four roles resolve before launching, while a direct Archon launch can use the pack's fallback. Removing one explanation would obscure either the launch check or the rationale in the approved plan copy. See `evidence/fix-pr-check-6.txt`.

Settled in review round 1

## DECIDE-12: Read the launch checkout for both pack sources

Settled in review round 1

The reviewer chose the launch checkout's on-disk `.archon/config.yaml`, passed with `--cwd`, for both an installed pack and a workflow source. This fits the approved check against the target repository. For an installed pack, Archon's admission may still use the base branch file with local changes overlaid. The reviewer accepted that the preflight check can disagree with that result. The same checkout file decides the exception when the alias listing fails. See `evidence/round-2-launch-preflight.txt`.

## DECIDE-13: Restore the approved plan wording

Settled in review round 1

The reviewer chose the approved design's role-binding rationale without the added sentence about launch preflight, and restored the original opening guidance from main. The existing approval behavior uses the approved two-part wording when both parts propose changes and a standalone question when a single part has changes. Manual binding notices remain informational.

## DECIDE-14: Restore the other-CLI explanation for acpx

Settled in review round 2

The reviewer chose to retain the existing spec requirement and add the other-CLI point to the acpx installation row. The approved sentence about the read-only review and the user's login stays in place. This supersedes the earlier copy choice for that point only. See `evidence/round-3-check-4.txt`.
