## Context

This change is for the define-openspec-change plugin, in `human-workflows/openspec/`. See `proposal.md` for why.

The plugin's tool server, in `human-workflows/openspec/server/src`, already runs the `openspec` CLI. `define.ts` runs `openspec new change` when a define starts. `checks.ts` runs `openspec status --change <name> --json` to check each step. `finish.ts` runs `openspec validate --type change <name> --no-interactive` before it commits.

`steps.ts` builds each step's text. `renderStep` adds the framing (the step number, "announce that you are starting this step", and the instruction to call `next_step`) around `stepBody`. `stepBody` is the step's own prompt from `plugin/workflow.yaml`, then the `every_step` text, with `{{change_name}}` and each `{{review:<file>}}` filled in. `loadReviewText` reads each review file from `plugin/reviews/` at startup.

Today the state is saved before the next step's text is built. `advance` writes `current_step` and then renders. `resumeDefine` records the resume and then renders. Rendering does no I/O, so nothing can fail after the write. That changes once rendering needs `openspec instructions`.

The steps today tell the agent to load the `propose`, `spec`, `design` and `test-plan` skills in `plugin/skills/`. `acpx-version.ts` holds the acpx version check. Its `AcpxVersion` class probes `acpx --version` once per server and caches only a pass.

The server's tests are in `human-workflows/openspec/server/test/`. `helpers.ts` puts a fake `openspec` script first on `PATH`. `define.test.ts` is at 492 lines, and Biome's limit for a test file is 500. Biome also limits source files to 300 lines, functions to 50 lines, cognitive complexity to 10 and parameters to 4. jscpd fails on any repeated block of 50 tokens or more.

## Goals / Non-Goals

**Goals:**
- Build each step's text from the step prompt, its step file, the shared text, and OpenSpec's guidance for the step, with no extra tool call.
- Never leave a define stuck or with a step skipped when `openspec instructions` fails.
- Check the OpenSpec version on start and resume with the code the acpx check already uses.
- Validate strictly at the specs step and at finish with one helper.
- Mark the guidance block with XML tags, so it cannot be mistaken for the plugin's own instructions.

**Non-Goals:**
- Everything listed under Out of Scope in `proposal.md`.
- Tests of the wording of step files, `every_step`, or the notes inside the tags. They are static content.

## Approach

### The text of a step

`next_step` returns the parts of a step's text in this order, separated by blank lines:

1. The framing line or lines for the mode (new, continue, or resume), as today.
2. "Before doing anything else, announce that you are starting this step."
3. The step's own prompt from `workflow.yaml`, with its step file filled in.
4. The `every_step` text.
5. The `<openspec_guidance>` block, when the step has one.
6. The instruction to call `next_step`, as today.

For the specs step of a change named `add-dark-mode`, parts 3 to 5 look like this, shortened:

```
Help the user write the specifications for OpenSpec change "add-dark-mode", under `openspec/changes/add-dark-mode/specs/`. Follow this process:

<step_file>
...the text of plugin/steps/specs.md...
</step_file>

...the every_step text...

<openspec_guidance command="openspec instructions specs --change add-dark-mode --json">
<project_context>
Background for you. Do not copy it into the artifact.

...context...
</project_context>
<rules>
Constraints for you to follow. Do not copy them into the artifact.

- ...rule...
</rules>
<planning_root>
The value of planningHome.root, which the instruction refers to: /abs/path/to/repo
</planning_root>
<instruction>
...instruction...
</instruction>
<template>
...template...
</template>
</openspec_guidance>
```

### The guidance module

A new `server/src/guidance.ts` fetches and renders the guidance.

