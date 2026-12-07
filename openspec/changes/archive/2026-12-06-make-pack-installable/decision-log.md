## DECIDE-1: Verification of the launch skill and installed runtime
- Step: Implementation verification.
- Question: How should the skill's failure modes and the installer-owned scenarios be recorded when the test instructions call for automated failure coverage?
- Requirement: The approved test plan makes skill selection and reporting prose and reserves real GitHub installation for independent acceptance. The repository forbids tests of static instructions. The implementation step cannot run acceptance tests.
- Decision: Use the checklist's planned inspections for skill rules and shipped configuration. Record the real tag install, pin/update behavior and lowercase installed settings warning as not verified. Use the timed fixture runner for the approved packaged validation and legacy settings warning.
- Alternatives: Add executable pack-selection logic just to test it, assert against the skill's static text, or run the GitHub installation scenarios now.
- Rationale: Each alternative would change the approved approach, breach the static-content rule or consume independent acceptance scenarios. The inspections and their limits are recorded in `evidence/check-launch-skill.txt` and `evidence/check-install-contract.txt`.
- What breaks if wrong: Runtime skill behavior or Archon's installed plugin behavior could still differ from the documented contract and must be checked in acceptance.

## DECIDE-2: Analyze-run instructions and affected documentation
- Step: Documentation migration.
- Question: What updates apply to the analyze-run skill and public docs in this checkout?
- Requirement: Follow the path and naming changes wherever they make existing instructions wrong. Keep the checkout-based installation and development workflow.
- Decision: Update the tracked docs and review filter where they referred to the old layout, names or required clone. Leave the analyze-run path alone because the worktree and index contain no such skill.
- Alternatives: Introduce a new analyze-run skill at the proposed path, or rewrite the setup and quickstart around an installed pack.
- Rationale: The absent, globally ignored analyze-run path has no tracked content to migrate. The existing public clone instructions still work. The documentation diff and lookup are saved in `evidence/check-24-documentation.txt`.
- What breaks if wrong: A separately maintained analyze-run skill with a literal old path may still need a migration in its own source checkout.

## DECIDE-3: Preserve the YAML type for an acceptance-rounds override
- Step: INTEG-2 recovery after the tier 2 run.
- Question: Should the example's five-round override be supplied as a YAML number or as the existing pack input type?
- Requirement: Accept an owner-qualified setting for five rounds and preserve the entry workflows' input rules. INTEG-2 calls for a valid settings map.
- Decision: Use the quoted YAML value `"5"` in the fixture and documentation. Add a fixture-runner selection flag to rerun only packaged-source validation.
- Alternatives: Change the pack setting schema to accept numbers, or rerun all dry-run fixtures to repeat the settings check.
- Rationale: Archon loads the owner-qualified file and rejects the number because the existing setting is a string. That failure is saved in `evidence/pack-fixtures.txt`. The isolated rerun preserves the pack schema and tier 2 limit.
- What breaks if wrong: An unquoted number makes a project's settings fail validation. Changing the setting type could break compatible existing overrides and bindings.

## DECIDE-4: The local analyze-run skill exists outside the change's branch
- Step: Implementation audit.
- Question: The proposal and design list `.claude/skills/analyze-run/` for the move. It is absent from this worktree, but it exists as an untracked, globally ignored folder in the main checkout, `~/codagent/agent-workflows/.claude/skills/analyze-run/`, and `SKILL.md:8` there still names `factory-workflows/archon/.archon/workflows/codagent/`. Who updates it?
- Requirement: proposal.md "Impact" and design.md "Docs and other files": these files follow the move and the new names where they are now wrong.
- Decision: This run does not edit or commit it. It stays an open follow-up for the user, to do when the change merges, and CHECK-24 must not claim it is done. This replaces the earlier entry's statement that no such skill exists.
- Alternatives: Edit the file in the main checkout from this run, or force-add it to the branch.
- Rationale: The file is not part of the repository, so the branch cannot deliver it. Editing it writes outside the worktree with no history to restore from, and would describe the new layout before the merge. Force-adding it would publish a private local skill in a public repository.
- What breaks if wrong: After the merge, analyze-run points at a folder that no longer exists until someone updates it. Lines 22 and 38, which name the pack's layout in a run's captured source, need checking at the same time.

