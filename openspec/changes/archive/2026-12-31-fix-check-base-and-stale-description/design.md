# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behavior. Pack paths below are relative to `factory-workflows/archon/`.

- Archon resolves the run's base branch at launch, from `--base`, then the item's landing branch, the repository's config, the project's stored default branch and the remote's default. It replaces `$BASE_BRANCH` in a prompt with that value, and fails the node when there is none. It does not replace variables in a document an agent reads from `$PACK_DIR`, such as `.shared/verify-behavior.md`.
- `.shared/lib/pull-request.ts` opens a new pull request against the same value. It leaves the base of an open pull request alone. `check-draft-pr` then records the base in `pull-request.json`, and again after later pushes.
- A checklist row's planned cells are fixed from the checklist step to the audit. The completion check before the audit reports every row that is not `verified` and any changed planned cell.
- `pr-body.md` is written by the draft pull request step. Only a feedback round updates it. Every publish reuses it.
- A page edit always carries string `feature` and `tests` fields, because the edit schema requires them. A field with nothing to say is an empty string. The schema also requires an `item`, which a `live` edit has no use for and may fill with nulls or empty strings.

## Goals / Non-Goals

**Goals:**

- Give each step the branch with the value Archon already has, with no new wiring.
- Keep each shared rule in one place where the steps that need it can read it.

**Non-Goals:**

- A script that checks which branch a check compares with, or which branches were merged.
- A change to the scripts that check completion and evidence, or to the judge's verdicts.
- A change to the page edit schema.
- Following a pull request that a person retargets on the forge in the middle of a run.

## Approach

### Target branch

These prompts name `$BASE_BRANCH` in one sentence, as the branch this work's pull request targets:

| Prompt | Why it needs the branch |
| --- | --- |
| `triage/commands/triage.md` | It writes the test plan of a maintenance run. |
| `checklist/commands/implementor-checklist.md` | It plans the checks. |
| `implementation/commands/implement.md` | It runs them. |
| `implementation/commands/continue-implementation.md` | It runs them after a judge's verdict. |
| `implementation/commands/judge-completion.md` | It judges the rows in a fresh session, whenever a row is not `verified`. |
| `audit/commands/audit.md` | It audits the rows, in a fresh session. |
| `audit/commands/resolve-findings.md` | It reruns checks, and it made the merge in #182. |
| `audit/commands/complete-evidence.md` | It repairs the rows' evidence. |
| `review-cycle/commands/fix-review-findings.md` | It reruns checks. Its first use is before the pull request opens. |
| `draft-pr/commands/open-draft-pr.md` | It summarizes the branch's commits, in a fresh session. |

The implementor's steps share one session. The later ones repeat the name because a compaction can drop the first turn. `fix-review-findings.md` also runs after the pull request opens, so its sentence says the name holds until then.

`.shared/verify-behavior.md` holds the rule, once:

- A check that compares the work with a branch uses the target branch. That is the `base` in `$ARTIFACTS_DIR/pull-request.json` when the file exists, and otherwise the branch the step's prompt names. The repository's general instructions do not change it. A comparison the approved definition makes with another branch on purpose stays.
- When a planned row names another branch without such a purpose, run the check against the target branch, cite that output, and say so in Evidence. Leave the planned cells as they are.
- Never merge another branch to make a check pass, unless the person asked for that merge.

Triage, the judge and the audit do not read that document. Triage gets one sentence on which branch a comparison names. The judge and the audit both get this rule: unless the definition names another branch on purpose, passing output against the target branch verifies a row whose planned text names another branch, and passing output against another branch does not. For the audit, a row verified against the wrong branch is a finding, and a finding never asks for a merge of another branch.

A wrongly planned row therefore ends as `verified` and passes the completion and evidence scripts as they are today.

### Launch skill

Step 8 of the preflight in `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md` already reads the open pull request's base. It now passes that base as `--base`. The skill's note on when to pass `--base` lists this case. That note also says `--base` sets only the target of a pull request the run opens. It will say that `--base` tells the run its target branch and sets the base of a new pull request, and that it does not retarget an open one. Archon accepts `--base` for an existing branch: it does not cut the branch again, and it reports the given base. The skill already does this when an issue is launched again after a triage stop. When the person named another target and chooses to launch anyway, the pull request's own base is passed, since the pull request keeps it. The launch report keeps saying so.