- **Which artifact.** `checks.ts` exports a lookup over `STEP_ARTIFACTS` that returns a step's `openspecArtifact`. The proposal, specs and design steps fetch their own artifact. The test-plan and approach-review steps have none, so they fetch `proposal` and use only its context.
- **The fetch.** It runs `openspec instructions <artifact> --change <name> --json` in the repository root, with `run` from `proc.ts`. A zod schema parses the output. The schema lets unknown fields through, so newer OpenSpec output still parses. It reads `instruction`, `template`, `context`, `rules` (an array of strings) and `planningHome.root`. Each of them may be absent or null.
- **Failure.** The fetch fails when the command exits non-zero or cannot start, when its output is not JSON or is JSON the schema rejects, or, for an artifact step, when `instruction` or `template` is missing or blank. It then returns a refusal, never an internal error. The refusal names the command, gives the exit status and the end of its output, and says that nothing was lost and the same call can be made again.
- **Rendering.** A pure function builds the block from the parsed fields, in the order shown above. It leaves out `<project_context>` and `<rules>` when they are empty, and `<planning_root>` when the output has none. A step with no artifact and no context gets no block. Inside each part it escapes any closing tag of the block's own tag names, such as `</template>`, so the content cannot close a tag early. The template goes inside `<template>` with no code fence.

`steps.ts` keeps no I/O. `RenderInput` gains the rendered guidance text. `renderStep` adds it after `stepBody` has filled the placeholders, so placeholder-like text inside OpenSpec's output, such as `{{change_name}}` in a project's context, is left as it is.

### Fetch first, save last

`define.ts` builds the step's text before it saves state, wherever it can:

- **Advancing.** `completeStep` runs the step's checks. Then `advance` fetches the guidance for the next step. If that fails, it returns the refusal without writing the state, so the current step stays current. The same call then runs the checks again and advances. On success it writes the state and returns the text.
- **Resuming.** `resumeDefine` fetches first. It records the resume and writes the state only when the fetch works.
- **A new define.** `createDefine` must run `openspec new change` first, because `openspec instructions --change` needs the change folder. It writes the state right after, as today. Then it fetches. If the fetch fails, the folder and state file stay with the proposal step current. Calling `next_step` with `start: true` again resumes the proposal step.

### The version check

`acpx-version.ts` becomes a general version check, so the version parsing and the caching are not duplicated. One class takes the command, the minimum version, the requirement sentence and the hint. A shared parser compares a `major.minor.patch` version, with an optional prerelease and build, against the minimum. A prerelease of the minimum itself is below it, as today. Every refusal starts with the requirement sentence, including when the command fails or cannot start. For acpx, that adds the sentence to its message for a failed `acpx --version`. The acpx check otherwise behaves as before.

The OpenSpec check uses `openspec --version`, a minimum of 1.17.0, the requirement "define-openspec-change requires OpenSpec 1.17 or later on PATH.", and the hint "Install or upgrade it with `npm install -g @fission-ai/openspec@latest`." It refuses when `openspec` is not on `PATH`, when the command fails, or when its output is not a version. It caches only a pass. It lives on `CrosscheckManager` beside `acpx`, since that object already holds the per-server state `next_step` uses.

In `stepIn`, a call with `start: true` runs the OpenSpec check first, then the acpx check, then `startDefine`. So a refusal comes before anything is created or recorded. A call without `start` runs neither check.

### Strict validation

`checks.ts` gets one helper that runs `openspec validate --type change <name> --strict --no-interactive`.

- The specs entry in `STEP_ARTIFACTS` gets a flag that asks for strict validation. `completeStep` runs the helper only after `missingForSteps` finds nothing missing. When validation fails, the call is refused with the command and the end of its output, up to 4000 characters, and "Fix these with the user, then call next_step again." The state is not written.
- `finish.ts` calls the same helper in `validationRefusal`. Its refusal names the strict command. The pull request body ends with "Validated with `openspec validate --type change <name> --strict`."

### Step files

The four step skills move to `human-workflows/openspec/plugin/steps/`, named by step id: `proposal.md`, `specs.md`, `design.md` and `test-plan.md`. Each loses its skill frontmatter, its title, and its "Do not invoke another lifecycle skill" line. No file in the plugin may name the `propose`, `spec`, `design` or `test-plan` skills afterwards. That includes `plugin/reviews/proposal-review.md`, whose "the propose skill's go/no-go exercise" becomes "the proposal step's go/no-go evaluation". Each step file is the process alone:

