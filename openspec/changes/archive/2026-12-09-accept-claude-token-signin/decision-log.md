## DECIDE-1: Implement and verify the detector's failure paths

- Question. How should the implementation verify failure branches without introducing a detector test suite or duplicating independent acceptance?
- Requirement. The implementation step requires automated failure-path checks. The approved design and plan rule out a new detector suite and leave the full-mode stubbed pass to independent acceptance. Repository rules prohibit testing the text of setup instructions.
- Decision. Keep targeted component tests in the run evidence only. Exercise the detector's real function bodies and existing GitHub and push branches with controlled dependency responses. Inspect the prompt-only decisions in the skill and use E2E-1 for the named live Claude report outcomes.
- Alternatives. Commit a new test suite, repeat the full-mode acceptance pass, or add live Codex and no-Claude-reviewer journeys.
- Rationale. Targeted component checks meet the executable branch coverage need while keeping the approved test surfaces and the independent acceptance pass intact. CHECK-2, CHECK-3, CHECK-4, CHECK-7 through CHECK-13 record the component outputs in their respective logs. CHECK-6 and CHECK-14 record the prompt-only inspections in evidence/CHECK-6.log and evidence/CHECK-14.log.
- What breaks if wrong. A prompt-only Codex or reviewer-list issue may survive inspection. Acceptance retains its separate opportunity to exercise the setup handoffs.

## DECIDE-2: Verify the live crosscheck result

- Question. What observation should the scripted trial use to decide that the crosscheck's Claude reviewer signed in?
- Requirement. E2E-1 requires a successful Claude reviewer in a crosscheck started by the real Claude session and distinguishes a folder-trust refusal from reviewer sign-in failure.
- Decision. Capture structured tool results from Claude's stream and require a Claude reviewer with status succeeded. Include the tool error code and reviewer status in the trial log. Run the trial with the existing command on the implementation branch to preserve its fresh-container setup.
- Alternatives. Match the assistant's final prose or run the crosscheck server outside the Claude session.
- Rationale. The tool result is the authoritative observation of the reviewer process, while running outside the session would bypass the environment handoff under test. See evidence/CHECK-17.log for the verifier inspection.
- What breaks if wrong. A change in Claude's stream envelope could fail the trial even when the reviewer works. The captured structured output can identify that failure.

## DECIDE-3: Recover the settings-only case after the tier-2 fixture failure

- Question. How should the trial find the Node that setup installed, and which test should be rerun after that fix?
- Requirement. The Claude trial must use Node to merge the existing settings and the broad test run may be run only once.
- Decision. Use the interactive login environment already used by the trial's Claude sessions for the Node fixture steps and the doctor invocation. Rerun only E2E-1's settings-only case using the same fresh container at the point where the broad run stopped and the saved idempotent reply.
- Alternatives. Hard-code the Node download path, rerun all trial cases from a fresh container, or treat the initial fixture failure as a product failure.
- Rationale. evidence/tier-2.log ends after the signed-out assertions. evidence/tier-2-diagnosis.log shows that the settings file parses and the token is present, but setup's user-installed Node is available only in the interactive login environment. The container is still at the beginning of the affected case, so the targeted run uses the same preconditions.
- What breaks if wrong. Losing the trial's original state or the login-shell PATH would invalidate the targeted run or fail its fixture steps before product checks start.

## DECIDE-4: Preserve the trusted folder path through login-shell output

- Question. How should the trial carry the new trusted folder's path from the container into the Docker exec working-directory argument?
- Requirement. E2E-1 must run the crosscheck from a trusted folder outside any repository.
- Decision. Extract only the generated absolute trial-folder line from the login shell's output. Ignore its startup banner. Also silence stdout from the token merge, which has no result to return.
- Alternatives. Parse the entire captured output as a path or suppress the shell initialization.
- Rationale. evidence/token-case.log shows a login banner before the crosscheck invocation, followed by Docker exit 128. Setup needs the initialized PATH, so preserve initialization and isolate the generated path.
- What breaks if wrong. Docker cannot enter the designated working directory and the crosscheck never consumes the settings-file token.

## DECIDE-5: Retry the installed Define MCP server after Node becomes available

