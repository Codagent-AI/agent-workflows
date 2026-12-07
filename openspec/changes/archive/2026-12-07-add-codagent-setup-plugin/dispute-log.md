## DISPUTE-1: PR comment: Add curl to the automatic setup inventory

- Thread `PRRT_kwDOVpnmKM7AfVqC`, `human-workflows/codagent/plugin/skills/setup/check.sh:155`, coderabbitai.
- The comment asks setup to detect and install curl as a system tool.
- The approved proposal names the tools setup installs, and the package-manager requirement does not include curl. Adding it to the approval plan and automatic installs expands that contract. Clarified the existing review page prerequisite in Setup and made serve tell users to install curl directly when it is missing.

Settled in review round 1

The reviewer chose to report a missing curl and give a manual installation command. Setup stays incomplete until curl is on PATH. The automatic installation list and archived requirements remain unchanged.

## DISPUTE-2: PR comment: Fall back to gh for default branch discovery

- Thread `PRRT_kwDOVpnmKM7AfVqZ`, `human-workflows/openspec/plugin/server.mjs:46576`, coderabbitai.
- The comment asks to use `gh repo view` after `git ls-remote` fails so define can still push when the fetch URL does not work.
- The approved define-finish requirement explicitly calls for Git instead of gh for remote discovery and forbids pushing with an unknown default branch. Restoring gh discovery could turn that deliberate no-push path into publication. Leave that behavior unchanged.

## DISPUTE-3: PR comment: Add an exception to the resumed-watch requirement

- Thread `PRRT_kwDOVpnmKM7AfVqm`, `openspec/specs/review-response/spec.md:493`, coderabbitai.
- The comment asks to edit the requirement so a resumed answered watch can proceed after a serve failure.
- There was no targeted spec edit selected. The code already attempts serve before watching, reports the failure, and continues watching under the approved continuation behavior. Editing the archived requirement to add an exception would change approved text without user authorization.
