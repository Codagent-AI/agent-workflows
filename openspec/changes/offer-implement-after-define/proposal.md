# Proposal

## Why

When a define finishes, the user has to work out the next step alone. Today the agent presents the approach review's findings, applies the updates, and the finish commits the documents. On the default branch it stops there. On any other branch it pushes the branch and opens a pull request for the documents alone. To build the change, the user then has to start `implement-on-archon` themselves. Defining a change and implementing it are one flow for most users, and the next release should make it one flow.

## What Changes

This change is for two plugins: define-openspec-change, in `human-workflows/openspec/`, and codagent-archon, in `human-workflows/archon/`.

- In the `approach-review` step, the agent presents the review's findings and discusses them as today. Along with the approval of the updates, or on its own when the review leaves nothing to update, it asks the user how to proceed. Then it applies the approved updates and finishes the define with the user's choice.
- On the default branch the user has two choices:
  1. **Implement on a new branch** (recommended). The documents are committed on a new branch, and the run builds there. The user's checkout stays on the default branch, and the committed folder leaves it.
  2. **Write and stop.** The documents are committed on the default branch, as today.
- On any other branch the user has three choices:
  1. **Implement on a new branch off this one** (recommended). The documents are committed on the current branch. The run builds on a new branch cut from it, and the user's checkout stays as it is.
  2. **Implement on this branch.** The documents are committed on the current branch, then the user's checkout is detached so the run can build on that branch. The choice says so, so picking it is the user's confirmation.
  3. **Write and stop.** The documents are committed on the current branch, which is pushed with a pull request, as today.
- With a detached HEAD, or when the default branch cannot be told, the user gets the default branch's two choices, and the new branch is cut from the current commit. In a repository with no commit yet, or with no `origin` for the run to push to, the only choice is write and stop, and the agent does not ask how to proceed.
- A new branch is named after the change. When that name is taken, locally or on `origin`, a number is added, such as `<change>-2`. The choice shows the exact name.
- With any implement choice, the finish pushes nothing and opens no pull request. The run pushes and opens it. After the finish, the agent runs `implement-on-archon` for the change in the same session, with the implementation branch and, for a new branch off the current one, its base.
- When the user's saved instructions or memory already say how to proceed after a define, the agent takes that choice without asking how to proceed and says in one line which choice it took. It still asks for approval of the review's updates. When the saved choice does not apply to the checkout, the agent asks.
- When `implement-on-archon` is not available in the session, the agent asks nothing and finishes with write and stop. It says in one line that the codagent-archon plugin would offer to implement the change.
- `implement-on-archon` looks for the committed change only where the run will start. Given an implementation branch that exists, it checks that branch and builds on it, and asks first when it is given a base too. Otherwise it checks the base it is given. A base that is the default branch means whichever of the local branch and `origin`'s copy is ahead, and the skill asks when they have diverged. When no base is given, it asks the user for one instead of searching branches. When no branch is given and a branch named after the change exists, it asks whether to build on that branch or use another name; when only `origin` has a branch of that name, it asks for another name.
- The docs say how a define finishes with each choice, and what happens to a pull request the user's branch already has: "Implement on this branch" reuses it, and the run keeps its title and marks it a draft. A new branch leaves it alone.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `define-finish`: the last `next_step` call can turn publishing off. The finish then commits as before and does not push or open a pull request. Without the input, the finish publishes as before.
- `define-step-sequencing`: in `approach-review` the agent asks the user how to proceed unless a saved preference or the situation answers, offers the choices that fit the checkout, names a new branch, carries out the choice with git, and launches `implement-on-archon`. The last step's instruction mentions turning publishing off.
- `change-launch`: the launch checks for the committed change only on a given branch that exists, or else on the base. It asks for a base that is not given, and asks before it builds on an existing branch named after the change.

## High-Level Approach

The define's server does the finish in code: it validates, commits and publishes. A prompt cannot stop the push and the pull request, so the server gains one thing: an optional input on the last `next_step` call that turns publishing off. Everything else is the agent's work, written in the `approach-review` prompt and the define skill, with ordinary git commands.

Archon refuses to build on a branch that is checked out anywhere, including the user's own checkout. That shapes each implement choice:

- **New branch, from the default branch.** The agent creates the branch at the current commit with `git switch -c`, which changes no file. The finish commits on it with publishing off, so the user's commit hooks and signing run as for any commit. The agent then switches back. Git removes the committed files from the checkout, keeps other work, and refuses the switch when a committed file changed. The run checks the branch out in its own worktree.
- **New branch off the current branch.** The finish commits on the current branch with publishing off. The run cuts its branch from it.
- **The current branch.** The finish commits on it with publishing off, then the agent runs `git switch --detach`. The checkout stays on the same commit, with the same files and uncommitted work, on no branch. The user switches back after the run.

Key decisions:

- **The server only learns to skip publishing.** A server that lists the choices and does the branch work and the handoff would be more code and tests than the behavior needs. Without any server change, the finish would open a pull request for the documents alone, which the run would then reuse under the define's title.
- **The agent works out the choices with git.** It reads whether the checkout is on the default branch and finds a free branch name. A wrong step is limited: git refuses the unsafe cases, and a launch that cannot find the change says where it looked.
- **The launch checks only where the run starts.** The define always gives the branch or the base, so a user coming from a define is never asked. A launch with neither asks for the base, instead of searching branches for a copy of the change, which could find an older copy first.
- **The handoff stays in the session.** The define skill's agent launches the run, so the user sees the launch and the run's review pages in the same conversation.

Risks:

- A step can fail after the commit, such as the switch back, the detach or the launch. The commit is kept, and nothing falls back to pushing. The agent reports the branch that holds the documents and does not launch after a failed switch or detach.
- A branch cut from the user's default branch or current branch carries any of its commits not yet merged. That is true of today's launch from a local branch too.
- A detached checkout can lose commits made there. The choice's text and the agent's report say to switch back to the branch after the run. When the launch stops after the detach, the agent switches the checkout back onto the branch itself.

## Out of Scope

- How the agent presents the review's findings.
- Running the implementation inside the define's server.
- Implementers other than `implement-on-archon`, and any change to Archon or the Archon pack.
- Asking how to proceed at any step other than `approach-review`.

## Impact

- `human-workflows/openspec/plugin/workflow.yaml`: the `approach-review` prompt, which gains the question, the choices and the git steps.
- `human-workflows/openspec/plugin/skills/define/SKILL.md`: carry out the rest of the choice after the finish instead of stopping.
- `human-workflows/openspec/server/src/`: the `next_step` input that turns publishing off, the finish, the last step's closing text, and tests in `server/test/finish.test.ts` and `server/test/bundle.test.ts`. The bundle `plugin/server.mjs` is rebuilt.
- `human-workflows/archon/plugin/skills/implement-on-archon/SKILL.md`: where preflight looks for the change, and the question for a missing base.
- `.claude/skills/setup-trial/scripts/`: the trial workflow's launch prompt gives `main` as the base, since `claude -p` and `codex exec` cannot answer a question.
- `openspec/specs/define-finish/`, `openspec/specs/define-step-sequencing/` and `openspec/specs/change-launch/`, through this change's deltas.
- `docs/defining-a-change.md`, `docs/quickstart.md`, `docs/implementing-a-change.md` and `human-workflows/openspec/README.md`.