- Question. How should E2E-1 avoid a Claude MCP connection failure cached by the initial setup sessions, which ran before Node was installed?
- Requirement. Verify the real installed Define MCP server and its Claude reviewer from the settings-only Claude session.
- Decision. In the fresh trial container, clear only the Define plugin's entry in Claude's MCP retry cache as part of preparing the trusted folder. Keep the installed registration and execution path intact. Decode just JSON messages from the captured stream because the login shell may prepend a banner.
- Alternatives. Wait for the 15-minute cache expiry, register a second MCP server, or ask Claude to reproduce the tool's work without calling it.
- Rationale. evidence/crosscheck-diagnosis.log records the failed registration and the explicit cached-failure diagnosis. The server's installed definition works after Node is on PATH. The targeted retry keeps the test on the original server and E2E path.
- What breaks if wrong. A changed cache schema can leave the trial with a stale startup failure, or a changed stream envelope can prevent the verifier from reading the reviewer result. Both are visible in trial evidence.

Settled in review round 1. Follow-up issue: https://github.com/Codagent-AI/agent-workflows/issues/107

## DECIDE-6: Match the Claude plugin's actual crosscheck tool name

- Question. Which tool events should count when decoding the final reviewer status?
- Requirement. E2E-1 must use the real Define crosscheck, distinguish trust and authentication errors, and verify the Claude reviewer result.
- Decision. Match tool event IDs for the Define plugin's crosscheck and poll names as emitted by Claude Code. Accept a succeeded Claude reviewer only from their correlated tool result.
- Alternatives. Match any review-shaped JSON in the stream or use the assistant's summary.
- Rationale. evidence/crosscheck-retry/token-crosscheck.jsonl contains a successful reviewer under the installed plugin's full tool name. evidence/CHECK-17-decoder.log confirms the parser keeps trust refusal and reviewer authentication failure distinct and ignores an unrelated success. evidence/CHECK-17-E2E-1.log confirms the final live assertion.
- What breaks if wrong. A future plugin tool-name change would require updating the verifier. With a broader parser the trial could mistake unrelated output for a successful review.

## DECIDE-7: Resolve the audit's handoff and crosscheck assertions

- Step. Resolve findings for CHECK-5, CHECK-10 and CHECK-13.
- Question. Where should the token instructions appear in a table-based plan, and what distinguishes a pending crosscheck from a signed-out Claude handoff in the live test?
- Requirement. The plan and report must give the complete token procedure and explain exported-token limitations. A missing opt-in must appear as a pending Claude reviewer sign-in with its settings fix.
- Decision. Put the sign-in procedure in a named section immediately after the plan table, referenced from its sign-in row. Direct the skill to show each instruction explicitly and to repeat the exported-token explanation for an export-only fix. Give a pending reviewer sign-in its own heading and require the settings path and opt-in within its section. Use the signed-out live reply as a negative control.
- Alternatives. Keep all of the directions in the table cell or match the reviewer name and variable anywhere in the reply.
- Rationale. The plan table lost required details in evidence/claude-trial/approve-1.txt. The signed-out report in evidence/token-case-v2/idem-1.txt contains the same unrelated keywords cited by the previous assertion. Keeping a standalone section preserves the existing plan approval flow and tests the runtime-selected handoff.
- What breaks if wrong. A plan can still omit security steps or identify the wrong sign-in as pending. The targeted replay checks both generated signed-out replies and accepts the pending assertion only on the token-only reply.

## DECIDE-8: Distinguish gateway sign-in from a setup-token sign-in

- Step. Resolve before-pr REVIEW-1.
- Question. How should setup disambiguate an OAuth status when the session also exports ANTHROPIC_AUTH_TOKEN?
- Requirement. Keep existing sign-in behavior for credentials outside the Claude setup-token flow, preserve settings-backed and exported setup-token handling, and avoid reading credential values.
- Decision. Reprobe with only the gateway variable removed to classify the credential. If the OAuth result remains and a Claude Code token is exported, remove both variables for the placement probe.
- Alternatives. Skip token checks whenever the gateway variable is present, or clear both on the first reprobe.
- Rationale. Skipping would hide a settings-file token that still needs the opt-in. Clearing both early can hide an exported-only Claude Code token. The affected unit checks in evidence/before-pr-review-1/REVIEW-1.log cover gateway-only, ordinary-login fallback, settings-backed, and overlapping exports.
- What breaks if wrong. A gateway-only user can be sent to the setup-token configuration, or a Codex user with an exported-only Claude token and a gateway can be told that the reviewer needs no fix.

Settled in review round 1. Follow-up issue: https://github.com/Codagent-AI/agent-workflows/issues/106

## DECIDE-9: Acceptance round 1 coverage needs a decision

