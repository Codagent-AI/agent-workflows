# Proposal

## Why

The maintainer wants every new issue in this repository sorted without doing it by hand, so the issue list shows at a glance what matters most, which part of the workflow each issue is about, and which issues overlap. Today 36 issues are open, almost none carry a label, and overlapping reports are only noticed by reading them. The factory files new issues after its runs, so the list keeps growing.

The sorting must run in the cloud, not on the maintainer's machine, and use the Claude subscription the maintainer already pays for.

## What Changes

This change is for the repository's own issue tracking. Nothing in it ships with the plugins or the Archon pack.

- Each new issue opened by someone with write access to the repository is triaged by a GitHub Actions workflow. That covers every issue so far, including the ones the factory files.
- An issue from anyone else waits until someone with write access adds the `triage` label to it. Adding the label starts triage, and triage removes the label when it finishes. If triage fails, the label stays. The label works on any issue, so it is also the way to run triage again.
- The maintainer can also run the workflow by hand for any one issue number. That is how the issues already open get triaged the first time.
- Every triaged issue ends up with one label from each of three groups:
  - **Type**: `bug`, `enhancement`, `documentation` or `question`. These labels exist.
  - **Priority**: `priority: high`, `priority: medium` or `priority: low`.
  - **Phase**: `phase: define`, `phase: build`, `phase: review` or `phase: n/a`. The last is for an issue that fits none of the three, such as one about setup, docs or releases.
- Triage looks for an older open issue that reports the same problem. When it finds one, it adds the `duplicate` label. It also looks for up to three related issues, open or closed.
- When there is a duplicate or a related issue, triage posts one comment that links them. Otherwise it posts nothing. A later run updates that comment instead of posting another.
- A label already on the issue stays, whoever added it, and triage only fills the groups that have none. To have a group decided again, the maintainer removes its label and adds `triage`. The only label triage removes is `triage` itself.
- Triage never closes, edits or assigns an issue.

What the phases mean:

- `phase: define`: planning a change, up to the launch of its run.
- `phase: build`: what the factory does on its own, including agent reviews, acceptance testing, CI and the pull request.
- `phase: review`: the person's part after the build, including the review page, `review-change`, feedback rounds and the merge.

What the priorities mean. They go by consequence, the most serious one wins, and being rare does not lower it:

- `priority: high`: lost or wrong work, a security problem, a false result that could lead the person to approve or merge something they should not, or a failure that blocks the work and has no workaround.
- `priority: medium`: wasted rounds, time or cost, or a failure with a workaround.
- `priority: low`: cosmetic problems, small inconsistencies where the real record is still correct, and nice-to-haves.

## Capabilities

### New Capabilities

- `issue-triage`: how new issues in this repository are labelled by type, priority and phase, checked for duplicate and related issues, and protected from instructions in untrusted issue text.

### Modified Capabilities

None. The existing `maintenance-triage` capability decides whether the pack can do a maintenance item in one run. It does not label issues.

## High-Level Approach

Three new pieces:

1. **A workflow** in `.github/workflows/`, started by a newly opened issue, by the `triage` label, or by hand with an issue number.
2. **A prompt file** in `.github/` with the rules for type, priority, phase, duplicates and related issues. Editing this file is how the maintainer customizes triage.
3. **A small script** in `scripts/` that checks Claude's answer and applies it.

The workflow has two jobs:

- **Decide.** It collects the issue and short versions of the repository's other issues: all the open ones and the recently closed ones, up to a fixed size. It gives them to Claude in the prompt, through Anthropic's `claude-code-action`. Claude gets no tools, so it cannot read files, run commands or use GitHub. It returns an answer in a fixed format: a type, a priority, a phase, and issue numbers, plus a short reason.
- **Apply.** It holds the write access and never runs Claude. It accepts only the known labels and real issue numbers, then adds the labels and the comment. The comment is built from a fixed template and issue links, with no text written by Claude. The reason appears only in the run's summary.

The split matters because the repository is public. Anyone can open an issue, and its text may try to instruct Claude. A run can only add known labels and issue links to the one issue it is triaging. Hostile text can still cause a wrong label or link, on its own issue or on a later one that is compared with it.

Key decisions:

- **Claude Code Action with our own prompt, not a packaged triage action.** It accepts a Claude subscription token, is MIT-licensed, and is maintained by Anthropic. The packaged actions found that accept the same token have fixed labels, set no priority, or give Claude an unrestricted shell. The one with the best policy file accepts only API keys. Codex was ruled out because OpenAI says not to use subscription sign-in for public repositories.
- **The token is a repository secret the maintainer creates** with `claude setup-token`. It lasts a year. When it is missing or expired, the run fails and says so, and the issue is left as it was.
- **Issues from people without write access wait for the `triage` label.** Triaging them automatically would let anyone use up the maintainer's subscription by opening many issues. All 71 issues so far came from the maintainer's account, so this costs nothing today.
- **The script is tested in an existing suite.** The maintenance skill's script is already tested in the pack's test suite and CI job, and this script follows the same pattern. No new suite or CI job is added. The prompt's wording is not tested.

## Out of Scope

- Closing duplicates, asking reporters for more details, and marking stale issues.
- Triage again when an issue is edited or commented on. The `triage` label runs it again.
- Pull requests, and issues in other Codagent repositories.
- Changing how the factory files its issues.
- Starting any work from a triaged issue.

## Impact

- New files: one workflow, one prompt file and one script. No shipped code changes.
- New labels: three priorities and four phases, which the script creates when it first needs them, and `triage`, which is created once during setup.
- The pack's tests and the CI path filter gain the new script.
- New dependency: `anthropics/claude-code-action`, pinned to a commit. Dependabot already updates this repository's actions.
- New secret: `CLAUDE_CODE_OAUTH_TOKEN`, which only the maintainer can create.
- GitHub runs issue workflows only from the default branch. Before the merge, the prompt and script can be tried on real issues without changing them. The first real run comes after the merge, followed by the open issues, one at a time, oldest first.
