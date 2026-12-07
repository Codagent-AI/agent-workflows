## Why

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`.

The plugin writes OpenSpec artifacts. But its propose, spec and design skills carry their own copies of OpenSpec's format rules and templates, and the copies have fallen behind OpenSpec 1.17:

- The spec skill never says that a new capability's spec opens with `## Purpose`. Archive fills a missing Purpose with a placeholder. Two main specs, `openspec/specs/review-page/spec.md` and `openspec/specs/review-response/spec.md`, still hold it.
- The spec skill does not mention the 500-character limit on a requirement's description. The finish step validates without `--strict`, so an over-long new requirement passes with only a warning.
- No step passes on the `context` and `rules` in the project's `openspec/config.yaml`. That is how OpenSpec lets a project steer its artifacts. This repository's context never reaches the define agent through OpenSpec.

OpenSpec serves all of this from `openspec instructions <artifact> --change <name> --json`: the artifact's instruction, its template, and the project's context and rules. OpenSpec documents that output as part of its agent contract. If the plugin uses it, each OpenSpec release improves the plugin's guidance with no text to copy.

The step skills have a second problem. Their descriptions carry trigger phrases, so an agent can start one on its own, outside a define. Once their format sections go, a skill started that way would write with no format guidance at all. Meanwhile the `define` skill, the one entry point a person should be able to reach by asking, is the one agents cannot start.

## What Changes

**OpenSpec's guidance in the steps**

- The proposal, specs and design steps carry OpenSpec's instruction and template for their artifact, its rules when the project sets any, and the planning root that the instruction refers to. The plugin fetches them when `next_step` returns the step.
- Every step carries the project's context. The test-plan and approach-review steps are not OpenSpec artifacts, so they take the context from the proposal artifact's output.
- One standing rule settles conflicts. OpenSpec's guidance governs an artifact's format. The step and its step file govern the process: when to ask, when to write, which sections, and which artifacts.
- Fixed rules sit beside it, for limits the plugin's code enforces. Every change has at least one spec, and a define never sets `skip_specs`. Each capability is one folder under `specs/`, since OpenSpec's instructions give nested paths as an example. A define writes no `tasks.md` and always writes `design.md`. Every edit stays in the change folder.
- When a change has no behavior to spec, the proposal step tells the user that define cannot carry it. It does not set `skip_specs` or invent a requirement.
- When fetching the guidance fails, with a non-zero exit or output that is not JSON, `next_step` refuses and shows the output. Nothing is lost. The same call, made again, carries on from where it stopped.
- When a define starts or resumes, the plugin checks the OpenSpec version. It refuses below 1.17 and says how to upgrade. It does not block newer versions.

**Validation**

- When the specs step completes, `next_step` also runs `openspec validate --type change <name> --strict` and refuses if it fails.
- The finish step validates in strict mode too. The pull request description names the command it ran.

**Step files instead of step skills**

- The propose, spec, design and test-plan skills stop being skills. Each becomes a step file that the plugin puts into its step's prompt, the way it already puts in the review instructions. No agent can start them on their own.
- They keep only the plugin's process: the go/no-go evaluation, the spec interview, the design brainstorm and the test plan. Their copied format and template sections go.
- They keep what is the plugin's own. The proposal adds High-Level Approach and Out of Scope to OpenSpec's template, and the design adds Approach. The specs step file keeps its rule against scenarios about file contents, configuration structure or skill text.
- The proposal's Technical Approach section becomes High-Level Approach. It says which parts of the system change, how they fit together, and the key decisions. Implementation details wait for design.
- The proposal's step file always has the proposal written in the change folder. Its default path outside the repository goes.
- The `ask-questions` and `setup` skills stay skills.

**Starting a define**

- An agent can start the `define` skill when the user asks it to define a change, on Claude Code as on Codex.
- The `crosscheck` skill stays one that only the user starts.

**Docs**

- `docs/defining-a-change.md` says that a defined change has no `tasks.md`, so OpenSpec's own apply reports it as blocked, and that the Archon pack implements it instead. It also covers strict validation at the specs step and at finish, the agent being able to start a define, and the step skills no longer being skills.
- `docs/troubleshooting.md` lists the OpenSpec version refusal, and no longer says that only the user can start a define on Claude Code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `define-step-sequencing`: each step's prompt carries its step file, OpenSpec's guidance and the project's context, with the precedence and fixed rules. A failed fetch refuses without losing the step. Start and resume check the OpenSpec version. The specs step's check adds strict validation.
- `define-finish`: the finish step validates in strict mode, and the pull request description names that command.
- `plugin-packaging`: the plugin no longer ships the four step skills. An agent can start the `define` skill.

## High-Level Approach

- The plugin's tool server already runs the `openspec` CLI to create the change, to check each step, and to validate at finish. When `next_step` returns a step, the server now builds the step's prompt from its parts: the step's own prompt, its step file, OpenSpec's guidance for its artifact, and the rules that settle conflicts. The agent makes no extra tool call and loads no skill for a step.
- The step file goes into the prompt the same way the review instructions already do.
- Strict validation joins the existing `openspec status` check at the specs step. The version check works like the plugin's existing acpx check.
- The plugin keeps supporting OpenSpec 1.17 and 2.x. Both return the same fields.

## Out of Scope

- A custom OpenSpec schema for the plugin's artifact set, with a test plan and no tasks. A schema cannot extend `spec-driven`, so it would copy OpenSpec's instructions and bring back the drift this change removes.
- Support for `skip_specs`. The Archon pack also requires a spec, so this needs a change to the pack too.
- Nested capability paths, such as `identity/user-auth`. The plugin's specs check and the Archon pack's planning check both look only one folder deep. Supporting them means changing the pack too.
- Fixing the existing main specs that fail strict validation, including the two placeholder Purposes.
- Recording the OpenSpec version in the state file.
- OpenSpec's tasks, its apply, and the skills `openspec init` generates.

## Impact

- `human-workflows/openspec/server/src`: building step prompts, the step checks, start and resume, and the finish step. Tests go in a new `human-workflows/openspec/server/test/guidance.test.ts`, since `define.test.ts` is near Biome's 500-line limit, and in the existing finish and bundle tests. Also, `human-workflows/openspec/plugin/server.mjs` is rebuilt.
- `human-workflows/openspec/plugin/`: the four step skills become step files, the `define` skill's frontmatter changes, `reviews/proposal-review.md` stops naming the propose skill, and `workflow.yaml` and `PROVENANCE.md` follow the moved files.
- `human-workflows/openspec/AGENTS.md`, whose layout and rules name the step skills, `human-workflows/openspec/README.md`, `docs/defining-a-change.md`, and `docs/troubleshooting.md`.
- Step prompts grow. OpenSpec's specs instruction alone is about 7 KB, and each step also carries its step file.
- A define can now stop at the specs step or at finish on a problem that used to be a warning, such as a new requirement over 500 characters. The agent fixes it with the user, as with any other refusal.
- An agent may start a define when the user asks for one, without the user typing the command.
