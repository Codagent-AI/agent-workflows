## DECIDE-1: D-01 Quick finish always commits locally

- Step: Implement.
- Question: What should the tool do if a quick define finishes with publishing enabled or omitted?
- Requirement: Quick mode commits the definition locally and hands publishing to Archon. An unavailable launch must leave a local commit without a push or pull request.
- Decision: Keep the approved instruction to pass `publish: false` and also enforce local-only finish in the server for a saved quick define. Interactive finish keeps its existing publish behavior.
- Alternatives: Rely on the workflow prompt alone to pass `publish: false`.
- Rationale: The normal quick call already requests a local commit. Enforcing it in the tool prevents an omitted or conflicting argument from accidentally opening a second, documents-only pull request. See `evidence/server-check.log`, “quick finish keeps the commit local even when publish is requested”.
- What breaks if wrong: A direct caller would be unable to publish from the quick finish tool itself. The approved quick workflow gives that responsibility to Archon.

## DECIDE-2: D-02 No alternative target during quick launch

- Step: Implement.
- Question: How should quick finish handle an unavailable remote ref lookup or another launch preflight issue that would normally need a different branch or target?
- Requirement: Commit the documents and restore the checkout. Use the default branch as the pull request target and report why an unavailable launch could not start without asking for an alternative.
- Decision: If the origin lookup cannot be used, use local refs to choose the local holding branch and finish locally. If preflight cannot proceed with the supplied branch and target, report the unavailability and leave the commit locally.
- Alternatives: Pause to choose a different remote target or branch, or skip committing until the remote can be checked.
- Rationale: The documents can be safely preserved without a remote, and a different target would change the approved finish. See `evidence/check-24-inspection.md` for the traced preflight and recovery paths.
- What breaks if wrong: A transient remote error may postpone a launch that would succeed later. The local commit remains available for that later launch.

## DECIDE-3: D-03 The quick proposal step states the no-specs rule once

- Step: Check implementor work.
- Question: The quick proposal step tells the agent to set `skip_specs: true` in both `steps/proposal.md` and `every_step`. The design asks the proposal step to cover a change with no behavior to specify. Is the repeat compliant?
- Requirement: `define-step-sequencing`, “Every step states the fixed rules”: a returned step holds those rules once. CHECK-11 claims a single occurrence of each rule in each mode.
- Decision: No. Report it. The shared rule states the marker once. The quick proposal text can keep its other no-specs guidance and point to that rule, as the proposal prompt already does. The interactive repeat predates this change and stays, because interactive wording must not change.
- Alternatives: Treat the step file's sentence as process guidance rather than a second statement of the rule.
- Rationale: The requirement says “once”, and pointing to the shared rule satisfies the design too.
- What breaks if wrong: One sentence of shipped instruction text changes without need.

### Resolution

The quick proposal step file now describes what to write and which reviews follow when the change has no behavior to specify. The proposal prompt still points to the shared rule, which is the only place that instructs setting the declaration. The interactive proposal body was preserved. See `evidence/check-11-audit-inspection.md`.

## DECIDE-4: D-04 Restore coverage for refusal recovery commands

- Step: Resolve findings.
- Question: How can the existing setup-hint coverage be restored within the test file limit?
- Requirement: A refusal caused by crosscheck configuration or acpx names Codagent's setup skill and gives the installation command.
- Decision: Restore the command and skill assertions at both entry points. Put the shared assertion helper in the existing test helpers file and keep the assertions focused on the CLI recovery targets.
- Alternatives: Retain only the cause assertions or split the entire preflight suite into a new file.
- Rationale: A correct failure reason does not establish that the user gets the required recovery commands. The helper keeps the existing cases intact without expanding the test-file limit. Both cases passed in `evidence/resolve-findings-targeted.log`.
- What breaks if wrong: An untested recovery message could omit either CLI's usable installation or setup command while still reporting the correct cause.

## DECIDE-5: D-05 Honor a quick no-specs declaration at the specs step

- Step: Before-PR review, REVIEW-1.
- Question: What should happen when a quick define discovers there is no behavior to specify only after entering the specs step?
- Requirement: A quick define without behavior to specify produces no spec and still writes the remaining documents. The approved proposal skip and final strict validation must remain in place.
- Decision: Re-read the declaration when completing specs. Quick mode can advance directly to design on a true declaration or report malformed YAML without advancing. Interactive mode continues through the existing artifact and strict checks.
- Alternatives: Force the agent to edit the progress file or invent a spec, or add a workflow restart operation.
- Rationale: The shared quick instructions already permit declaring no specs. Honoring the declaration at the first place it can unblock the workflow avoids a restart and leaves the finish validation as the commit gate. See `evidence/review-1-late-declaration.log` and `evidence/review-1-check-07.log`.
- What breaks if wrong: A quick caller could defer spec-stage validation by setting the declaration. If the final artifacts do not satisfy strict validation, finish must still refuse the commit.