### Description

`draft-pr/commands/open-draft-pr.md` already says to leave out test, lint and validation results. The same bullet gains the two exclusions, with their exceptions, and what may still be listed. The step already has the test plan in the change folder, so it can tell which checks a later step makes. `feedback/commands/address-feedback.md` says to update `pr-body.md` "with a change summary without test results". It gains the same exclusions in short form, with the exceptions for the definition's targets and for what the person asks for. Today that sentence applies only when feedback changes what the change does. It will also apply when the person asks for a change to the description.

### "Not tried live" edits

`liveReplacement` in `.shared/lib/page-edit-actions.ts` builds the new line. Today it uses the edit's item fields and the line's current text only for a `replace`. It will use the line's current text for both actions. The item fields stay for a `replace` only. The order for each part is: the edit's own field, the item field of a `replace`, the line's current text, empty.

- An edit that adds a line has no current line, so an empty part stays empty and `validLiveLine` rejects it, as today. Text in its item does not fill the part.
- An `item` of nulls or empty strings on a `live` edit has no effect.
- A `replace` whose item sets a title to an empty string on purpose stays empty and is rejected, as today, because only a null or missing item field falls through.
- An edit that names a line and gives neither part leaves the line as it is and is not reported. A `replace` already behaves this way.

`review-package/commands/review-page.md` says which fields to leave empty. It now says so for both actions.

## Decisions

- **Use `$BASE_BRANCH` in the prompts.** The alternative is an output of the setup block, passed as an input through both workflows and four blocks. It would keep the fallback to the remote's default branch when Archon has no base. The cost is wiring and fixture changes for a case a normal launch does not reach. When it does happen, the run stops before implementation with Archon's instructions for setting a base.
- **Name the branch in each prompt and not only in the shared guide.** Archon does not fill in variables in the guide. A run file with the branch name would work too, but it is a new file for one word.
- **Verify a wrongly planned row against the right branch.** The alternative is to leave it `not verified` until the audit corrects the row. That needs an exception to the judge's verdicts and a findings round, and a mistake there costs the run.
- **Keep `pull-request.json` as the source once it exists.** It holds the pull request's base also when someone launched without the skill. It is a record of the last check, not a live value. When a person retargets the pull request while it waits for review, the next feedback round merges the new base but compares with the old one until the run records the pull request again. Refreshing it earlier would be new machinery for a rare case, so this is an accepted limit.
- **Share only the current text between the two edit actions.** Reading the item for a `live` edit too would be one rule fewer. But an empty string in an item that the edit does not use would then hide the current text, and the edit would be skipped again.

### Declined review findings

- **Leave a wrongly planned row `not verified` and teach the completion judge to let it through to the audit** (both proposal reviewers). The gap they found is real. Checking the row against the target branch closes it without a new exception to a verdict. The judge still learns the branch and which evidence counts.
- **Tell the acceptance and CI fix steps to update the description** (one proposal reviewer). No run has shown this problem. It gives two more steps a duty and can be added if a run shows it.

## Risks / Trade-offs

- [An agent ignores the rule and compares with the default branch] → The branch is named in the prompt of each step that plans, runs or judges a check. The audit reports a row verified against the wrong branch.
- [A row's planned text names one branch and its evidence another] → The evidence says why. The person sees the row only if something else about it is open.
- [A run with no resolved base now stops early] → Archon's message says how to set one. The stop comes before implementation.
- [The description leaves out a check that nobody made] → The review page lists each required check that is still open. With the page off, the acceptance handoff has it.
- [The changed rules never run] → The branch rules matter only when the base is not the default. The proposal says what to read and calls them unproven until then.

## Migration Plan

No data or settings change. A run takes the new prompts when it starts. The launch skill's part reaches a user when their plugin updates. The two parts work without each other. Reverting the commits restores the old behavior.