- Step and round. Acceptance fix, round 1, revision `1c36e26`.
- Question. How should independent acceptance cover the rendered setup plan and report and the live settings-file authentication journey?
- Requirement. The approved specification defines what the plan and report must show and how settings-backed Claude sign-in affects crosscheck readiness. The test plan permits independent acceptance to run the detector with stubs in a throwaway home and explicitly excludes Docker and the live setup trial. It assigns E2E-1 to the defining session. Independent acceptance requires observing the user-visible coverage floor.
- Finding. `acceptance-findings.md` reports no clear product defect in the permitted detector runs. `acceptance-round-status.txt` is `NOT_READY` because plan and report generation and the live consumer journey were outside the exercised surface. The round supplied no CI failure or base merge conflict.
- Decision needed. The change owner should decide whether to authorize an isolated live acceptance run covering both handoffs and the consumer journey, or explicitly allow acceptance to use fresh defining-session E2E-1 evidence on the final revision for those observations. If independent acceptance still requires the plan and report variants that E2E-1 leaves out, the owner must authorize an isolated way for the tester to observe them or explicitly approve that coverage exception.
- Alternatives. Repeat the detector under the current envelope, or edit the approved envelope to allow live testing. Repeating the detector cannot exercise a generated handoff or a real consumer sign-in. Expanding the envelope changes an approved requirement.
- Rationale. E2E-1 is the existing practical regression for the live Claude flow. There is no reproduced implementation defect for this round and no reason to change the product or add a test suite. Prior live trial output in `evidence/audit-fixes/targeted.log` predates the gateway fix. The latest gateway change has unit evidence in `evidence/before-pr-review-1/REVIEW-1.log`. Neither supplies fresh live coverage for the tested revision. No additional tests or reproductions were run in this fix step.
- What breaks if wrong. Repeating the same permitted detector pass leaves the acceptance gap open. Treating historical output as fresh end-to-end evidence can miss a regression in the plan, report, readiness transition, Archon authentication, or real Claude reviewer after the gateway credential change.

## DECIDE-10: Resolve round 2 acceptance coverage gap

- Step and round. Acceptance retest, round 2, revision `1c36e261a623f1f5c2ec90e82060c4b04ae79852`.
- Question. Should independent acceptance be authorized to run the isolated live journey, or may it rely on fresh defining-session E2E-1 evidence for the setup handoffs and settings-file consumer path?
- Requirement. The approved spec and test plan call for visible setup handoffs and the settings-backed Claude path through setup, Archon doctor, and the real crosscheck reviewer. The acceptance envelope still excludes Docker and the live setup trial. The retest reason says repeating detector journeys cannot close the gap and explicitly requires a coverage decision.
- Reading tested. No change-owner decision authorizing the live run or accepting implementation-session evidence was present in the supplied round inputs. The unchanged revision makes repeating the detector zero-value for this retest.
- Alternatives. Authorize an isolated acceptance environment for the live journey; explicitly accept fresh defining-session E2E-1 evidence for the named behaviors; or, if generated plan/report variants remain independently required, authorize an isolated way to observe them or explicitly approve that coverage exception.
- Rationale. The acceptance tester cannot silently enlarge the approved envelope or treat historical implementation evidence as fresh independent evidence. The gap remains an acceptance impediment until the owner selects an allowed evidence path.
- What breaks if wrong. Proceeding without a decision leaves promised user-visible behavior unobserved; silently expanding scope would exceed the approved test plan.
- Evidence. `exploration-log.md` (round 2) and `acceptance-retest-reason.txt`.

## DECIDE-11: Acceptance round 2 implementor triage

- Step and round. Acceptance fix, round 2, revision `1c36e261a623f1f5c2ec90e82060c4b04ae79852`.
- Question. Is there a product, CI, merge, or environment fix that can close the remaining acceptance gap under the current authorization?
- Requirement. Preserve the approved test envelope and obtain acceptable evidence for the generated setup plan and report and the settings-file token journey through setup, Archon, and the real Claude crosscheck reviewer.
- Finding. Round 2 remained `NOT_READY` on the same revision and did not rerun product behavior. The findings report identifies a coverage impediment and no new product defect. No CI failure or base merge conflict was supplied.
- Decision needed from the change owner. Authorize an isolated live acceptance run or explicitly allow fresh defining-session E2E-1 results on this revision to satisfy the overlapping acceptance observations. For any plan or report variants still outside that evidence, authorize a way to observe them or approve the coverage exception.
- Rationale. This is an authorization gap. A product patch or a repeat of the stubbed detector pass would leave the live coverage gap unchanged. No tracked files changed, and this step ran no tests or reproductions.
- What breaks if wrong. Another round with the same authorization cannot observe the missing behaviors. Accepting old implementation evidence as fresh would obscure changes made since the live trial.
- References. `acceptance-findings.md` (round 2), `acceptance-round-status.txt`, and the preceding round 2 acceptance decision.

## DECIDE-12: Resolve round 3 acceptance retest scope

