---
title: Implementing a change
group: Guides
order: 3
description: How to launch an implementation on Archon, what a run does stage by stage, what stops it, and what to do next.
---

# Implementing a change

Once a change is defined and committed, the factory builds it. Archon runs the pack's `codagent-implement-change` workflow, and your agents do the work in its steps. The workflow builds the change on its own branch in an isolated worktree, checks it, tests it as a user would, archives it, and opens a pull request. It never merges unless you choose Merge.

Set up Archon first. See [Setup](setup.md).

## Launch a run

### With the skill

In the repository that holds the change:

| CLI | Command |
|---|---|
| Claude Code | `/codagent-archon:implement-on-archon <change-name>`, or ask to implement the change with Archon |
| Codex | `$implement-on-archon <change-name>`, or ask to implement the change with Archon |

Commit the change under `openspec/changes/<name>/`. The skill checks only the branch where the run will start.

- If you name an existing local implementation branch, the skill checks that branch. If you also give a base, it asks whether to use the existing branch or choose a new name.
- For a new implementation branch, name a base, such as `starting from main`. If you omit the base, the skill asks which branch to use. If you choose the default branch, it uses whichever copy contains the other. It asks which copy to use when your local branch and origin have diverged.
- For a repository that collects work on an integration branch, name a pull request target, such as `targeting release-2`. The target must be on origin. If you name none, the skill asks for one when a new branch starts from a branch other than the default branch, or when it reuses a branch with no open pull request. Otherwise the pull request targets the run's base branch: the default branch, unless the repository's `worktree.baseBranch` Archon setting or the item's landing branch names another. A reused branch's open pull request keeps its base.
- If you leave out the implementation branch and a local branch already has the change's name, the skill asks whether to reuse it or choose another name. If only origin has that name, the skill asks for a different one.

If the change is missing from the selected branch, the skill names that branch and stops. When you choose to implement at the end of a [define](defining-a-change.md), the define supplies the branch and any base needed for the launch.

The skill then:

1. Checks the setup: that the role aliases resolve, that no other run is about to compete for your machine, and who holds the implementation branch.
2. Launches the run, on a branch named after the change unless you name another.
3. Waits in the background without using the model, and tells you when the run stops.
4. When the run waits for you, tells you and stops following. Use `review-change` to review and answer in conversation. The skill also gives you the address of the experimental review page. If you answer there, tell the agent after you submit.
5. When a run fails, finds the cause. It fixes what is safe, such as an expired login you re-run yourself or a transient error, and resumes the run, at most twice for the same cause. For anything else it reports.

It never merges the pull request, never pushes to the implementation branch, and never abandons a run or removes a worktree without your say.

### Maintenance work

Give the same skill an issue URL, `#N` for an issue in the checkout's repository, or a quoted
text request containing a space. For example, run `$implement-on-archon "#55"` or
`$implement-on-archon "Upgrade Vite to 7"`. Maintenance covers fixes, refactors and upgrades with a
clear, verifiable outcome that needs no new product or design decision.

Archon reads the issue and its comments through the forge. Triage either writes and commits a
spec-less OpenSpec definition or ends with a reason. For a triage stop, update the issue or text and
launch again. Issue launches share one item per issue, whether you give its URL or number, and reuse
its default branch. Text launches use separate branches and have no duplicate hold.

A successful triage uses the same implementation, acceptance, archive and review steps as a defined
change. For an issue on the same host as the repository, merging the pull request closes the issue. An issue in a
separate tracker stays open, so close it there. Triage therefore stops when
it could deliver only part of what you asked, and you narrow the issue or file a new one.

### With the command

The skill runs this for you. You can run it yourself:

```bash
archon project add --path /path/to/target   # once; --project takes the id or name it prints
archon workflow try --workflow codagent-implement-change \
  --project <project> --cwd /path/to/target \
  --branch <implementation-branch> \
  --source /path/to/agent-workflows/factory-workflows/archon \
  --input change_name=<name> \
  --json
```

For maintenance, use `codagent-implement-maintenance` and pass `--input "target=<issue-or-text>"`
in place of `change_name`. The launch skill resolves issue identity and applies the item hold for
you. There is no need to initialize an OpenSpec project.

