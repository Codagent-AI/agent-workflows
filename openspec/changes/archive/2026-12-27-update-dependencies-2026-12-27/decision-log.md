## DECIDE-1: Dependency resolution and release-age review

- Step: implementation, CHECK-1 and CHECK-2.
- Question: Do the refreshed trees satisfy the approved age, version, script, and permission constraints?
- Requirement: Use exact direct pins, refresh indirect packages within range, resolve indirect Hono to 4.13.27, and introduce no major bump, direct dependency, script, or permission.
- Decision: Keep the package-manager-generated lockfiles. The registry dates put all newly locked versions at least seven days old. Bun consolidated undici-types to 8.9.0, already present in the original tree and within both parents' ranges. Hono resolved to 4.13.27 with the standard seven-day cutoff.
- Alternatives: Regenerate the locks or manually force individual resolutions. The approved refresh commands produced eligible resolutions without either intervention.
- Rationale: The manifest and lockfile comparison, publication dates, npm script metadata, and Bun untrusted-script output support these trees. See `lock-inspection.log`, `npm-update.log`, and `bun-update.log`.
- What breaks if wrong: An unapproved version or install-time permission could ship, or the advisory could remain in the tool server lockfile.

## DECIDE-2: Real CLI fixture starts with tracked OpenSpec configuration

- Step: implementation verification, CHECK-8 and CHECK-9.
- Question: How should the scripted check account for OpenSpec creating its default configuration in an empty fixture?
- Requirement: Complete a quick define in a temporary OpenSpec repository and verify its local commit.
- Decision: Seed and commit the standard spec-driven configuration before starting the define. Keep the assertions for a clean worktree and a single subsequent define commit.
- Alternatives: Remove the clean-worktree assertion or allow an untracked config file. Those options give weaker evidence of the local commit's boundaries.
- Rationale: The first attempts validated and committed the define but found the CLI-created config untracked. See `real-openspec-2.4.1-initial.log` and `real-openspec-1.17.0-initial.log`. Seeding configuration models an existing OpenSpec repository.
- What breaks if wrong: The fixture could mask an unexpected worktree edit or fail on setup unrelated to the define.

## DECIDE-3: Audit: undici-types downgrade in the Archon lockfile

- Step: implementation audit, CHECK-1.
- Question: Does resolving bun-types' `undici-types` to 8.9.0 (from 8.12.4 on origin/main) count as refreshing indirect packages within their declared ranges?
- Requirement: proposal.md "What changes" and design.md section 2, step 2: refresh indirect packages within range; "If indirect packages stay stale, regenerate `bun.lock` with the same flag."
- Decision: No. bun-types 1.5.0 declares `undici-types: "*"`, and 8.14.1 (published 2026-12-04) is old enough, so 8.9.0 is stale for it. Report it as a finding: the implementor should regenerate `bun.lock` with `--minimum-release-age=604800` and recheck. If bun still dedupes to 8.9.0 after regeneration, accept that result and record it. This supersedes the implementation entry "Dependency resolution and release-age review" on this point.
- Alternatives: Accept 8.9.0 because it is old enough and satisfies both ranges. Force 8.14.1 with an override or a new direct dependency, which the definition does not allow.
- Rationale: The design names regeneration as the remedy for stale indirect packages, and it was not tried. A move to an older version is not a refresh. A read-only registry comparison found the other indirect packages in both lockfiles at the newest eligible version.
- What breaks if wrong: An unnecessary lockfile regeneration and rerun of the Archon checks. The package is type declarations only, so runtime behavior is unaffected.

## DECIDE-4: Audit resolution: clean Bun resolution of undici-types

- Step: audit remediation, CHECK-1 and CHECK-2.
- Question: Does a clean lockfile regeneration refresh the wildcard dependency on undici-types beyond 8.9.0?
- Requirement: Refresh indirect packages within their declared ranges and regenerate the lockfile with the seven-day release-age gate when dependencies stay stale.
- Decision: Keep the regenerated dependency resolution in the existing lockfile format. Bun 1.4.5 picked undici-types 8.9.0 in both clean installations, including the run without the manifest cache. The second result matched the committed lockfile except for its format marker.
- Alternatives: Keep the generated format version 2, which would only migrate the lockfile format, or force a split resolution by adding an override or direct dependency, which the approved design does not call for.
- Rationale: The older copy satisfies Bun's wildcard and the Node types' narrower range. The resolver repeated this choice even though 8.14.1 was published more than seven days ago. The frozen install accepted the existing format and resolution. See `audit-bun-regeneration.log`, `audit-bun-fresh-resolution.log`, `audit-undici-comparison.log`, and `audit-bun-frozen.log`.
- What breaks if wrong: The Bun type declarations could use stale or incompatible undici types, or the result could be unreproducible from the approved manifest. Keeping the old format avoids a format-only compatibility change.

## DECIDE-5: Acceptance round 1 — real CLI fixture boundaries

- Step and round: OUT-2 and minimum-version compatibility, round 1.
- Question: Does the minimum-version check call for the globally installed command or an isolated install? Does the temporary feature-branch check include a repository without OpenSpec configuration?
- Requirement: Complete the same local define on 1.17.0 and 2.4.1. The test-plan envelope places the global OpenSpec installation off limits and permits temporary installs.
- Reading tested: An existing OpenSpec project with tracked configuration, with the exact CLI pinned in its own temporary prefix for each version.
- Alternatives: Interpret “installed” as the global CLI or test first-use config creation in a repository without a tracked config.
- Rationale: An isolated installed 1.17.0 verifies the version without using the global install. Both CLI paths completed with tracked configuration. The initial implementation logs show “?? openspec/config.yaml” after the steps using `check-real-openspec.mjs 2.4.1` with the temporary executable and `check-real-openspec.mjs 1.17.0 /opt/homebrew/bin/openspec`. See `evidence/real-openspec-2.4.1-initial.log`, `evidence/real-openspec-1.17.0-initial.log`, and `acceptance-commands/round-1/define-2.4.1-retry.txt` and `define-1.17.0-retry.txt`.
- What breaks if wrong: These runs do not establish the state of a pre-existing global install or whether the initial config belongs in a first-use define commit.
