# Design

## Context

This change is for two plugins in this repository: define-openspec-change, in `human-workflows/openspec/`, and codagent-archon, in `human-workflows/archon/`. See proposal.md for why.

The define's server finishes a define in `human-workflows/openspec/server/src/finish.ts`. `finishDefine` validates the change, commits only `openspec/changes/<name>/` with `git commit -- <folder>`, then calls `publishBranch`. On a branch other than the default, with an `origin`, that pushes the branch and opens a pull request titled `Define OpenSpec change <name>`. On the default branch, with a detached HEAD, or when the default branch cannot be told, it only commits. A prompt cannot stop the push and the pull request, because they are in code.

The `implement-on-archon` skill, in `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md`, looks for the committed change on the remote default branch, then the local default branch, then the branch checked out where the user works, and stops when none has it. It never looks on the implementation branch itself.

Archon refuses to create a worktree for a branch that is checked out in any other worktree or checkout, with `branch_checked_out`. It builds on an existing local branch at its head. It rejects `--from` for a branch that exists. It does not push: the pack pushes and opens the pull request, and reuses an open pull request on the branch.

## Goals / Non-Goals

**Goals:**

- Keep the server change to the one thing a prompt cannot do: finish without publishing.
- Do the branch work with ordinary git commands that the agent runs, so the user's commit hooks and signing apply as for any commit, and git's own checks protect the user's files.
- Make the launch check for the change only where the run will start.

**Non-Goals:**

- A server-side list of choices, or a server check that the choice fits the checkout.
- Any change to Archon or the Archon pack.
- Tests of prompt or skill text. The repository forbids them.

## Approach

### The server: one input

`next_step` gains one optional boolean input, `publish`. It matters only on the call that completes the last step. With `publish: false`, `finishDefine` validates and commits exactly as today, then skips `publishBranch`. Its result says the documents are committed on the current branch, or at the current commit when HEAD is detached, and were not pushed. It ends by telling the agent to carry out the rest of the user's choice from the step, where today's result tells it the define is finished. Without the input, or with `true`, the finish publishes as today. The input is ignored on earlier calls.

The changes:

- `server.ts`: add `publish` to the `next_step` input schema, and say in the tool description that the last call can turn publishing off.
- `define.ts`: carry `publish` from `NextStepArgs` through `completeStep` to `finishDefine`.
- `finish.ts`: skip `publishBranch` when `publish` is `false`, end the result with the instruction to carry out the rest of the choice, and log the outcome `unpublished` in the `finished` event.
- `steps.ts`: the last step's closing text no longer asks for the call to be the step's final action. It says that the call can pass `publish: false` when the step says so, and that the agent then carries out the rest of the step.

The tool's annotations stay as they are.

### The `approach-review` prompt

The `approach-review` prompt in `human-workflows/openspec/plugin/workflow.yaml` keeps its review instructions and adds the steps after the review. In order:

1. Present the findings and discuss them as today.
2. Work out the choices with git: whether there is an `origin`, whether HEAD is on the default branch, whether HEAD is detached, whether there is any commit, and the new branch's name. The default branch is found as the finish finds it: `origin/HEAD`; else, with an `origin`, the remote's HEAD; with no `origin`, `init.defaultBranch`, `main` or `master`. The name is the change's name, or the change's name with the first free number from 2. A name is taken when a local branch or a branch on `origin` has it.
3. Decide whether to ask how to proceed, in this order. With no commit, no `origin`, or no `implement-on-archon` skill in the session, the choice is write and stop, whatever a saved preference says. Otherwise a saved preference that fits the checkout gives the choice. Otherwise ask how to proceed, along with the approval of the updates, or on its own when there is nothing to update. A preference or the situation skips only the question of how to proceed: the updates still need the user's approval. Then apply the approved updates.
4. Carry out the choice, below.

The choices and what the agent does for each:

```mermaid
flowchart TD
  A[Findings discussed, choice made, updates applied] --> B{Choice}
  B -->|Write and stop| S[next_step as today]
  B -->|New branch, from the default branch| N1[git switch -c name]
  N1 --> N2[next_step with publish false]
  N2 --> N3[git switch back to the original branch or commit]
  N3 --> L1[implement-on-archon on name]
  B -->|New branch off this one| O1[next_step with publish false]
  O1 --> L2[implement-on-archon on a new name, base: this branch]
  B -->|This branch| T1[next_step with publish false]
  T1 --> T2[git switch --detach]
  T2 --> L3[implement-on-archon on this branch]
```

- **New branch, from the default branch.** This also applies with a detached HEAD or an unknown default branch. `git switch -c <name>` creates the branch at the current commit and changes no file and no index entry. The finish commits on it, so the commit runs the user's hooks and signing. `git switch` back to the original branch, or `git switch --detach <commit>` when HEAD was detached, then puts the folder back as the original branch has it: the files the commit added leave the checkout, and files the branch already had committed, as in a define resumed after its folder was committed, come back as they were committed there. The agent never deletes files to clear the folder. Git keeps ignored files and other uncommitted work, and refuses the switch, changing nothing, when a committed file changed after the commit.
- **New branch off this one.** The finish commits on the current branch. The launch gets the new name and the current branch as its base.
- **This branch.** The finish commits on the current branch. `git switch --detach` then frees the branch for Archon and keeps the files, the index and uncommitted work.
- **Write and stop.** `next_step` as today.

Failures:

