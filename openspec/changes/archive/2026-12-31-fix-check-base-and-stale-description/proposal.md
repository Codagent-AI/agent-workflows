# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/`, with one line in the `codagent-archon` plugin's launch skill in `human-workflows/archon/`.

A person who reviews a run's pull request should find only the change's own work in it, a description that is still true, and a review page with the page reviewer's corrections applied. Recent runs broke each of these once or twice:

- **A check compared against the wrong branch** ([#182](https://github.com/Codagent-AI/agent-workflows/issues/182)). A run's pull request targeted a branch other than `main`. The checklist step copied a version check from the repository's general instructions, which assume `main`. The check failed only because `main` had moved on. The audit asked for the branch to be brought up to date with `main`, and the implementor merged `main` in. Two of the four code review findings and all three review bot comments were then about files the merge brought in. The cause is that no prompt before the pull request opens tells an agent which branch the work targets. Archon knows it from the start of the run, and the pack uses it only when it opens the pull request.
- **A description that acceptance made outdated** ([#184](https://github.com/Codagent-AI/agent-workflows/issues/184)). The description is written before acceptance. One run's description listed a trial under "Before merging" that acceptance then made and passed. Another gave a size of about 290 KB that was about 334 KB in the end. The prompt already leaves out test results because later steps change the code. It does not mention checks the run has yet to make, or measured figures.
- **A correction to a "Not tried live" line that was dropped** ([#119](https://github.com/Codagent-AI/agent-workflows/issues/119)). An earlier fix made a `replace` edit keep the field it leaves empty. The page reviewer can also change a line with a `live` edit, and there an empty field still makes the script skip the whole edit. The page then shows the wrong line.

## What Changes

- **The steps before the pull request know the target branch.** Triage and the steps that plan, run, judge or audit checks, or write the description, are told the run's base branch, which is the one the pull request opens against. A check that compares the work with a branch, such as a version or changelog check, compares with that branch, even when the repository's general instructions or the planned row name another. The exception is a check the approved definition makes about another branch on purpose.
- **A row planned with the wrong branch does not stop the run.** The implementor runs the check against the target branch, uses that result as the row's evidence and says so there. The completion judge and the audit accept it, and the audit reports a row that was verified against the wrong branch. The planned row itself stays as written.
- **No other branch is merged to make a check pass.** The implementor does not merge a branch other than the target to make a check pass, and the audit does not ask for it.
- **A run that reuses a branch with an open pull request gets that pull request's base.** The launch skill now passes it to Archon. Today it passes none, so Archon reports the repository's default branch even when the pull request targets another.
- **The description leaves out what the run will settle later.** It does not list checks that a later step of the run makes, such as a trial the test plan gives to acceptance. It does not give measured figures, such as a size or a time, unless the approved definition sets them as targets or the person asks for them. It may still list what a person has to do before merging that no step of the run does. The same rule holds when a feedback round updates the description.
- **An edit that names a "Not tried live" line keeps the field it leaves empty.** This holds for a `live` edit as it does for a `replace` edit. An edit that adds a line still needs both fields.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-implementation`: checks that compare the work with a branch use the branch the pull request targets, and no other branch is merged to make a check pass.
- `maintenance-triage`: a check in the test plan that compares the work with a branch uses the run's base branch.
- `change-launch`: a run that reuses a branch with an open pull request is launched with that pull request's base.
- `draft-pull-request`: the change summary leaves out checks a later step makes and measured figures, beside test results.
- `review-handoff`: any edit that names a "Not tried live" line keeps the part it does not give.

## High-Level Approach

- **Target branch: use the value Archon already has.** Archon puts the run's base branch into a prompt through its `$BASE_BRANCH` variable. Each prompt that needs the branch before the pull request exists names it. Once it exists, the base in `pull-request.json` counts. The rule about comparing and merging goes once in `.shared/verify-behavior.md`, which every step that writes or reruns a check already reads. Triage, the judge and the audit do not read that document, so their prompts carry a short form. No script, input or run file is added.
- **Wrong planned branch: verify against the right one.** The completion check runs before the audit, and it does not let a run past a failed row or a changed planned cell. Waiting for the audit to correct the row could use up the implementation passes. Verifying the row against the target branch needs no change to the completion check, and one sentence for the judge.
- **Launch: pass the base the skill already reads.** The skill looks up the open pull request and its base today, then leaves the base out. It will pass it with `--base`, as it does for a branch with no pull request. The pull request keeps its base either way.
- **Description: extend the existing rule.** One sentence in `open-draft-pr.md`, and the matching words in `address-feedback.md`. Required checks that acceptance could not make already reach the person as an item on the review page, so nothing new is needed there.
- **Line edit: one fallback for both actions.** `liveReplacement` in `.shared/lib/page-edit-actions.ts` falls back to the line's current text whichever action names the line. One existing test expects the skip and changes with it. A `replace` that sets a field to empty text on purpose is still skipped.

Alternatives considered:

- **Pass the branch from the setup block as an input.** This would keep a run going when Archon could not work out a base branch. It adds an output, inputs through two workflows and several blocks, and fixture changes, for a case that a normal launch does not reach.
- **Rewrite the description after acceptance.** This adds an agent step and a second chance to be wrong. The review page already reports what acceptance found.
- **Let later fix steps update the description.** The acceptance and CI fix steps could correct it when a fix changes what the change does. No run has shown that problem, and leaving out what will change removes the two that were seen.
- **Have a script reject a merge of another branch.** A person may ask for one in feedback, and the merge was a result of the wrong check, not a habit.

**How we will know.** The line edit has a test. The rest is instructions, which the repository does not test, so read the next runs. In a run whose base branch is not the default, each check that compares with a branch names the base branch, and the pull request has no merge of another branch. If a planned row named another branch, the run still finished, and the row's evidence shows the comparison with the base branch. For the description, read runs whose test plan gives acceptance a check or whose change has a figure to measure, until three have. Other runs prove nothing about it. Until a run has a base other than the default, the branch rules are unproven. A live trial with such a base could prove them sooner, if the person allows one.

## Out of Scope

- [#183](https://github.com/Codagent-AI/agent-workflows/issues/183), a single allowed live run that is used up before the audit's fixes. It was seen once, the run reported it honestly, and a plan can allow two runs.
- [#172](https://github.com/Codagent-AI/agent-workflows/issues/172) and [#174](https://github.com/Codagent-AI/agent-workflows/issues/174), about what the acceptance tester reads and predicts first. The tester's prompt changed on 2026-12-30, and the next runs should show how it does first.
- The define plugin's test plan. A define does not know which branch a later run will target.
- When the workflow itself merges the base branch, which stays as it is.
- Text a person adds to the description outside the generated block, and pull requests already published.

## Impact

- **Prompts** under `factory-workflows/archon/`: `triage/commands/triage.md`, `checklist/commands/implementor-checklist.md`, `implementation/commands/implement.md`, `implementation/commands/continue-implementation.md`, `implementation/commands/judge-completion.md`, `audit/commands/audit.md`, `audit/commands/resolve-findings.md`, `audit/commands/complete-evidence.md`, `review-cycle/commands/fix-review-findings.md`, `draft-pr/commands/open-draft-pr.md`, `feedback/commands/address-feedback.md`, `review-package/commands/review-page.md`, and the shared guide `.shared/verify-behavior.md`.
- **Launch skill:** `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md`.
- **Code:** `factory-workflows/archon/.shared/lib/page-edit-actions.ts`, with its cases in `tests/page-review.test.ts`.
- No new node, setting, role, input or run file. Nothing the eval harness reads changes.

## Assumptions

- A run whose base branch Archon cannot work out now fails at triage or the checklist, with Archon's message on how to set one. Today it would go on and open the pull request against the remote's default branch. This should not happen in a normal launch: the base comes from `--base`, the branch the worktree was cut from, the repository's config, the project's stored default branch, or git.
- Someone who launches with Archon's CLI and not the skill, on a branch whose open pull request targets another branch than the default, has to pass `--base` themselves.
- With `review_page` off, or when the run stops after acceptance, a required check that acceptance could not make is in the acceptance handoff and not in the description.
