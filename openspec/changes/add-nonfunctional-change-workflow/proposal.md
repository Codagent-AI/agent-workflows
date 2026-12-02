# Proposal

## Why

This change is for the Archon pack in `factory-workflows/archon/` and the `codagent-archon` plugin in `human-workflows/archon/`.

The pack's one entry workflow, `codagent-implement-change`, needs an approved OpenSpec change with specs, a design and a test plan. Work that needs no new product decision has no behavior to specify, and the define flow refuses it. That covers bug fixes, security fixes, refactors, dependency upgrades, performance work, and tooling, CI and docs changes. Today a person either writes specs for work that has none, or does the work by hand, without the pack's audit, review, acceptance rounds and review page.

An earlier change left `skip_specs` unsupported because the pack requires a spec. OpenSpec itself supports a change that declares `skip_specs: true`: validation accepts it and archive skips the spec merge. The pack is the missing piece.

## What Changes

- **A second entry workflow, `codagent-implement-maintenance`.** It takes one input, `target`: an issue URL, `#N` for an issue in the checkout's repository, or plain text.
- **A script reads the issue.**
  - It reads the issue and its comments through Archon's forge and saves them, with each author, to one file that triage reads.
  - The forge plugin parses the issue URL. A tracker works once a plugin for it maps its issues onto the forge's reference shape and supports reading a web URL. A failed read fails the run before any agent spends. Plain text needs no read.
  - Triage treats the issue text as data and carries what the later agents need into the change's documents. The operator is responsible for launching only on issues they trust.
- **The launch skill settles the issue's identity before it launches.** `#N` and the full URL give the same run item, so one open run per issue holds. Plain text is not checked for duplicates.
- **A triage step writes the change.**
  - A fresh agent on the existing reviewer role, at the large tier, reads the issue and the repository.
  - It stops when the work is outside the scope below, when what is intended or how to verify it is not clear, or when the issue lacks something the agent cannot fill in. It says what is missing or which exclusion applies.
  - Otherwise it writes an OpenSpec change that declares `skip_specs: true`, in the repository's `openspec/changes/`. It creates that folder when the repository has none. It does not need an `openspec/` folder, a config file or specs to exist, and it never creates or edits specs. It does not assume specs describe the behavior the work touches. `proposal.md` states the outcome the work must reach. `design.md` is the implementation plan. `test-plan.md` is the testing plan, with the limits acceptance testing works within. When the issue already holds a plan, triage uses it and adds only the missing details.
  - A script commits the change as the definition is committed today.
- **A stop ends the run.** The run ends as needs attention with the reason, and nothing more is spent. The person edits the issue and starts a new run. The skill reports the stop reason, and a relaunch works over the empty branch the stopped run leaves behind. There is no pause and no resume.
- **The existing blocks run on that change.** After triage, the run is the current workflow: checklist, implementation, audit, code review, draft pull request, acceptance rounds, archive, finalize, the review page and the review rounds. The checklist, the logs and the review links live in the committed change folder as they do today, and the pack's own setting names and defaults apply.
- **The definition check accepts a `skip_specs` change** that has no spec. A change without the marker still needs one.
- **A `skip_specs` change archives without a spec merge.** OpenSpec skips the merge itself, so the archive command is unchanged. The archive creates and changes no spec.
- **Acceptance checks the outcome as well as what must keep working.**
  - Its first-round floor comes from the proposal's outcome and the test plan, in place of spec scenarios.
  - The plan states the outcome and how to tell success from nothing having changed. Triage stops when the outcome cannot be verified.
- **Scope and forced behavior changes.**
  - Scope is changes that need no product decision and no spec change. A bug or security fix restores intended behavior and is in scope.
  - A small behavior change the work forces is made, recorded as a decision and ranked on the review page. The run neither checks nor edits specs.
  - A choice that needs new product intent stops the run as blocked.
- **Review feedback is handled as in any run.** A request that needs a product choice is logged as a dispute, and the reviewer decides. The reviewer can still choose a spec edit, for example when the best fix needs a small spec change. It follows the existing rule for a chosen spec edit: before the archive passes it removes the `skip_specs` declaration and writes a delta, and after it, which is the usual case, it edits the specs directly.
- **The skill is renamed `implement-on-archon`**, since it now starts either workflow. Its commands become `/codagent-archon:implement-on-archon` and `$implement-on-archon`. This is a breaking rename, and the old name is not kept.
- **The skill starts the new workflow** from an issue URL, `#N` or text. The workflow carries no instructions per type of change, because agents already know how to do them.

## Capabilities