## DECIDE-5: Verify startup refusals at the workflow boundary
- Step: Audit fixes for CHECK-19 and CHECK-20.
- Question: How can the audit prove the enum refusals and the maintenance validation failure at the right stage?
- Requirement: Invalid enums must stop before any node, and an invalid maintenance target and another bad input must be reported together with no downstream work. The independent acceptance pass owns real tagged launches.
- Decision: Extend the existing fixture runner with Archon dry-run checks at the invocation and executable workflow boundaries. Use the staged pack's entry names and isolated home, and verify that downstream forge calls are stubbed if the validation regresses.
- Alternatives: Rely on the earlier unit tests, or start a real installed workflow.
- Rationale: The unit tests could pass even if Archon admitted invalid inputs or ran a later node. The targeted dry run in `evidence/audit-entry-inputs.txt` observes Archon's pre-trace refusal and the real script's failure trace without running the independent acceptance scenarios.
- What breaks if wrong: The tests could miss a late or absent validation gate, allowing an invalid target to reach forge intake. Installed dispatch remains a distinct acceptance check.

## DECIDE-6: Acceptance round 1 — missing files versus a broken install-list entry

- **Step and round:** Launch-source selection, round 1.
- **Question:** Should an install whose files are missing count as broken when `archon plugin list` still prints a normal canonical workflow-pack row?
- **Requirement:** The change-launch requirement says to stop and report when the list marks the canonical install unavailable or unreadable. The test plan also calls for exercising a broken canonical install with a valid sibling checkout.
- **Reading tested:** In an isolated home, I renamed the installed pack's commit directory. Archon 0.18.0 still listed the canonical row as healthy-looking. With a valid sibling pack present, launching the installed workflow failed on `ENOENT` for `archon-plugin.json`. Reproduction evidence: `acceptance-commands/round-1/broken-install-list.txt`, `acceptance-commands/round-1/broken-installed-run.txt`, and `acceptance-commands/round-1/broken-install-setup.txt`.
- **Alternatives:** Treat the plugin list as authoritative and stop only when it explicitly marks the entry unavailable/unreadable; or have the launch skill verify the installed pack can load before selecting it.
- **Rationale:** The implementation follows the first reading. The literal guard was not triggered because the CLI did not label the missing files.
- **What breaks if wrong:** A user with a damaged install can receive a raw missing-manifest launch error instead of the skill's recovery guidance, and a usable sibling pack is ignored.

## DECIDE-7: Recognize a broken install when its receipt is still listed
- Step: Acceptance round 1, ACCEPT-1.
- Question: How should the skill detect and report an installed pack whose receipt looks valid but whose files Archon cannot read?
- Requirement: The approved source order stops on a broken canonical install and reports its repair guidance. The design uses Archon's public CLI for install discovery. The tester observed a normal receipt row followed by ENOENT at launch.
- Decision: Keep plugin list as the install identity check and require a read-only, exact-name workflow lookup before starting that installed entrypoint. If lookup fails, stop at the installed-pack rule and report Archon's diagnostic. For missing or unreadable files, relay Archon's repair guidance or explain how to remove and reinstall the same tagged release. Explain the default-branch behavior for an untagged reinstall. The skill gives the commands without executing them.
- Alternatives: Rely on plugin list alone, attempt a launch to expose the error, read Archon's private plugin files directly, or use the sibling checkout after lookup fails.
- Rationale: Discovery reads the installed manifest while plugin list uses the receipt. An exact-name lookup preserves the selected owner and detects missing files before launch. A same-commit update can return early, so it is unsuitable as the fallback repair for missing files. The scoped fix preserves source precedence and the launch command.
- What breaks if wrong: The CLI might fail to return the installed entrypoint for a healthy installation and unnecessarily stop launches, or lose the relevant discovery error and leave stale-receipt users without repair guidance.
- Verification: CLI source and skill instructions inspected in `evidence/acceptance-fix-1-inspection.txt`. OpenSpec validation passed in `evidence/acceptance-fix-1-openspec.txt`. The change is to prose, so no affected executable unit tests apply. No CI failure or merge conflict was reported.
- Regression coverage: The existing acceptance case is the practical end-to-end check. Repeat it in the isolated Archon home with the canonical receipt present, installed files missing, and an eligible sibling. Verify the skill names the install, gives repair guidance, and starts neither source. Pair it with a healthy installed lookup to catch unintended refusal. A static-text test would not exercise this flow, and a repository CI test would need the real tagged install that the approved plan reserves for acceptance.

