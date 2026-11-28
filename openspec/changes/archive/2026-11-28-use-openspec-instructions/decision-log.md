## DECIDE-1: Inline directory symlinks at workflow startup

Step: Implement the workflow loader and verify CHECK-14.

Question: Does a symlink for an entire steps or reviews directory make an external file part of that directory?

Requirement: The startup check refuses inline files outside their plugin directory. The shipped plugin must be self-contained.

Decision: Resolve the plugin root and each named file, and require the file's resolved parent to be the expected steps or reviews directory under that root. The plugin root itself can be reached through a symlink.

Alternatives: Resolve each inline directory independently and accept a symlink that redirects an entire directory outside the plugin.

Rationale: The plugin's named folders establish the boundary. Resolving the directory before using it as that boundary would let a symlink move the boundary outside the installed plugin. CHECK-14 includes the targeted loader results in `check-14.log`.

What breaks if this is wrong: A custom installation that symlinks a whole inline directory away from its plugin root will refuse at startup. The plugin as shipped uses ordinary directories.

## DECIDE-2: Output from an unusable OpenSpec version probe

Step: Implement version refusals and verify CHECK-8 and CHECK-9.

Question: What output should a version refusal include when the process exits successfully with no usable version and writes a diagnostic to stderr?

Requirement: Report the command's output when it is available, and retain acpx's existing behavior apart from the added requirement text on a failed probe.

Decision: Parse the version from stdout. On a successful but unusable OpenSpec probe, report available stderr along with the version diagnostic. Keep the acpx branch's existing stdout-only diagnostic for code zero.

Alternatives: Discard stderr for code zero for both tools, or show it for both tools.

Rationale: OpenSpec's refusal can explain a failed version check even when the CLI only writes to stderr. The acpx probe keeps its existing output contract. See `check-08.log` and `check-09.log`.

What breaks if this is wrong: An OpenSpec refusal may show an extra diagnostic when both streams contain output. Version parsing, exit handling, and the success cache stay the same.

## DECIDE-3: Refusal hints in the version and setup tests

Step: Audit of CHECK-8 and CHECK-9.

Question: May tests drop their assertions that a refusal names the setup skill, and leave the OpenSpec upgrade command unasserted, under the root `AGENTS.md` rule against testing static content?

Requirement: The test plan's INTEG-3 says the existing acpx version test passes unchanged. The main `crosscheck-review` spec requires config and acpx refusals to name the `setup` skill. The `define-step-sequencing` delta requires an old-version refusal to say how to upgrade. The root rule bars wording tests but requires testing the text that code selects by branch or builds from data.

Decision: No. Which hint a refusal carries is chosen by code (the refusal branch, and now the per-tool `hint` field in `version.ts`), so a test may and should match the shortest identifying text: `define-openspec-change:setup` for config and acpx refusals, and `npm install -g @fission-ai/openspec@latest` for OpenSpec refusals. "Unchanged" allows the import and function-name edits that the module refactor forces, but not weaker behavior assertions. Reported as audit findings.

Alternatives: Treat both hints as instructions inside a message, which the static-content rule excludes, and accept inspection only.

Rationale: The refactor moved both hints into configuration data, so swapping or dropping one would now pass every test. No test in the suite asserts the setup-skill requirement any more.

What breaks if this is wrong: The suite gains a few text matches that the repository rule would count as static-content assertions. Product behavior does not change.

## DECIDE-4: Round 0 acceptance status without a finding

Step: Triage independent acceptance round 0.

Question: How should the workflow proceed when the round is marked `NOT_READY` and the report identifies no defect or impediment?

Requirement: Resolve every actionable finding and preserve approved behavior. Record a reason for retesting when the round needs to run again without a tracked change.

Decision: Preserve the tested revision and the recorded round status. Request another independent acceptance result through `acceptance-retest-reason.txt`.

Alternatives: Treat the report as an acceptance verdict, or change the implementation without a reproduced problem.

Rationale: `acceptance-findings.md` says “No clear defects or product impediments found.” `acceptance-round-status.txt` says `NOT_READY`. The two files provide no basis for a product fix or an acceptance override.

What breaks if this is wrong: If round 0 was ready and the status was recorded incorrectly, another round may repeat work. Treating it as accepted would bypass the recorded readiness decision.

## DECIDE-5: ACCEPT-1 merge conflict against main

Step: Resolve the round 1 CI handoff impediment.

Question: Which base should be merged and how should the overlapping setup and define documentation be reconciled?

Requirement: Integrate current main while preserving the approved version floor, inlined step files, agent invocation, and the published PR head’s history.

Decision: Merge the current main branch tip `6d6eb5f` in commit `dcd3104`. Retain upstream’s Git prerequisite and explanation of OpenSpec’s separately installed skills, with this change’s OpenSpec 1.17-or-later requirement and inlined step behavior. The local merge also resolves the conflict in `docs/defining-a-change.md`.

Alternatives: Rebase and rewrite the published head, or accept an entire side of each conflict and lose documentation from the other side.

Rationale: Both the Git ref and the GitHub API identified `6d6eb5f` as the then-current tip of main. A merge preserves the published revision while incorporating both sets of requirements. The approved artifacts and OpenSpec plugin tree are identical to the tested revision, so the documentation conflict resolution affects no unit test. See `accept-1-pr-before.json`, `accept-1-remote-refs.log`, `accept-1-merge-tree-before.log`, and `accept-1-resolved.log` in `evidence/`.

What breaks if this is wrong: Dropping upstream’s prerequisite would omit Git from the setup guide. Dropping the approved wording would advertise an upper version restriction or obsolete standalone define steps. If main advances again before the workflow pushes, the remote mergeability check will need to evaluate the new base.