- When the finish refuses or the commit fails after `git switch -c`, the agent switches back and deletes the new branch, which has no commit of its own, before it reports. The finish's refusal says to call `next_step` again once the problem is fixed. Before that retry, the agent creates the branch again, so the commit never lands on the original branch.
- When the switch back or the detach fails, the agent reports the commit, the branch that holds the documents and git's message, and does not launch.
- When the launch stops, the agent says the change is defined and committed on that branch, and gives the launch's reason. After a detach, it first switches the checkout back onto the branch, which is safe because the checkout is still at the branch's commit.
- When a run starts after a detach, the agent's report says the checkout is detached and to switch back to the branch after the run.

The define skill, `human-workflows/openspec/plugin/skills/define/SKILL.md`, changes its last instruction: when `next_step` reports the change is defined, the agent tells the user, then carries out the rest of the user's choice from the `approach-review` step.

### The launch

The `implement-on-archon` skill's inputs gain a base branch, alongside the implementation branch it already takes. Preflight's search for the committed change is replaced by the rules in `specs/change-launch/spec.md`:

A branch exists when a local branch has the name.

1. When an implementation branch is given and exists, check `<branch>:openspec/changes/<name>/proposal.md` and nowhere else. Launch on it with no `--from`. When a base is given too, first ask whether to build on the existing branch or use another name.
2. When no implementation branch is given and the branch named after the change exists, ask whether to build on it or use another name. Building on it follows rule 1. When only `origin` has a branch of that name, ask for another name.
3. Otherwise the run cuts a new branch from a base. When a base is given, check only the base. When none is given, ask which branch to start from, offering the default branch and the checked-out branch, then check only that one.
4. A base that is the default branch means whichever copy is ahead. When the local `<default>` contains `origin/<default>`, check the local branch and launch with `--from <default>`. When `origin/<default>` contains the local branch, check `origin/<default>` and launch with no `--from`. When they have diverged, ask which to use. Only the chosen copy is checked. Any other base is a local branch and is passed with `--from`.

The existing checks stay: the branch holder check, the item check, the role bindings and the server. Maintenance launches do not change.

### Other files

- The setup trial's launch prompts in `.claude/skills/setup-trial/scripts/trial-claude.sh` and `trial-codex.sh` add "starting from `main`". `claude -p` and `codex exec` cannot answer the new question.
- `docs/defining-a-change.md` describes the choices and how a define finishes with each. `docs/quickstart.md` describes the offer at the end of the define and naming a base when launching by hand. `docs/implementing-a-change.md` describes where the launch checks for the change and the question for a missing base. `human-workflows/openspec/README.md` says the push happens only with write and stop.
- `plugin/server.mjs` is rebuilt.

## Decisions

**The server only learns to skip publishing.** Alternatives: a server that lists the choices, checks the choice and does the branch work and the handoff, which was more code and tests than the behavior needs; or no server change, which leaves a pull request for the documents alone that the run would then reuse under the define's title. A prompt can do the rest with plain git commands.

**A new branch is made with a brief switch.** `git switch -c`, commit, switch back. Alternatives: a temporary worktree, whose hooks run in a folder without the project's dependencies and fail for hooks that need them; git plumbing, which skips the hooks; committing on the default branch and moving it back, which rewrites the user's branch for a moment and is rejected by hooks that guard the default branch. With the switch, the hooks see the new branch, which is what those guards expect.

**The current branch keeps the documents when the run branches off it.** The user chose this. The documents also reach the run's branch, through the base.

**"This branch" detaches the checkout.** The user chose this. Archon cannot build on a branch the user has checked out, and detaching keeps every file as it was. Switching to the default branch instead would change the user's files.

**The launch checks only where the run starts, and asks for a missing base.** The user chose this. It replaces a search that could find an older copy of the change on another branch first. A launch from a define always names the branch or the base, so it never asks.

**The default branch as a base means whichever copy is ahead.** The user chose this. It finds the change after a merge on the forge that the user has not pulled, and after a write and stop on the default branch, which is not pushed. Alternatives: the local branch only, which stops after a merge not yet pulled; `origin` only, which stops after a write and stop on the default branch; or today's order, `origin` first, which can build from an older copy when the local branch has newer edits to the change.

## Risks / Trade-offs

- [The agent runs the branch steps from a prompt and can get one wrong.] → Git refuses the unsafe cases. A forgotten switch only leaves the commit on the current branch, unpushed. The handoff then fails the launch's check and says where the change is.
- [Hooks see a new branch name, and a `post-commit` hook runs on it.] → That is what a hook that guards the default branch expects.
- [A detached checkout can lose commits made in it.] → The agent tells the user to switch back to the branch after the run, and switches back itself when the launch stops.
- [A run cut from a branch carries that branch's commits that are not yet merged.] → Today's launch from a local branch does the same. The docs say so.
- ["This branch" reuses the branch's open pull request.] → The pack keeps its title and marks it a draft. The docs say so.
- [The launch now asks for a base when given neither a branch nor a base.] → Scripts and headless callers name the base. The setup trial's prompts do.

## Migration Plan

`publish` is optional, and leaving it out keeps today's finish, so existing sessions and callers are unaffected. The change ships in the next release with both plugins at the repository's version. Rolling back reverts the plugins. No data moves.

## Testing

`human-workflows/openspec/server/test/finish.test.ts` gains tests with the existing git fixtures:

- with `publish: false` on a feature branch, the commit is made, nothing is pushed and `gh` is not called, and the result says so and tells the agent to carry on with the choice rather than that the define is finished;
- with `publish: false` on the default branch, the commit is made as before;
- with `publish: false`, a failed commit puts back the state file and the staged entries as today;
- the existing tests, which leave the input out, still publish as before.

`human-workflows/openspec/server/test/bundle.test.ts` checks that the bundled server's `next_step` accepts `publish`, in its existing check of the tools' input schemas.

No test reads a prompt, a skill or the docs. The test plan covers a live define on each path.