## DECIDE-8: Merge the conflicted base after acceptance round 2
- Step: Acceptance round 2, CI and PR-state triage.
- Question: How should the branch proceed when the tester resolved ACCEPT-1, but the round status stayed NOT_READY and the CI report showed no checks?
- Requirement: Address PR-state and base conflicts without changing the approved pack behavior or pushing from this step.
- Decision: The tester's round-two retest resolves ACCEPT-1 at a3e07ee and opens no new product finding. Merge the fetched main at f4bf43c to resolve PR #80's conflicting state. Preserve the base CI and release workflow definitions and the branch's packaged layout and skill descriptions. Adapt the incoming CI report test imports to the relocated libraries and reconcile the developer docs with the actual CI job versions.
- Alternatives: Wait for checks on the conflicting head, change the CI workflow, or drop the incoming CI-report changes.
- Rationale: GitHub reported CONFLICTING and an empty check rollup for the tested head. The merge preview identified four conflicts. The CodeRabbit note reports its normal draft review behavior and no actionable review finding. The fetched base brings skipped-check reporting and shared release versioning that the branch needs to retain.
- What breaks if wrong: A stale import would fail CI before the pack tests ran, a stale plugin version would fail version sync, or an unresolved conflict would leave GitHub unable to test the merged result. GitHub checks still need to register after the workflow pushes the merge.
- Verification: PR state is saved in `evidence/acceptance-round-2-pr-state.json`, conflicts and incoming files in `evidence/acceptance-round-2-merge-preview.txt` and `evidence/acceptance-round-2-base-paths.txt`, and the merge resolution in `evidence/acceptance-round-2-merge-resolution.txt`. The two affected CI unit test files passed all 53 tests in `evidence/acceptance-round-2-ci-unit.txt`. The version check passed in `evidence/acceptance-round-2-version-check.txt`.
- Regression coverage: The merged CI-report tests cover skipped checks and retained CI verdicts. The next GitHub check run on the merged PR head is the practical regression check for the conflict and workflow registration. No new standalone integration suite is needed for the import reconciliation.

## DECIDE-9: Publish the first tag that contains the installable pack
- Step: Acceptance round 2, release compatibility after merging main.
- Question: Which version should the branch use now that the base aligns both plugin manifests with VERSION and the existing v0.0.1 tag predates the pack manifest?
- Requirement: Keep plugin versions synchronized with VERSION. The launch skill's missing-pack command uses its own version, and the approved change reserves release creation for the separate release process.
- Decision: Keep VERSION and both plugin manifests at the base's 0.0.1 for this branch. The first distribution of the new skill and installable pack needs a release from a commit containing the manifest. The release owner decides when to cut that release through the separate release PR.
- Alternatives: Bump VERSION here, repoint the existing tag, or hardcode an unreleased tag in the skill.
- Rationale: The base reserves version bumps for the release PR. The existing v0.0.1 tag points at an older tree, and the version check confirms every tracked version field agrees with VERSION.
- What breaks if wrong: Distributing the new skill from the branch under version 0.0.1 would make its missing-pack guidance target v0.0.1, where Archon cannot load the pack manifest.
- Evidence: `evidence/acceptance-round-2-release-tag.txt` records the published tag and the absent manifest, and `evidence/acceptance-round-2-version-check.txt` records the version sync result.

- Reviewer answer: Kept the release separate and chose to cut it promptly after merge.

Settled in review round 1