### New Capabilities
- `maintenance-intake`: how the workflow turns `target` into one saved work item file, through the forge or from text, with authors recorded and the text treated as data, and fails early on a bad or unreadable reference.
- `maintenance-triage`: how the triage agent decides to stop or proceed, the exclusions it applies, its use of a plan already in the issue, the OpenSpec change it writes, and how a stop ends the run.
- `maintenance-delivery`: how the maintenance run delivers its change from the committed definition: acceptance of the outcome and unchanged behavior, forced behavior changes recorded and ranked, and review feedback, including a spec edit the reviewer chooses.

### Modified Capabilities
- `change-implementation`: the definition check accepts a change that declares `skip_specs` and has no spec, and the checklist takes its rows from the outcome and the test plan when there are no specs.
- `acceptance-rounds`: the first-round floor comes from the specs when the change has some, and otherwise from the proposal's outcome and the test plan.
- `change-archive`: a `skip_specs` change archives with the spec merge skipped, in a repository that has no specs folder, and the archive creates none.
- `review-response`: only the skill's name changes, in the requirements that name it.
- `draft-pull-request`: only the skill's name changes, in the description's guidance when Archon's address is unknown.
- `change-launch`: the skill is renamed `implement-on-archon`, and it also starts a maintenance run from an issue URL, `#N` or text, settles the issue's identity before it launches, holds one open run per issue, and reports a triage stop.
- `pack-settings-and-run-files`: the run files list gains the work item file and the triage result.

## High-Level Approach

- **A new workflow folder in the pack**, with the same layout as the others. `codagent-implement-maintenance` has its own setup and triage blocks in front. After them it includes the blocks the current workflow includes.
- **Setup differs.** It checks `target` and the forge, then one script reads the issue through the forge and writes the work item file. Later steps read only that file and never run a tracker client. The forge check lists the capabilities the read needs, so a plugin without them is refused before any agent spends.
- **Triage is one agent node** on the existing reviewer role at the large tier, with a script that checks its result. It reuses that role, so no user's config changes. It writes the change folder, and a script validates and commits it.
- **Shared blocks need little change.** They already read a committed change folder. The changes are the definition check, the archive step, the acceptance floor, and the feedback rule above. The existing workflow's inputs and behavior do not change, and its fixtures must still pass.
- **A stop is a run outcome**, needs attention with a reason, and the item is free for a new run.
- **The skill** chooses the workflow by whether it was given a change name or an issue or text. Whether that is one skill or two is a design choice, as are the item key, the branch name and the change name triage picks.

## Out of Scope

- Writing a plugin for Jira or any other tracker.
- A new define flow, or specs for maintenance work. Define keeps refusing a change with no behavior to specify.
- Pausing at triage, resuming a stopped run, or posting the stop question back to the issue.
- Picking up issues or upgrades automatically, and posting status back to the issue.
- New features, work that needs a product or design decision or a spec change, large migrations or rewrites, work on production data, infrastructure or secrets, and work with no way to verify it. Triage stops on these.
- Instructions per type of change.
- Changes to the existing `codagent-implement-change` workflow's behavior.
- Creating or editing specs, and running `openspec init`. The workflow adds only its own change folder.

## Impact

- Pack code under `factory-workflows/archon/.archon/workflows/codagent/`:
  - a new `implement-maintenance/` workflow with its fixtures;
  - new setup and triage blocks and scripts, with bun tests;
  - the definition check in `.shared/lib/planning.ts`, the archive step, the checklist, acceptance and feedback commands, and `tests/live-trial.ts`;
  - `.pack/pack.yaml` only if a setting is added.
- The launch skill: its folder under `human-workflows/archon/plugin/skills/` is renamed `implement-on-archon/`. Every file that names the skill uses the new name only, with no mention of an earlier name. That reaches `.shared/lib/review-pages.ts`, which names the skill in the description and builds the description's issue link, both plugin manifests, `human-workflows/archon/README.md` and `AGENTS.md`, `docs/quickstart.md`, `docs/development.md`, `docs/implementing-a-change.md` and the repository's root `AGENTS.md`. The plugin must be reinstalled for the new name. Archived changes stay as they are. The workspace `AGENTS.md` outside this repository also names the skill, and the person updates it.
- Docs: `docs/implementing-a-change.md`, `docs/roles-and-settings.md`, `docs/workflow-reference.md`, `docs/glossary.md`, `docs/setup.md` and `factory-workflows/archon/AGENTS.md`.
- A repository needs no OpenSpec setup. It does need the `openspec` command the pack already uses.
- Users need Archon's forge plugin for their tracker to read an issue, its comments and a web URL. Archon releases up to v0.14.0 lack the web URL read, and the fork has it. The setup check refuses a run before any agent spends when the plugin does not.
- Triage and the implementors run on the person's machine with no sandbox, like every pack agent, and now read text that others may have written. Setup docs say to inspect public issues before launching.
