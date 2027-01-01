## DECIDE-1: Implement | Claude Code Action revision

The approved design requires a commit-pinned Anthropic action and leaves the revision open. I pinned the commit resolved by Anthropic's official v1 tag, `bbf0250c9672175517039bce8e01e0ec1dfc7b23`. I inspected the inputs and outputs and the mode, permission, and argument handling. Alternatives were selecting an older release or tracking the moving tag. The selected revision exposes the required OAuth, read-only GitHub token, conclusion, and structured output wiring. An incompatible revision could block triage or change its tool configuration. Evidence is in `action-pin.txt`, `action-interface.yml`, `action-wiring.txt`, and `action-mcp.txt`.

## DECIDE-2: Implement | Handling a missing Claude result

The design requires decide to fail and apply to be skipped if Claude refuses or provides no answer. I added a decide step that checks the pinned action's conclusion and requires a nonempty structured output before apply can run. Relying only on the composite action's exit status or deferring the check to apply would leave a chance for a skipped or empty result to look successful or reach the write job. The pinned action's early returns and declared outputs are recorded in `action-wiring.txt` and `action-interface.yml`.

## DECIDE-3: Implement | Linking issue numbers in the run summary

The spec requires linked issues in the summary. I use explicit links there so the job summary can open the linked issues directly, while the issue comment uses GitHub's issue-number references. The alternative was reusing the comment's shorthand in the summary and relying on automatic linking there. A wrong repository or server URL would send the maintainer to the wrong issue. The summary link destination is asserted in the INTEG-3 case recorded in `archon-tests.log`.

## DECIDE-4: Implement | Dry-run preview for an unchanged comment

The design says dry-run prints what apply would write. The first preview described an update whenever a matching comment existed, although apply already skipped unchanged comment bodies. I made both paths use the same comment plan and report no action when the existing body is identical. Keeping separate logic would let the preview overstate writes. The result is recorded by the dry-run case in `triage-integ-5.log`.

## DECIDE-5: Implement | Phase at the launch boundary

The spec assigns planning up to launch to define and assigns the factory's own work to build. The prompt counts the launch itself as define and work performed by the running factory as build. Assigning the launch itself to build would move launch problems across the planning boundary. If this reading is wrong, reports specifically about launching a run could get the wrong phase. The prompt inspection is recorded in `check-08.txt`.

## DECIDE-6: Implementor audit | Zero or negative issue numbers in Claude's answer

- Step: audit of the implementor's checklist (CHECK-16).
- Question: Is an answer with `duplicate_of: 0`, a negative number, or such a value in `related` an invalid answer that fails the run, or a link to an issue Claude was not given that is left out?
- Requirement: spec "Issue text cannot widen what triage does", scenario "Linked issue does not exist": a number not among the issues given is left out and the rest of the result is applied. The design's "a value outside the lists" fails the run; test plan INTEG-4 leaves unknown numbers out.
- Decision: Any integer that is not an eligible candidate, including 0 and negatives, is left out and the rest is applied. Non-integers and wrong types still fail the run. The current code fails the run, so this is reported as a finding.
- Alternatives: Treat non-positive numbers as a malformed answer and fail before writes (current code).
- Rationale: The workflow's JSON schema accepts any integer, and no issue numbered 0 or below can be among those given, so the scenario covers it. The design's lists are the label values and candidate numbers are filtered, not rejected.
- What breaks if wrong: An answer that should have failed visibly would apply its labels and remaining links.

## DECIDE-7: Before-PR review | Literal HTML comment markers

REVIEW-1 asks how to distinguish hidden HTML comments from visible examples. The approved design strips HTML comments from issue bodies. I preserve fenced examples and inline unterminated openers and strip closed comments and unterminated block comments outside fences. Applying the line-start rule inside a fence would still hide a reproduction containing a literal opener on its own line. If the distinction is wrong, the prompt can omit visible reproduction text or retain content GitHub hides. The regression evidence is in `review-fix-integ-2.log`.

## DECIDE-8: Before-PR review | GitHub API diagnostic output

REVIEW-2 asks how to surface the cause of a failed GitHub call. The definition calls for visible failures. I include bounded, single-line stderr and structured validation details and render API errors as literal text in the run summary. Keeping just the numeric status hid permissions, connectivity, and validation causes. Dumping the complete remote output could crowd the summary or render remote text as Markdown. The length limit could omit a cause reported late in an unusually long diagnostic. The regression evidence is in `review-fix-integ-1.log` and `review-fix-integ-4.log`.

## DECIDE-9: Acceptance round 1 | Phase of a factory defect first exposed by feedback