- **`proposal.md`** (from `skills/propose/SKILL.md`) keeps the evaluate-then-write process. Its artifact template goes. It says to add two sections to OpenSpec's template, after Capabilities and before Impact:
  - `## High-Level Approach`: which parts of the system change, how they fit together, and the key decisions. No implementation details; those wait for design.
  - `## Out of Scope`: explicit exclusions.

  It drops the default output path outside the repository, since the step prompt names the change folder. It adds: if the change has no behavior to spec, tell the user that define cannot carry it, and do not set `skip_specs` or invent a requirement.
- **`specs.md`** (from `skills/spec/SKILL.md`, as of "Show only new details when approving specs") keeps the interview and approval process. Its "OpenSpec format" section goes, except the rule against scenarios about file contents, configuration structure or skill text. "Write the spec file using the format below" becomes "write the spec file".
- **`design.md`** (from `skills/design/SKILL.md`) keeps the brainstorm and approval process. Its artifact template goes. It says to add `## Approach` after Goals / Non-Goals in OpenSpec's template: components, interfaces, interactions, data flow, and failure behavior.
- **`test-plan.md`** (from `skills/test-plan/SKILL.md`) keeps everything else, its template included, because OpenSpec has no test-plan artifact.

`steps.ts` loads `steps/<id>.md` for each step that has one and adds it after the step's own prompt. Startup refuses a file in `steps/` that is not named after a step, and the realpath check that keeps a review file inside `reviews/` applies to step files too. Placeholders are not filled inside a step file.

### workflow.yaml

Each of the four steps' prompts drops "You MUST use the define-openspec-change:<skill> skill". The server adds the step's file after its prompt:

```
Follow this process:

<step_file>
...the text of steps/<id>.md...
</step_file>
```

The proposal prompt's "confirmation required by the define-openspec-change:propose skill" becomes "confirmation required by the process in <step_file>". The review placeholders stay untagged, since the lead sends their text to reviewers.

`every_step` becomes:

```
Keep this step interactive with the user, through any review discussion. Once the user approves the content or the changes, or tells you to write them, write them to the step's artifacts and continue to the next step without asking the user to review the written artifacts again.

OpenSpec's guidance in <openspec_guidance> governs the artifact's format. This step's instructions, including its step file, govern the process: when to ask, when to write, which sections, and which artifacts.

These rules hold for every define, whatever the guidance says:
- Every change has at least one spec. Never set `skip_specs`.
- Name each capability one folder under `specs/`, such as `user-auth`, not `identity/user-auth`.
- Write no `tasks.md`. Always write `design.md`.
- Make every edit inside `openspec/changes/{{change_name}}/`. Do not edit the main specs.
```

The capability rule is there because OpenSpec's instructions give nested paths as an example, while the plugin's specs check and the Archon pack's planning check look only one folder deep.

### The define skill

`plugin/skills/define/SKILL.md` drops `disable-model-invocation: true`. Its description adds that it is for when the user asks to define a new change. On Codex the skill has no `agents/openai.yaml`, so an agent can already start it. The `crosscheck` skill keeps both of its user-only settings.

### Docs and repository notes

- `docs/defining-a-change.md`:
  - a defined change has no `tasks.md`, so OpenSpec's own apply reports it as blocked, and the Archon pack implements it;
  - strict validation runs at the specs step and at finish;
  - an agent can start a define when asked;
  - define needs OpenSpec 1.17 or later;
  - the steps carry step files, not skills, and the skills table changes to match.

  Any other doc that states the OpenSpec requirement says 1.17 or later.
- `docs/troubleshooting.md`:
  - "The define won't start" adds an OpenSpec older than 1.17, or missing;
  - the Codex section drops its last difference, "On Claude Code only you can", and says three ways instead of four.
- `human-workflows/openspec/AGENTS.md`: the layout adds `steps/` and drops "the skills the steps use". The rules say the server adds `steps/<id>.md` to that step's prompt.
- `human-workflows/openspec/README.md`: its Use section adds that you can also ask the agent to define a change.
- `human-workflows/openspec/plugin/PROVENANCE.md`: each moved row becomes `steps/<id>.md (from skills/<name>/)` with the same source commit, the way the review rows are written.

