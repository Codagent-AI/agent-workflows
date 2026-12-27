# Proposal

This change is for the Archon pack in `factory-workflows/archon/`.

## Why

A run should finish its work without stopping over a CI result it cannot have yet, and it should act on every finding a reviewer leaves on the pull request. Today it fails at both, for one reason in each case: a step has the wrong picture of what the pull request can tell it.

**A finished run can fail before its pull request opens (#154).** CI starts when the pull request opens, which is after the completion loop. The checklist rules let a row be left to CI as `not verified`, but nothing tells the planner not to ask for a CI result, and nothing tells the completion judge that CI comes later. In run `bbab23f8`, the test plan said the existing tests must pass "locally and in CI". The planned row asked for both. All 114 tests passed locally. The judge then named the CI result as remaining work, the implementor could not supply it, and the run failed with all its work done.

**Findings in the body of a review are never read (#147).** The CI wait already fetches every review, but it keeps only reviews that request changes. A review submitted as a comment, with its findings in the body, is dropped. It does not change the status, and the report does not mention it. Finalize passes with no fix. The findings reach the person only if the ranker happens to look at the pull request itself.

This is common, although the issue was filed once. Of this repository's last seven merged pull requests with a bot review (#125, #133, #134, #138, #145, #151, #155), five have at least one finding that is only in a review body. Two of those, #145 and #151, have no review thread at all.

Earlier changes made threads, requested-changes reviews and conversation comments each count or not count on purpose. None of them decided what a comment review's body means, so the gap was left by accident.

## What Changes

- A planned checklist row names the test or command itself and never asks for a result from the pull request's CI. When the check runs locally, the local result is the row's evidence.
- The completion judge never counts a CI result as remaining work. It accepts a `not verified` row that names its CI coverage when the row's local checks passed, or when its test cannot run within the local limits or is a live test the plan leaves to CI.
- The rule that lets a test be left to CI says when it applies, as the spec already does: when the test does not fit the local limits, or in a step after implementation.
- The CI report lists the body of each comment review that has not been handled yet, with the review's id, next to the threads. The body of an approving review is listed as informational.
- In finalize, a comment review with text in its body counts as feedback until it is handled. The fixer reads it with the threads, fixes or declines each finding, and records one decision for the review. After the push, a script saves the review as handled.
- In acceptance rounds and review retests, bodies not handled yet are listed for the tester to judge and do not change the CI status.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-implementation`: what a planned row may ask for, and what the completion judge counts as remaining work.
- `draft-pull-request`: what the CI report lists, and which reviews count as feedback.
- `pull-request-finalization`: how a review body starts a fix cycle, and when it stops counting.

## High-Level Approach

**CI results before the pull request.** Short prompt edits. The first removes the cause: the checklist rules say not to plan a check on the pull request's CI result. Nothing is lost, because finalize already fails unless every CI check on the final head passes. The second is the safety net, for a row that is left to CI under the existing rule: the judge's prompt says CI starts after this step. The completion script stays as it is. It already accepts `complete` for a row that is `not verified` with a reason.

**Review bodies.** The forge read that the wait already makes returns each review's id, state and body, so no new forge operation is needed.

```
wait for CI ──> comment review not handled yet? ──> status "comments" ──> fixer ──> push ──> save as handled
                          │ no
                          └──> status as today
```

Key decisions:

- **The fixer judges the body, not a script.** Telling findings from a summary would mean parsing each bot's layout. The cost of a review that asks for nothing is one fixer turn and one more CI wait, out of the three cycles.
- **A record is needed because a review cannot be resolved.** A thread stops counting when it is resolved or answered. A review has no such state, so without a record it would start a fix in every cycle and then fail finalize. The record is a small file in the run's artifacts folder that lasts through feedback rounds.
- **The fixer says which reviews it handled.** It uses the decision list it already returns for threads. A review it leaves out counts again in the next cycle, as a thread does. It gives one decision for a whole review, not one for each finding. A finding it declines goes in the dispute log, as declined comments do now, and reaches the review page from there.
- **The record covers the text that was read.** A reviewer can edit a submitted review. An edited body counts again.
- **Saving a review as handled makes the last CI report out of date.** Otherwise finalize would reuse that report, still marked as having feedback, and fail when the third cycle handled a review without a commit.
- **Acceptance rounds only list the bodies.** No step in an acceptance round can mark a review as handled, so counting them there would keep the round from ever passing.

## Out of Scope

- Conversation comments stay informational. That was decided on purpose, and a review summary posted as a conversation comment is still not feedback.
- Reviews that request changes keep blocking as they do now.
- Replying on the pull request to findings in a review body.
- Which rows count as verified by CI on the review page.
- The other open issues about acceptance testing, such as #157 and #112.

## Impact

- Prompts: `.shared/verify-behavior.md`, `implementation/commands/judge-completion.md`, `finalize/commands/fix-pr.md`, `.shared/commands/acceptance-handoff.md`.
- Code: a new `.shared/lib/ci-reviews.ts`, and `ci.ts`, `ci-report.ts`, `finalize.ts` and `.shared/scripts/wait-ci.ts`, with tests in the existing bun suite.
- Documents that say what counts as feedback: `factory-workflows/archon/AGENTS.md` and the pages under `docs/`.
- No new workflow node, setting, role or forge operation.
- A run whose pull request gets a comment review with text will use at least one fix cycle where it may have used none before.