- Question: Which phase should issue #188 receive when the factory writes a placeholder and a later feedback round adds entries without clearing it?
- Requirement: The issue phase reflects the part of the workflow it concerns. The spec assigns autonomous factory work to build and the person's later work to review. The prompt explicitly includes feedback rounds under review.
- Readings tested: Predicted build from ownership of the factory-generated log. Claude returned review based on when the later feedback round made the placeholder stale. Both agreed on bug and low.
- Alternatives: Assign phase by the component owning the faulty record, or by the workflow stage that exposes the wrong state.
- Rationale: The report spans both stages and the approved rules do not set a tie-breaker. Evidence: `acceptance-commands/round-1/claude-188.txt`.
- What breaks if wrong: Issues about automated work during feedback could be grouped into a different queue than the maintainer expects.

## DECIDE-10: Acceptance round 1 | Case of an existing label name

- Question: Does an already-applied label with different capitalization occupy one of triage's named groups?
- Requirement: Keep every existing label and fill only groups that have none. The specification lists canonical label names.
- Readings tested: Exact spelling versus GitHub's label identity. Both `labels/BUG` and `labels/bug` resolved to the same existing label ID on the real repository. The script compares returned names literally at `scripts/triage-issue.mjs:237`.
- Alternatives: Treat a case-only display change as retaining group identity, or require the approved spelling and treat other spellings as custom labels.
- Rationale: The real read establishes API identity and the spec leaves noncanonical display capitalization implicit. No label was renamed. Evidence: `acceptance-commands/round-1/label-identity.txt`.
- What breaks if wrong: A case-only rename could let triage add a second label from a group, or an intentionally custom name could prevent triage from filling it.

## DECIDE-11: Acceptance round 1 | Duplicate disappears between stages

- Question: Should apply continue if an older candidate was accessible when prepared and returns 404 when checked again for duplication?
- Requirement: Re-read an older open duplicate before applying. Closed candidates can become related. Filter numbers outside the candidate list.
- Readings tested: Code reading shows apply fails before mutation because `readIssue` throws at `scripts/triage-issue.mjs:101` and `selectLinks` propagates it at line 225. The approved closed-candidate case returned a valid closed issue in the local run.
- Alternatives: Fail and allow a retry, or omit an unavailable candidate and apply the surviving result.
- Rationale: A disappeared candidate belongs to the prepared list and the approved artifacts describe closure directly. The implementation session report raised the same gap. Evidence: `acceptance-commands/round-1/local-apply.txt`, closed-candidate case.
- What breaks if wrong: Apply may unnecessarily block a valid current decision, or may silently apply a partial decision after losing access to relevant information.

## DECIDE-12: Acceptance round 1 | Quoted fenced HTML examples

ACCEPT-1 reproduced a visible HTML example disappearing before classification. The approved design strips actual HTML comments. It does not specify Markdown container handling. I made fence recognition follow the blockquote depth and resume comment handling when that quote ends. This covers the reported case, including an unclosed quoted fence followed by a hidden template comment outside the quote, while keeping the approved dependency-free script. Treating every quoted line as literal would preserve real hidden comments. Adding a Markdown parser would change the approved dependency scope. Markdown containers outside this fix may still warrant review if a future report reproduces content loss.

The sanitizer has unit regressions for simple and nested quotes, spacing and line-ending variants, and an unclosed quoted fence. I also added a subprocess INTEG-2 regression because it verifies that both the target and candidate bodies reach the actual prepared JSON intact. A live end-to-end regression would add model and GitHub dependencies without strengthening the check at the point where the text was lost. All 48 targeted cases passed in `acceptance-1-triage.log`. The retest note names only the affected preparation behavior. The ledger showed 10 of the 20 approved Claude calls used when it was written.

## DECIDE-13: Acceptance round 2 | Tab-indented quoted fences

ACCEPT-2 reproduced loss of literal HTML when a quoted fence started after a space and tab. The design requires stripping actual HTML comments and leaves Markdown indentation rules implicit. I count tabs by their four-column stops on opening and closing fences, preserving the existing three-column limit. An unrestricted whitespace match could treat indented prose as a fence and retain hidden comments. Miscounting a tab can still remove an example or skip comment stripping after a closer. The original ACCEPT-1 reproduction was confirmed fixed in the round report.

The unit cases cover tabbed opening and closing fences. The INTEG-2 regression checks the prepared target and candidate JSON for both the space-only control and the supplied space-plus-tab form. This subprocess coverage exercises the point of data loss without a hosted end-to-end test or Claude call. All 16 targeted cases passed in `acceptance-2-triage.log`. The ledger still showed 10 of 20 calls used across both rounds when the scoped retest note was written.