- Step and round. Acceptance retest, round 3, revision `1c36e261a623f1f5c2ec90e82060c4b04ae79852`.
- Question. Can the round-2 retest reason's selected setup handoff and live settings-token journeys be freshly observed under the current approved test envelope?
- Requirement. Retest those named journeys against the current revision while honoring the test plan's prohibition on Docker and the live setup trial.
- Reading tested. The revision and PR head are unchanged from round 2. No round-3 journey manifest or later owner decision authorizing the live paths is present. Stubbed detector runs do not produce generated setup conversations or exercise real Archon and Claude reviewer consumers.
- Decision. Treat the selected journeys as unexercisable under the current envelope; do not silently widen authorization. Record the remaining acceptance impediment and return not ready.
- Alternatives. Repeat unchanged detector journeys or run the excluded live flow. The former cannot close the requested gap; the latter exceeds the approved envelope.
- Rationale. The coverage gap identified in round 2 remains, and the final allowed round cannot turn absent authorization into evidence. See `exploration-plan.md`, `exploration-log.md`, `acceptance-retest-reason.txt`, and the approved `test-plan.md`.
- What breaks if wrong. Treating component evidence or historical implementation output as fresh selected-journey evidence can miss regressions in rendered handoffs, readiness, Archon authentication, reviewer authentication, or settings preservation.

## DECIDE-13: Preserve nested sections in the pending-handoff assertion

- Step. Fix PR thread `PRRT_kwDOVpnmKM7CH9x_`.
- Question. What ends the pending crosscheck handoff when the generated response mixes Markdown headings and bold lead-ins?
- Requirement. E2E-1 must find the pending Claude crosscheck sign-in and the opt-in fix in its handoff. The settings path and opt-in from an unrelated section must not count.
- Decision. Use the pending heading's Markdown level to stop at a peer or higher heading. Treat standalone bold text as a lead-in. When the pending title has no heading level, use the next Markdown heading as its boundary.
- Rationale. The previous boundary exited at any heading or standalone bold text, which can precede the actual settings inside a valid handoff. The level comparison still isolates the handoff from surrounding Markdown sections.
- What breaks if wrong. The trial can reject a valid nested handoff or count settings from an unrelated section.
- Evidence. `evidence/fix-pr-pending-heading.log` covers nested and bold formatting, peer and higher boundaries, a wrong opt-in value, and replay of the prior token-only and signed-out live responses.

## DECIDE-14: Keep pending-handoff boundaries outside code fences

- Step. Resolve finalize findings REVIEW-2 and REVIEW-3.
- Question. Which response lines establish a section boundary when the pending handoff uses bold formatting or includes fenced examples?
- Requirement. The E2E-1 assertion must find the settings fix within the pending crosscheck handoff, including valid nested formatting.
- Decision. For a bold or plain pending title, treat the next standalone bold title as a sibling. Under a Markdown heading, retain bold lead-ins and nested headings. Track backtick and tilde fences so content inside them can supply settings but cannot open or end a handoff.
- Rationale. Bold titles have no heading level. Treating the next standalone bold title as a boundary prevents a separate sign-in handoff from supplying missing evidence. Fence examples can contain shell comments or headings that are data.
- What breaks if wrong. The assertion can pass a report with a missing crosscheck fix or reject a valid report with an example.
- Evidence. `evidence/finalize-pending-section-unit.log` covers both reported failures, nested sections, real boundaries after fences, and replay of the saved token-only and signed-out replies. The live E2E case was outside the unit-only review round.

## DECIDE-15: Separate setup trial facts from wording review

- Step. Address the acceptance feedback selected in review round 1.
- Question. How should E2E-1 report valid setup replies whose presentation differs from the trial's expected headings?
- Requirement. Preserve the handoff content and consumer outcomes in the approved change. The reviewer asked the trial to use pass/fail for status and other factual outcomes and report wording as counts.
- Decision. Report counts for the signed-out handoffs and pending fix, and retain the full replies for review. Remove Markdown heading parsing. Keep setup readiness, Archon login, reviewer result, settings mode and preserved keys as the automated outcomes.
- Alternatives. Keep adjusting the heading parser, or stop collecting wording evidence. The first ties correctness to presentation. The second makes missing guidance harder to spot.
- Rationale. The reviewer reported working setup behavior and a trial failure on a heading with an explanatory suffix. The saved replies let the reviewer judge the required content directly.
- What breaks if wrong. A missing handoff detail can pass the automated facts, so the reviewer must still inspect the saved replies.
- Evidence. `evidence/review-round-2-token-trial-unit.log` exercises the case with stubbed commands and saved replies. The reviewer reserved the live trial for the next head.

Settled in review round 1.