### Tests

New tests go in a new file, `server/test/guidance.test.ts`, which the same `npm run check` runs. There is no new CI job. Finish tests go in `server/test/finish.test.ts`. The fake `openspec` in `server/test/helpers.ts` learns two commands:

- `instructions <artifact> --change <name> --json` prints JSON. Environment switches make it fail, print text that is not JSON, leave out the instruction or the template, set context and rules, or leave out the planning root.
- `--version` prints `FAKE_OPENSPEC_VERSION`, or 1.17.0 when that is unset. A switch makes it fail.

The fake already logs each call's arguments, so tests can check for `--strict`.

The tests check data and order, never wording:

- the fetched context, rules, planning root, instruction and template appear inside their tags, in order, after the `every_step` text and before the `next_step` instruction;
- empty parts are left out;
- test-plan and approach-review fetch `proposal` and carry only its context;
- a closing tag inside the content is escaped, and `{{change_name}}` inside it is not filled in;
- null optional fields are treated as absent;
- each fetch failure refuses, including JSON the schema rejects, with the state file unchanged on advance and resume, and a retry that works;
- a failed fetch on a new define is picked up by starting again;
- the version check refuses old, missing, failing and unreadable versions before anything is created, with 1.17 named in each refusal, passes 2.2.0, and caches a pass;
- strict validation at specs runs only after the file checks pass, and refuses with the state unchanged;
- finish passes `--strict`, and the pull request body names the command;
- a step's `steps/<id>.md` is added after its prompt, a step without one gets none, and a file in `steps/` named after no step, or one outside `steps/`, fails startup.

Existing tests that count fake `openspec` calls, or that compare whole rendered text, are updated for the new calls and the new part.

## Decisions

- **Step files are inlined, not loaded as skills.** That way no agent can start one outside a define, and the prompt is complete without a second tool call. The cost is a longer prompt. The specs step is about 12 KB.
- **XML tags mark the guidance.** The guidance has its own headings and code fences, and tags keep them from reading as the plugin's own text. OpenSpec's own text output uses the same kind of tags, such as `<project_context>`, `<rules>` and `<template>`, so its guidance reads as it was written to. One note inside a tag that needs it replaces a legend at the top of the prompt.
- **The standing rule and the fixed rules live in `every_step`.** Fixed prompt text stays in `workflow.yaml`, and the server adds only text built from data. So the shared text stays one piece that a person can edit without touching code.
- **Fetch before saving.** Building the text before writing the state is what lets a failed fetch leave nothing to repair. A new define is the one exception, because the change folder must exist first. There, the saved state turns a retry into a resume.
- **One version check for both tools.** It avoids a second copy of the parsing and the caching, which jscpd would flag anyway, and keeps both checks behaving the same.
- **A new test file.** `define.test.ts` has no room under Biome's 500-line limit. Making room would mean cutting existing tests. This is an exception, for this change, to the rule in `human-workflows/openspec/AGENTS.md` that tests go in the existing suites. The rule itself does not change.

## Risks / Trade-offs

- **The text of OpenSpec's instructions can change with any release.** A new instruction can contradict the plugin's process in a new way. The standing rule covers format against process. The fixed rules cover what the plugin's checks rely on. The checks themselves (non-empty files, OpenSpec reporting each artifact done, and strict validation) stop a define that breaks them.
- **Longer prompts.** Each step's prompt grows by the size of OpenSpec's guidance, about 7 KB for specs. A step's text is returned once, so the cost comes once per step.
- **One more command per step.** `openspec instructions` adds a short wait to each `next_step` that returns a step.
- **A newer OpenSpec may rename or drop a field.** The schema reads only what it needs and lets other fields through. If `instruction` or `template` disappears, the step refuses instead of returning partial guidance.

## Migration Plan

- A define in progress keeps working after the update. The state file does not change, and the next step it returns carries the guidance.
- A user on OpenSpec older than 1.17 is refused on the next start or resume, with the upgrade command.
- To roll back, reinstall the previous plugin version. The change folders it wrote stay valid.
