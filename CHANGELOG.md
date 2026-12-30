# agent-workflows

## 0.3.0

This release needs the Codagent fork of Archon `0.20.2+codagent.1` or later, whose commands changed. Before you update Archon, back up `~/.archon`, and finish or abandon paused runs. Then update the plugins and the pack, and run `codagent:setup`, which finds the older Archon and offers the upgrade.

The define plugin's `define` skill is now `define-full-spec`. Update any saved commands that use the old name; changes in progress resume under the new one.

### Minor Changes

- [#134](https://github.com/Codagent-AI/agent-workflows/pull/134) A test plan can now set how many live runs automated steps and acceptance may make, fixes rerun the checks they affect instead of leaving them to a recheck after acceptance, and problems in the review page's ranking or in feedback responses are repaired without discarding the usable results.
- [#151](https://github.com/Codagent-AI/agent-workflows/pull/151) New `plan-quick-change` skill takes a behavior change from request to an Archon run with few questions. It still runs both crosschecks, and the documents and implementation land in one pull request.
- [#152](https://github.com/Codagent-AI/agent-workflows/pull/152) New `review-change` skill reviews a waiting run in conversation: it gives a second opinion on each item and sends your feedback or merge answer. `implement-on-archon` now stops at an unanswered review page and follows the run again once you answer, and its `wait-run.sh` no longer takes `--answer` or `--pause`.
- [#155](https://github.com/Codagent-AI/agent-workflows/pull/155) A test plan can list required checks. Acceptance carries them out by the plan's method, repeats them when a later change affects them, and the review page shows any that were missed or inconclusive.
- [#156](https://github.com/Codagent-AI/agent-workflows/pull/156) When a define step asks you to choose, the recommended option comes first and the others say whether they are simpler or more complex, with the rough difference in effort.
- [#162](https://github.com/Codagent-AI/agent-workflows/pull/162) You can hand a step-by-step define over to the agent at any step. It keeps your approvals and decisions and carries the change through to launch.
- [#176](https://github.com/Codagent-AI/agent-workflows/pull/176) `plan-quick-change` shows you the reviewed proposal and waits for your confirmation before it writes the rest and launches.
- [#178](https://github.com/Codagent-AI/agent-workflows/pull/178) The `define` skill is now `define-full-spec`; the old name is gone. When you approve a proposal, you can also switch between the step-by-step and quick modes.

### Patch Changes

- [#133](https://github.com/Codagent-AI/agent-workflows/pull/133) A run's pull request targets the base branch Archon resolves, from `--base` or the repository's `worktree.baseBranch`, instead of always the default branch, and `implement-on-archon` asks for the target when it isn't clear.
- [#138](https://github.com/Codagent-AI/agent-workflows/pull/138) The `implement-on-archon` skill and the docs use the fork's 0.20 command forms, such as `workflow run --workflow --project` and `workflow try --source`, and setup's minimum Archon is `0.20.2+codagent.1`.
- [#141](https://github.com/Codagent-AI/agent-workflows/pull/141) Crosscheck's Claude and Codex reviewers run your installed CLIs instead of the copies bundled with the acpx adapters, so an alias such as `opus` follows the CLI you have. `CLAUDE_CODE_EXECUTABLE` and `CODEX_PATH` choose a different one.
- [#145](https://github.com/Codagent-AI/agent-workflows/pull/145) The review page lists a factory problem only when the mistake still has a concrete cost, live-run attempts confirmed to have had no outside effect no longer use up the allowance, and acceptance asks only for retests the next round can run.
- [#150](https://github.com/Codagent-AI/agent-workflows/pull/150) The pack runs with `@lead` on Codex. In 0.2.0, the review page step's output format made Archon refuse to start any run with that binding.
- [#159](https://github.com/Codagent-AI/agent-workflows/pull/159) The acceptance tester reads documents and diffs in full, fetching anything a tool reply cut off, before it reports a reading check as done.
- [#161](https://github.com/Codagent-AI/agent-workflows/pull/161) Implementation no longer waits on pull request CI that hasn't started, and findings written in the body of a pull request review are now handled along with review threads.
- [#163](https://github.com/Codagent-AI/agent-workflows/pull/163) The repository gains a scheduled maintenance skill for the maintainer's Mac. Nothing changes for installed plugins or the pack.
- [#165](https://github.com/Codagent-AI/agent-workflows/pull/165) Dependencies are updated, including a Hono security fix (GHSA-fchq-xxfc-3c5m) in the define plugin's server.
- [#166](https://github.com/Codagent-AI/agent-workflows/pull/166) Checks that run a separate agent start in a fresh session, are judged from that session's own record, and are retried once when the method was at fault.
- [#168](https://github.com/Codagent-AI/agent-workflows/pull/168) `review-change` puts its own recommendation first, shows the factory's, and says which alternatives are simpler or more complex.
- [#169](https://github.com/Codagent-AI/agent-workflows/pull/169) Scheduled maintenance ignores unrelated JSON files in its archive folder.
- [#171](https://github.com/Codagent-AI/agent-workflows/pull/171) Pull request descriptions and review pages show the archived path of an OpenSpec change once it has been archived.
- [#175](https://github.com/Codagent-AI/agent-workflows/pull/175) `review-change` sends your answer as soon as your decisions settle it, without a separate final approval. Merging still needs your consent.
- [#177](https://github.com/Codagent-AI/agent-workflows/pull/177) Acceptance no longer repeats a round because a pull request has no CI checks or the tester left its handoff unfinished; an unfinished handoff is completed in the same session.

## 0.2.0

This release needs the Codagent fork of Archon `0.19.0+codagent.1` or later, whose run commands changed. Before you update Archon, finish or abandon paused runs, and failed runs you mean to resume, as the fork's [release notes](https://github.com/Codagent-AI/Archon/releases/tag/v0.19.0%2Bcodagent.1) say. Then update the plugins and run `codagent:setup`, which finds the older Archon and offers the upgrade.

### Minor Changes

- [#111](https://github.com/Codagent-AI/agent-workflows/pull/111) After the approach review, `define` offers to start implementing the change on Archon in the same session, on a new branch or the current feature branch. **Write and stop** keeps the definition-only flow.
- [#115](https://github.com/Codagent-AI/agent-workflows/pull/115) The proposal crosscheck asks whether the approach will achieve what the change is for and whether it is the simplest one that would, and a proposal's Why now states the outcome, its cause and why earlier attempts fell short.

### Patch Changes

- [#116](https://github.com/Codagent-AI/agent-workflows/pull/116) The review page carries items between rounds from saved answers and checked responses, so editing a decision or dispute log no longer brings an answered item back, and its options and evidence say more plainly what each choice does and what was shown.
- [#125](https://github.com/Codagent-AI/agent-workflows/pull/125) Factory issues filed from the review page, which are public, leave out the run's repository, pull request and product, and link the pull request only for runs on agent-workflows itself.
- [#126](https://github.com/Codagent-AI/agent-workflows/pull/126) The pack, the `implement-on-archon` skill and the docs use the fork's 0.19 command forms (`answer --ref`, and `resume`, `cancel` and `abandon` with `--run`), and setup's minimum Archon is `0.19.0+codagent.1`.

## 0.1.0

The first preview release of Agent Workflows. You define a change with an agent. A software factory builds and tests it on your own machine, then hands back a pull request. You accept it from a review page: answer its questions, then send feedback for another round or merge.

- **Define:** the `define-openspec-change` plugin writes the OpenSpec change one step at a time, with a review from another vendor's agent.
- **Build:** the Codagent pack runs on the Codagent fork of Archon. It implements, reviews and tests the change, and opens a pull request with the key decisions and results highlighted.
- **Accept:** the review page lists what needs your call, ranked. It's experimental: expect it to change more than the rest.

It works on Claude Code and Codex, on macOS and Linux. The `codagent` plugin's setup skill checks what you need and installs what it can. To start, follow the [Quickstart](https://codagent.dev/docs/agent-workflows/quickstart). As a preview, expect breaking changes before 1.0, such as workflow names and settings files.

### Patch Changes

- [#103](https://github.com/Codagent-AI/agent-workflows/pull/103) `codagent:setup` writes the approved role bindings as one chained command, so the writes no longer run at once and drop each other's bindings or leave Archon's `config.yaml` broken.
- [#105](https://github.com/Codagent-AI/agent-workflows/pull/105) `codagent:setup` accepts a Claude Code token from `claude setup-token`: it offers putting the token in Claude's user settings file as a second way to sign in, and tells token users when the crosscheck's Claude reviewer also needs `ACPX_CLAUDE_INCLUDE_USER_SETTINGS`.
- [#108](https://github.com/Codagent-AI/agent-workflows/pull/108) `codagent:setup` flags the retired Agent Skills plugin under its usual id, `codagent@codagent`, as well as `codagent@agent-skills`, with the matching remove command.
- [#109](https://github.com/Codagent-AI/agent-workflows/pull/109) The fork page links the upstream pull requests for running script steps on the binary's own Bun and for finding Codex in `~/.local/bin` and on `PATH`.

## 0.0.5

### Minor Changes

- [#97](https://github.com/Codagent-AI/agent-workflows/pull/97) The acceptance tester runs each command it cites through a recorder that saves the command's full output, exit status and revision, and the review page leaves out command evidence that was not recorded or whose output changed after recording.
- [#98](https://github.com/Codagent-AI/agent-workflows/pull/98) `codagent:setup` binds the four Archon workflow roles to a model it recommends from the installed Claude Code and Codex CLIs, as a second part of its plan with its own approval, and `implement-on-archon` stops before launch when a role is unbound.

### Patch Changes

- [#93](https://github.com/Codagent-AI/agent-workflows/pull/93) The README and the introduction link the Quickstart near the top.
- [#95](https://github.com/Codagent-AI/agent-workflows/pull/95) A `setup-trial` skill, for developing this repository, runs `codagent:setup` on Claude Code or Codex in a fresh Ubuntu container and, with `--workflow`, builds a change on a fixture repository.
- [#99](https://github.com/Codagent-AI/agent-workflows/pull/99) The fork page lists the fork's lookup of Codex in `~/.local/bin` and on `PATH`.
- [#100](https://github.com/Codagent-AI/agent-workflows/pull/100) The setup trial covers the two-part plan and the role bindings, and its workflow cleanup no longer closes a pull request a run could still act on.

## 0.0.4

### Patch Changes

- [#94](https://github.com/Codagent-AI/agent-workflows/pull/94) Setup shows its plan as one table that says what each item is, why Codagent needs it and how it is installed, and leaves out what needs no action. It installs npm tools from the public npm registry, so a company registry behind a VPN no longer hangs them, and a slow Codex plugin list no longer holds up setup from Claude Code.

## 0.0.3

### Minor Changes

- [#91](https://github.com/Codagent-AI/agent-workflows/pull/91) New `codagent` plugin for Claude Code and Codex: its `setup` skill checks the machine, shows one plan for approval, installs and configures what Codagent needs (Node, OpenSpec, acpx, the Codagent Archon release 0.18.0+codagent.1 or later, the pack, the companion plugins and the crosscheck reviewer), and reports whether you are ready. `codagent-archon` adds a `serve` skill that checks, reuses or starts the Archon server for review pages.

### Patch Changes

- [#75](https://github.com/Codagent-AI/agent-workflows/pull/75) The docs mark the review page as experimental and give the Archon commands that answer a review wait from the CLI.

## 0.0.2

### Minor Changes

- [#80](https://github.com/Codagent-AI/agent-workflows/pull/80) The Codagent pack is an Archon plugin now: install it from the release tag with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v0.0.2`.

### Patch Changes

- [#81](https://github.com/Codagent-AI/agent-workflows/pull/81) Acceptance and finalization reports list skipped CI jobs under their own Skipped Checks heading, not under Passing Checks.
- [#84](https://github.com/Codagent-AI/agent-workflows/pull/84) The fork page says why the pack needs the fork's embedded Bun and that the change is planned upstream.
- [#86](https://github.com/Codagent-AI/agent-workflows/pull/86) The fork page lists the embedded Bun and the fork's own releases as merged fork changes.

## 0.0.1

### Minor Changes

- First release. One version covers the whole repository.
- `define-openspec-change`, a Claude Code and Codex plugin that defines an OpenSpec change step by step in your own session: proposal, specs, design, test plan, and approach review, with a cross-vendor review. It ships a bundled MCP server that runs on Node.js 22 or later.
- `codagent-archon`, a Claude Code and Codex plugin that implements an approved OpenSpec change with the Codagent pack on Archon and follows the run to the end.
- The Codagent pack of factory workflows for the Archon engine. Install it from the release's git tag.
- The repository root is a plugin marketplace for Claude Code and Codex.
