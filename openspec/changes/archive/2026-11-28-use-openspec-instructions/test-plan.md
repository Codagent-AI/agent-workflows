## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional
integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only
obligations.

This change is for the define-openspec-change plugin in `human-workflows/openspec/`. Paths below are relative to that folder.

The plugin has one automated layer: the node tests in `server/test/*.test.ts`, run by `npm run check` in `server/` and by the CI `openspec` job. They start real subprocesses through fake CLIs on `PATH`, built in `server/test/helpers.ts`, and real git repositories in temporary folders.

- This change teaches the fake `openspec` two more commands:
  - `instructions <artifact> --change <name> --json`, which prints JSON set by the test;
  - `--version`, which prints `FAKE_OPENSPEC_VERSION`, or 1.17.0 when that is unset.
- `FAKE_*` switches make `instructions` exit non-zero, print text that is not JSON, leave out the instruction, the template or the planning root, or carry context and rules. Another switch makes `--version` fail.
- The fake already logs every call's arguments.
- New tests go in a new file, `server/test/guidance.test.ts`, which the same `npm run check` runs. Finish tests go in `server/test/finish.test.ts`, and the bundle test in `server/test/bundle.test.ts`.
- CI has no real `openspec`. The real OpenSpec 1.17 contract is checked in the acceptance pass.

Each risk goes to the cheapest layer that catches it:

- **Unit tests:** parsing the guidance JSON, rendering and escaping the block, version comparison, and the placeholder map.
- **Integration tests:** the `openspec` subprocess, the state file, and loading files from a plugin root, below.
- **E2E-1:** the bundled server over stdio.
- **The acceptance pass:** the real OpenSpec CLI and a live Claude Code session.

No test checks the wording of a step file, the `every_step` text, the notes inside the tags, or the `define` skill's frontmatter. They are static content.

## Integration Tests

### INTEG-1: Each step carries OpenSpec's guidance, in its tags and in order
- Covers: define-step-sequencing "Artifact steps carry OpenSpec's guidance", "Artifact steps carry the project's rules", "Every step carries the project's context", "Shared step text is written once and added to each step".
- Boundary: the server running `openspec instructions` as a subprocess, parsing its output, and building the step's text.
- Setup: a temporary git repository with the fake `openspec`. The fake's `instructions` output holds a distinct marker string for the context, each rule, the instruction, the template and the planning root. The template holds a `</template>` line. Variants with no context, no rules, and no planning root.
- Action: start a define and complete each step through approach-review, with the artifacts written between calls.
- Assertions:
  - the proposal, specs and design steps each hold their own artifact's markers, inside `<openspec_guidance>` and its `<project_context>`, `<rules>`, `<planning_root>`, `<instruction>` and `<template>` tags, in that order;
  - the block comes after the `every_step` text and before the instruction to call `next_step`, each once;
  - the `</template>` inside the template is escaped, and the block's own `</template>` appears once;
  - a `{{change_name}}` inside the fake's instruction is left as it is;
  - a null context or null rules are treated as absent;
  - the test-plan and approach-review steps hold only the context, and the fake's log shows `instructions proposal` for them;
  - each variant leaves out the part it lacks, and a context-free test-plan step has no block;
  - the log shows one `instructions` call per returned step, each with `--change <name> --json`.
- Execution: `server/test/guidance.test.ts`, `npm run check`, CI `openspec` job.

### INTEG-2: A failed fetch refuses and loses nothing
- Covers: define-step-sequencing "A failed guidance fetch refuses the call", "A failed guidance fetch loses nothing", "Start creates the change folder".
- Boundary: the `openspec instructions` subprocess failing, and the state file on disk.
- Setup: the fake's `instructions` switched to each failure in turn: a non-zero exit, text that is not JSON, JSON the schema rejects (such as `rules` as a string), JSON with no instruction, and JSON with no template.
- Action:
  - start a new define with the switch on;
  - complete the proposal step with the switch on;
  - resume a define at design with the switch on;
  - in each case, turn the switch off and make the same call again.
- Assertions:
  - each failing call is refused, with the fake's output in the result, and none is an internal error;
  - on advance and resume, the state file's bytes are the same as before the call;
  - on a new define, the change folder and state file exist with the proposal step current;
  - after the switch is off, the retried advance returns the specs step with the proposal's completion time recorded once;
  - the retried start returns the proposal step as a resume;
  - the retried resume returns the design step;
  - no step is skipped or repeated in the state file.