## DECIDE-6: D-06 Diagnose malformed quick proposal metadata before asking OpenSpec for status

- Step: Acceptance round 1 follow-up, ACCEPT-1.
- Question: Which error should be returned when both the plugin's metadata reader and OpenSpec status could reject a quick proposal?
- Requirement: An invalid quick declaration refuses completion and identifies the file. A readable declaration still leaves proposal artifact checks and final strict validation in place.
- Decision: Read the quick declaration before invoking OpenSpec status. When metadata is malformed, report its path before any other proposal artifact errors. Keep the same mode-aware reader at proposal and specs.
- Alternatives: Detect one specific OpenSpec error string and append a path, or retain the prior check order.
- Rationale: The real OpenSpec 1.17 status error lacks the filename and prevented the plugin's path-aware refusal from running. The ordering fix does not depend on OpenSpec's wording. The before and after outputs are in `evidence/accept-1-real-openspec-before.log` and `evidence/accept-1-real-openspec-after.log`. The server-level regression simulates the status error and checks that it is never reached (`evidence/accept-1-check-08.log`). The existing stdio end-to-end flow now checks that the rebuilt server returns the declaration path and leaves proposal state unchanged (`evidence/accept-1-check-04.log`).
- What breaks if wrong: When the proposal and declaration are both invalid, an agent sees the YAML refusal first and must repair the declaration before learning what the proposal still lacks. The artifact and commit gates remain in force.

## DECIDE-7: Publish the late no-specs declaration

- Step: Review round 2.
- Question: Should the published sequencing requirements describe the late declaration accepted by the tool?
- Decision: Applied the reviewer's work choice by updating the current spec. A quick define can declare no specs at proposal or specs, malformed YAML refuses either transition, and strict validation still runs at finish. The archived definition stays as the record of the original change.
- Rationale: The requirements now preserve the existing recovery path for a quick define that discovers during specs that there is no behavior to specify. Interactive mode still requires a spec.
- Evidence: `evidence/feedback-round-2-published-spec.log`, `evidence/feedback-round-2-check-07.log`, `evidence/feedback-round-2-check-08.log`, `evidence/feedback-round-2-check-09.log` and `evidence/feedback-round-2-check-10.log`.

## DECIDE-8: Use the bundled skill for needed quick proposal questions

- Step: PR comment fix.
- Question: Which questioning method should the quick proposal step use if the intended outcome remains unclear after research?
- Decision: Name `define-openspec-change:ask-questions` in the existing quick proposal clarification branch. Keep the context check first and proceed without questions when the outcome is clear.
- Rationale: This reuses the bundled questioning procedure without changing when quick mode contacts the person or which questions it needs to ask. See `evidence/fix-pr-ask-questions-inspection.md` and `evidence/fix-pr-ask-questions-check-04.log`.
- What breaks if wrong: If the proposal directs the skill to run before the context check, a clear request could trigger unnecessary questions. The reference is conditional on unresolved outcome details.

## DECIDE-9: Keep only cross-step rules in the shared quick prompt

- Step: PR comment fix.
- Question: Which quick instructions must be visible at every step after shortening the shared prompt?
- Decision: Keep the stop rules, architecture definition and exceptions, routine decision guidance, and fixed artifact rules shared. Keep clarification and doubts about the change's value in the proposal guidance and final summary. Put polling, retries, and finding handling at each crosscheck.
- Rationale: This reduces repeated context while retaining the information needed at each step. It also leaves interactive wording and approved behavior intact.
- Risk: Keeping the review procedure at two call sites means a future change to retry or failure handling must stay consistent across both. The two paths were inspected together in `evidence/fix-pr-shared-prompt-inspection.md`.

## DECIDE-10: Cut the shared quick prompt to about 65 words

- Step: Follow-up to review round 2, made outside the run at the person's request.
- Question: What must every step of a quick define carry?
- Decision: Keep the five stop cases and the rule to decide everything else in `every_step`. The definition of a material architecture change moves to the design step. The no-specs instruction moves to the proposal and specs steps. This replaces the placement in DECIDE-9 and drops its extra wording about embedded frameworks and tools.
- Risk: An agent that meets a material architecture change before the design step has only the name of the stop case, not its definition.
- Trigger checks: The five checks recorded for CHECK-13 gave the tested agents hints and no editing tools, so they do not show that an agent starts `quick-define` unprompted. Four new checks used the plain request, the usual tools and no added instructions, one run each. On Claude, a small change started `quick-define`, a request to edit directly was edited directly, and a request to spec out a setting started `define`. On Codex, with the skills copied into the project instead of installed as a plugin, the small change started `quick-define`. Asking when the choice is unclear was not tested.