Each workflow has one required input. Everything else is a [pack setting](roles-and-settings.md#pack-settings).

- The run's base branch is the default branch, unless `--base <branch>`, the repository's `worktree.baseBranch` Archon setting, or the item's landing branch names another. A new pull request targets it.
- Archon makes the worktree under `~/.archon/workspaces/<owner>/<repo>/worktrees/<branch>`, cut from the run's base branch on the remote. Your checkout stays where it is. Add `--from <branch>` to start from another branch.
- With `--no-worktree` the run works in the target checkout's current branch, which becomes the pull request's branch.

## What a run does

A run is a fixed sequence. Code decides the order, and a script checks each agent step before the next one starts. A check that fails gets one agent repair, then a strict recheck. See [Workflow reference](workflow-reference.md#checks-and-repairs).

1. **Check the inputs and the forge.** The change name and settings, and your access to the forge, before any agent spends.
2. **Check and commit the definition.** `openspec validate`, and non-empty proposal, specs, design and test plan. The implementor repairs problems, up to three times. The definition is committed, and the worktree must be clean.
3. **Write the checklist.** The implementor lists each spec behavior as a `CHECK-n` row, with how it will be verified: an automated test, a scripted command, or inspection. It does not plan any check where an agent operates the product as a user. That happens in acceptance.
4. **Implement.** The same implementor session builds the change, runs each check, and records its evidence and a status for each row: `verified`, `failed` or `not verified`.
5. **Completion loop.** A script checks that the work is complete. If it isn't, a fresh tester session decides why: blocked, work remains (the implementor continues, three times at most), the record needs fixing (twice in a row at most), or complete.
6. **Audit.** A fresh reviewer session audits the work against the definition by inspection. The implementor fixes each finding, or holds that it isn't a violation, which goes to the dispute log.
7. **Session report and clean checks.** The implementor reports its assumptions and anything unverified. The worktree must be clean and committed.
8. **Code review.** A reviewer checks the changed code for quality, security and error handling. The implementor fixes, declines or replies, for up to three fix rounds. With `review_strategy: none` this is skipped.
9. **Open the draft pull request.** The implementor writes the title and description in a fresh session, and a script pushes and opens the draft.
10. **Acceptance rounds.** A fresh tester tries the change as a user would, in rounds, until a round is ready or the rounds run out. The tester also makes the checks the test plan asks for, using its methods. If an agent check was run badly and its record cannot settle it, the tester corrects the method and repeats it once within the plan’s limits. A check still inconclusive because of the method stays open on the review page and does not cost a round on its own. A later round makes every required check still open or reopened by a change. The fix step’s retest note adds work to the round. An unexplained open required check keeps the round from being ready before the CI wait and at the handoff. After each round, a script reads its screenshot and command records as the review page will and lists each one the page would leave out. The tester corrects those records before its handoff, copying a command's quote from the saved output and never the reverse. A record still wrong is left off the page. CI is awaited in each round whose tester reports ready. An acceptance fix is reviewed before it is pushed.
11. **Push after acceptance.** The workflow pushes the branch after the rounds. Each fix step has already rerun the checks it affects with their setup and cleanup, or recorded why a check could not run. A test that CI runs may be left for CI.
12. **Archive and finalize.** The decision and dispute logs are committed. The OpenSpec change is archived into the living specs. The branch is pushed, the pull request is marked ready, and Finalize addresses CI failures, unresolved review threads, requested-changes reviews and unhandled comment review bodies in up to three cycles. Acceptance and retests list unhandled bodies for the tester to judge while keeping the CI status. Approval notes are informational. Each cycle waits at least three minutes, so a check that registers late, such as CodeRabbit's, is seen. A review bot's "still reviewing" notice is passed to the agent as information. Nothing warns you when a bot never finishes, so check the pull request for its review. With code review on, a fresh reviewer reviews each cycle's fix, with one fix round, before it is pushed. This runs even if acceptance didn't converge.
13. **Rank and publish.** A fresh reviewer ranks what needs your call. One script checks and places the ranking, keeping valid items and reporting items it could not show. A fresh lead reviews the assembled page before publication.
14. **Wait for you.** The run pauses for your review. Use `review-change` to go through it in conversation, or open the review page. See [Reviewing a run](reviewing-a-run.md).

With `stop_after: acceptance` the run ends after step 11, leaving the pull request a draft and the change unarchived.

## What the agents record

Agents never stop to ask you. When a point isn't settled by the definition, they decide it and write it in `decision-log.md`. When an agent and a reviewer can't agree, both sides go in `dispute-log.md`. Both logs are numbered and committed in the change folder, and they are archived with the change. The review page ranks their entries. See [Reviewing a run](reviewing-a-run.md#the-two-logs).

## What stops a run

A run fails, rather than waits, in these cases:

- the definition is still invalid after its repairs;
- the implementor is blocked on something only a person can settle. It writes `implementation-blocked.md`, and the next check fails the run;
- a repair cannot proceed without a person, before the acceptance rounds end. The run fails with `REPAIR_BLOCKED: <reason>`;
- the completion loop reaches a limit, or stalls;
- a check before the pull request, or in the acceptance rounds, still fails after its repair;
- a push after the acceptance rounds still fails after its repair. This is the exception below, and the run has no review page;
- the review page can't be written, or the head it would show isn't the pull request's head on GitHub.

A failed step after the acceptance rounds does not fail the run, with one exception: the push above. A failed acceptance, archive or finalize becomes a high concern on the review page, and the run goes on to the page. A blocked archive or finalize repair is recorded the same way. See [Workflow reference](workflow-reference.md#run-outcomes).

## What to do next

- **A question only you can answer.** The run has no input for a late answer. Update the change, commit it, and start a new run.
- **An environment problem**, such as a provider login that expired, a missing tool, or a network error. Fix it, then resume: `archon workflow resume --run <run-id> --cwd <checkout> --json`. See [Troubleshooting](troubleshooting.md).
- **A defect in the pack.** Archon freezes the workflow when a run starts, and a resume refuses a changed copy. A pack fix reaches only a new run.
- **Work that didn't converge.** Read the problems, then decide: fix the change and start again, or fix the branch yourself.

Don't push to the implementation branch while a run is working on it.

## Where to look

Each run writes its files under its artifacts folder, which Archon shows in its web UI and in `archon workflow get <run-id> --json --verbose`. [Workflow reference](workflow-reference.md#files-a-run-writes) lists the ones a person reads.