- Execution: `server/test/guidance.test.ts`, `npm run check`, CI `openspec` job.

### INTEG-3: Start and resume check the OpenSpec version
- Covers: define-step-sequencing "Start and resume check the OpenSpec version"; crosscheck-review "Start refuses without a usable crosscheck" (unchanged).
- Boundary: the server running `openspec --version` from `PATH`, and the cache of a passing check.
- Setup: the fake's `--version` reporting `1.16.0`, `1.17.0-beta.1`, `2.2.0` and `not a version`, and switched to fail. `openspec` left off `PATH` with `pathWithout`. A define in progress for the resume cases.
- Action: `next_step` with `start: true` for a new name and for the define in progress, at each setting, in one server. Then `next_step` without `start`.
- Assertions:
  - `1.16.0`, `1.17.0-beta.1`, the unreadable output, the failing command and the missing `openspec` are each refused;
  - a refused new start leaves no change folder, and a refused resume leaves the state file's bytes unchanged;
  - every refusal names 1.17, and the refusals for a reported version also hold that version;
  - `2.2.0` and `1.17.0` pass;
  - after a refusal, putting `1.17.0` on `PATH` lets the next start pass without restarting the server;
  - after a pass, the log shows no further `--version` call, even when the fake is switched to `1.16.0`;
  - a call without `start` makes no `--version` call;
  - the existing acpx version test passes unchanged.
- Execution: `server/test/guidance.test.ts`, `npm run check`, CI `openspec` job.

### INTEG-4: The specs step and finish validate in strict mode
- Covers: define-step-sequencing "The specs step also passes strict validation"; define-finish "The change is validated before it is committed", "A pull request is opened after the push".
- Boundary: the server running `openspec validate` as a subprocess, and `gh` on a feature branch.
- Setup: the fake `openspec` with `FAKE_OPENSPEC_VALIDATE_FAIL`, and the fake `gh`. A define at the specs step with and without a spec file. A define at approach-review on a feature branch with a remote.
- Action: complete the specs step with no spec file, with a spec file and failing validation, and with both passing. Finish the second define.
- Assertions:
  - with no spec file, the call is refused naming the missing file, and the log shows no `validate` call;
  - with failing validation, the log shows `validate --type change <name> --strict --no-interactive`, the result holds the fake's output, and the state file's bytes are unchanged;
  - with both passing, the design step is returned;
  - at finish, the `validate` call has `--strict`, and the pull request body holds `openspec validate --type change <name> --strict`.
- Execution: specs cases in `server/test/guidance.test.ts`; finish case in `server/test/finish.test.ts`; `npm run check`, CI `openspec` job.

### INTEG-5: A step placeholder brings the step file's text into the step
- Covers: define-step-sequencing "Step prompts have their placeholders filled", "The workflow file is checked at startup"; plugin-packaging "Step files are bundled", "The plugin folder is self-contained".
- Boundary: loading `workflow.yaml`, `reviews/` and `steps/` from a plugin root, and `next_step` building the step's text.
- Setup: a temporary plugin root with a workflow whose first step uses `{{review:sample.md}}` and has a `steps/<id>.md`, with both files written by the test, and a second step with no step file. A `steps/` file named after no step, and a step file that is a symlink to a file outside `steps/`. The shipped `plugin/` folder.
- Action: load each workflow, and return the step.
- Assertions:
  - the returned text holds the whole review file in place of its placeholder and the whole step file after the prompt, and the step with no step file has none;
  - each bad workflow stops loading with a message naming the file and the problem;
  - the shipped workflow loads, and every step file and review file it names exists;
  - the shipped `skills/` folder has no `propose`, `spec`, `design` or `test-plan` folder.
- Execution: `server/test/guidance.test.ts`, `npm run check`, CI `openspec` job.

## End-to-End Tests

### E2E-1: The bundled server returns a step with its guidance over stdio
- Covers: define-step-sequencing "Artifact steps carry OpenSpec's guidance" through the public tool; plugin-packaging "The server is one committed bundle".
- Surface: the committed `plugin/server.mjs`, started over MCP stdio.
- Setup: a temporary git repository; a temporary `HOME` with a crosscheck config; the fake `openspec`, `acpx` and CLIs on `PATH`, with marker strings in the fake's `instructions` output.
- Journey: call `next_step` with a new change name and `start: true`.
- Assertions: the result is not an error, and holds the fake's instruction and template markers inside `<openspec_guidance>`.
- Execution: `server/test/bundle.test.ts`, `npm run check`, CI `openspec` job.

## Acceptance Testing Envelope

- Environments and sandboxes:
  - Paul's Mac. Throwaway git repositories made with `mktemp`, with no remote.
  - The bundled server from the implementation branch, run over stdio, against the real OpenSpec 1.17.0 on `PATH`.
  - A 2.x release and a pre-1.17 release of `@fission-ai/openspec`, installed into a temporary npm prefix and put first on `PATH` for single runs.
- Credentials and secrets: Claude Code is logged in on the Mac with Paul's subscription. Nothing else is needed. Never print a token or a credential file.
- Authorized effects:
  - `npm install --prefix <temp folder>` of OpenSpec releases. Delete the folder afterwards.
  - A few short live `claude -p` sessions on Paul's subscription, one at a time, in a throwaway repository, with the branch's plugin loaded through `--plugin-dir` for that session only. They check that:
    - asking the agent to define a new change, without typing the command, starts the `define` skill;
    - no `propose`, `spec`, `design` or `test-plan` skill is offered to the agent;
    - the proposal step arrives with its `<openspec_guidance>` block.

    Each session stops before any crosscheck, so no acpx reviewer is launched.
  - Defines in throwaway repositories, finished only on their default branch.
- Off limits:
  - the global `openspec` install, and upgrading or downgrading it;
  - this repository's `openspec/` folder and its main specs;
  - Paul's installed plugins, `~/.agent-workflows/config.yaml`, and the Claude Code and Codex configs;
  - pushing, opening pull requests, and live Codex sessions.

  Run one headless session at a time, since the Mac has 16 GB of memory.
- Permitted substitutes:
  - If no 2.x release of `@fission-ai/openspec` is on npm, skip the 2.x run and report it. The fake covers 2.x version parsing.
  - Codex is checked without a live session, since its side of `define` does not change. Check that:
    - `plugin/.codex-plugin/plugin.json` points `skills` at `./skills/`;
    - `skills/define/` has no `agents/openai.yaml` that turns off implicit invocation;
    - `skills/` has none of the four step skill folders.

    The live `claude -p` sessions cover an agent starting a define at run time.
- Known risk areas:
  - building the text before saving state, which is where a define could get stuck or skip a step;
  - the context-only path for the test-plan and approach-review steps;
  - places where OpenSpec's text conflicts with the step's process, such as writing each spec as soon as it is drafted, or editing a main spec's Purpose directly. The standing rule and the fixed rules are meant to settle these;
  - strict validation with the real CLI. An over-long ADDED requirement fails at the specs step, while an over-long MODIFIED requirement kept whole passes, since OpenSpec checks the length only for ADDED requirements;
  - the refactors of the review placeholder loader and the acpx version check, which must behave as before;
  - the prompt growing to about 12 KB at the specs step.

## Human-Only Testing

None.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| define-step-sequencing: Artifact steps carry OpenSpec's guidance | INTEG-1 | E2E-1 | — |
| define-step-sequencing: Artifact steps carry the project's rules | INTEG-1 | — | — |
| define-step-sequencing: Every step carries the project's context | INTEG-1 | — | — |
| define-step-sequencing: Shared step text is written once and added to each step | INTEG-1 | — | — |
| define-step-sequencing: A failed guidance fetch refuses the call | INTEG-2 | — | — |
| define-step-sequencing: A failed guidance fetch loses nothing | INTEG-2 | — | — |
| define-step-sequencing: Start and resume check the OpenSpec version | INTEG-3 | — | — |
| define-step-sequencing: The specs step also passes strict validation | INTEG-4 | — | — |
| define-step-sequencing: Step prompts have their placeholders filled | INTEG-5 | — | — |
| define-step-sequencing: The workflow file is checked at startup | INTEG-5 | — | — |
| define-finish: The change is validated before it is committed | INTEG-4 | — | — |
| define-finish: A pull request is opened after the push | INTEG-4 | — | — |
| plugin-packaging: Step files are bundled | INTEG-5 | — | — |
| plugin-packaging: The plugin folder is self-contained | INTEG-5 | — | — |
| plugin-packaging: The server is one committed bundle | — | E2E-1 | — |
