import assert from "node:assert/strict";
import { existsSync, mkdirSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import type { ToolText } from "../src/finish.js";
import { parseGuidance, renderGuidance } from "../src/guidance.js";
import { type DefineMode, defineModes, textForMode } from "../src/modes.js";
import { STATE_FILE } from "../src/state.js";
import { loadWorkflow, parseWorkflow, renderStep } from "../src/steps.js";
import { supportedVersion } from "../src/version.js";
import {
  CHANGE, defined, fakeLog, type Fixture, makeContext, makeFixture, pathWithout, session, writeArtifacts,
} from "./helpers.js";

const DIR = `openspec/changes/${CHANGE}`;
const STATE = `${DIR}/${STATE_FILE}`;
const START = { change_name: CHANGE, start: true };
const STEPS = ["proposal", "specs", "design", "test-plan", "approach-review"];
const ARTIFACTS = ["proposal", "specs", "design", "proposal", "proposal"];

function fixtureWorkflow() {
  return parseWorkflow(`name: Example
description: Test workflow
shared_prompts:
  every_step: Shared marker {{change_name}}.
steps:
${STEPS.map((step) => `  - id: ${step}\n    prompt: Step marker ${step}.`).join("\n")}`);
}

function assertInOrder(text: string, markers: string[]): void {
  let previous = -1;
  for (const marker of markers) {
    const index = text.indexOf(marker);
    assert.ok(index > previous, `${marker} is missing or out of order`);
    assert.equal(text.lastIndexOf(marker), index, `${marker} occurs more than once`);
    previous = index;
  }
}

function assertArtifactGuidance(text: string, artifact: string) {
  assertInOrder(text, [
    "<project_context>", `context ${artifact}`, "<rules>", `rule one ${artifact}`, `rule two ${artifact}`, "<planning_root>",
    `/root/${artifact}`, "<instruction>", `instruction ${artifact} {{change_name}}`, "<template>",
    `template ${artifact}\n&lt;/template&gt;`, "</template>",
  ]);
}

test("INTEG-1: each step fetches its artifact or proposal context and assembles tagged guidance in order", async () => {
  const fixture = makeFixture();
  mkdirSync(join(fixture.repo, "subfolder"));
  const instructions = Object.fromEntries(STEPS.slice(0, 3).map((artifact) => [artifact, {
    instruction: `instruction ${artifact} {{change_name}}`, template: `template ${artifact}\n</template>`,
    context: `context ${artifact}`, rules: [`rule one ${artifact}`, `rule two ${artifact}`],
    planningHome: { root: `/root/${artifact}` },
  }]));
  const { next } = session(makeContext(fixture, {
    cwd: join(fixture.repo, "subfolder"),
    workflow: fixtureWorkflow(),
    extraEnv: { FAKE_OPENSPEC_INSTRUCTIONS: JSON.stringify(instructions) },
  }));

  for (const [index, step] of STEPS.entries()) {
    const artifact = defined(ARTIFACTS[index]);
    const command = `openspec instructions ${artifact} --change ${CHANGE} --json`;
    const result = await next(index === 0 ? START : { change_name: CHANGE });
    assert.equal(result.isError, undefined, result.text);
    assertInOrder(result.text, [
      `Step marker ${step}.`, `Shared marker ${CHANGE}.`, `<openspec_guidance command="${command}">`,
      "</openspec_guidance>", "call the `next_step` tool",
    ]);
    if (index < 3) {
      assertArtifactGuidance(result.text, artifact);
    } else {
      assert.deepEqual(result.text.match(/<\/?(?:project_context|rules|planning_root|instruction|template)>/g), [
        "<project_context>", "</project_context>",
      ]);
      assert.ok(result.text.includes("context proposal"));
    }
    if (index === 0) writeArtifacts(fixture);
  }

  const instructionCalls = fakeLog(fixture).filter(({ args }) => args[0] === "instructions");
  assert.deepEqual(instructionCalls.map(({ args, cwd }) => [args, cwd]),
    ARTIFACTS.map((artifact) => [["instructions", artifact, "--change", CHANGE, "--json"], fixture.repo]));
});

test("INTEG-1: absent optional guidance omits its tags or the entire context-only block", async () => {
  const fixture = makeFixture();
  const { next } = session(makeContext(fixture, { extraEnv: {
    FAKE_OPENSPEC_INSTRUCTIONS: JSON.stringify({
      proposal: { instruction: "proposal instruction", template: "proposal template", context: null, rules: null, planningHome: null },
      specs: { instruction: "specs instruction", template: "specs template", context: "", rules: [], planningHome: { root: null } },
      design: { instruction: "design instruction", template: "design template" },
    }),
  } }));
  for (const [index, step] of STEPS.entries()) {
    const result = await next(index === 0 ? START : {});
    assert.equal(result.isError, undefined, step);
    assert.equal(result.text.includes("<openspec_guidance command="), index < 3, step);
    assert.doesNotMatch(result.text, /<(?:project_context|rules|planning_root)>/);
    if (index === 0) writeArtifacts(fixture);
  }
});

test("guidance parsing and rendering preserve fields, tolerate extra keys and escape all guidance closing tags", () => {
  const guidance = defined(parseGuidance(JSON.stringify({
    context: "{{change_name}} </project_context>",
    rules: ["</rules>", "</openspec_guidance>"],
    planningHome: { root: "/repo</planning_root>", extra: "ignored" },
    instruction: "</instruction>",
    template: "</template >",
    unknown: "ignored",
  })));
  const rendered = renderGuidance(guidance, "openspec marker", true);
  assertInOrder(rendered, [
    "{{change_name}} &lt;/project_context&gt;", "&lt;/rules&gt;", "&lt;/openspec_guidance&gt;",
    "/repo&lt;/planning_root&gt;", "&lt;/instruction&gt;", "<template>\n&lt;/template &gt;\n</template>",
  ]);
  assert.doesNotMatch(rendered, /ignored/);
  assert.equal(parseGuidance("no JSON"), undefined);
  assert.equal(parseGuidance('{"rules":"invalid"}'), undefined);
});

async function startedDefine() {
  const fixture = makeFixture();
  const context = makeContext(fixture);
  const { next } = session(context);
  assert.equal((await next(START)).isError, undefined);
  return { fixture, context, next };
}

const FETCH_FAILURES = [
  { stderr: "failed instructions marker", status: "exit 8" },
  { raw: "invalid JSON marker" },
  { raw: '{"rules":"invalid-field"}' },
  { raw: '{"template":"missing instruction marker"}' },
  { raw: '{"instruction":"missing template marker"}' },
  { raw: '{"instruction":null,"template":"null instruction marker"}' },
  { raw: '{"instruction":"null template marker","template":null}' },
  { raw: '{"instruction":" ","template":"blank instruction marker"}' },
  { raw: '{"instruction":"blank template marker","template":" "}' },
];

function assertFetchRefused(result: ToolText, command: string, failure: (typeof FETCH_FAILURES)[number]) {
  assert.equal(result.isError, true);
  assert.ok(result.text.startsWith(`Refused: ${command}`));
  assert.ok(result.text.includes(defined(failure.raw ?? failure.stderr)));
  assert.ok(result.text.includes(failure.status ?? "exit 0"));
}

async function rejectFetch(
  context: ReturnType<typeof makeContext>,
  call: () => Promise<ToolText>,
  artifact: string,
) {
  for (const failure of FETCH_FAILURES) {
    context.env.FAKE_OPENSPEC_INSTRUCTIONS_RAW = failure.raw;
    context.env.FAKE_OPENSPEC_INSTRUCTIONS_FAIL = failure.stderr;
    assertFetchRefused(await call(), `openspec instructions ${artifact} --change ${CHANGE} --json`, failure);
    delete context.env.FAKE_OPENSPEC_INSTRUCTIONS_RAW;
    delete context.env.FAKE_OPENSPEC_INSTRUCTIONS_FAIL;
  }
}

test("INTEG-2: a failed initial guidance fetch keeps the proposal state and retries as a resume", async () => {
  const fixture = makeFixture();
  const context = makeContext(fixture);
  const { next } = session(context);
  for (const [index, failure] of FETCH_FAILURES.entries()) {
    const name = `retry-guidance-${index}`;
    const args = { change_name: name, start: true };
    const dir = `openspec/changes/${name}`;
    context.env.FAKE_OPENSPEC_INSTRUCTIONS_RAW = failure.raw;
    context.env.FAKE_OPENSPEC_INSTRUCTIONS_FAIL = failure.stderr;
    assertFetchRefused(await next(args), `openspec instructions proposal --change ${name} --json`, failure);
    const statePath = `${dir}/${STATE_FILE}`;
    assert.equal(JSON.parse(fixture.read(statePath)).current_step, "proposal");
    assert.ok(existsSync(join(fixture.repo, dir, ".openspec.yaml")));

    delete context.env.FAKE_OPENSPEC_INSTRUCTIONS_RAW;
    delete context.env.FAKE_OPENSPEC_INSTRUCTIONS_FAIL;
    const retry = await next(args);
    assert.equal(retry.isError, undefined);
    assert.match(retry.text, /Resuming step: "proposal"/);
    const saved = JSON.parse(fixture.read(statePath));
    assert.deepEqual(Object.keys(saved.steps), ["proposal"]);
    assert.deepEqual(saved.starts.map(({ mode }: { mode: string }) => mode), ["new", "resume"]);
  }
});

test("INTEG-2: advance and resume refusals preserve state and the same calls retry", async () => {
  const { fixture, context, next } = await startedDefine();
  writeArtifacts(fixture, CHANGE, "specs");
  const startBytes = fixture.read(STATE);
  await rejectFetch(context, async () => {
    const result = await next();
    assert.equal(fixture.read(STATE), startBytes);
    return result;
  }, "specs");
  assert.match((await next()).text, /^Continuing to step "specs"/);
  assert.equal(fakeLog(fixture).filter(({ args }) => args[0] === "status").length, FETCH_FAILURES.length + 1);
  const advanced = JSON.parse(fixture.read(STATE));
  assert.deepEqual(Object.keys(advanced.steps), ["proposal", "specs"]);
  const proposalCompleted = advanced.steps.proposal.completed_at;
  assert.ok(proposalCompleted);
  assert.equal(advanced.steps.specs.completed_at, undefined);
  assert.match((await next()).text, /^Continuing to step "design"/);

  const beforeResume = fixture.read(STATE);
  await rejectFetch(context, async () => {
    const result = await next(START);
    assert.equal(fixture.read(STATE), beforeResume);
    return result;
  }, "design");
  assert.match((await next(START)).text, /Resuming step: "design"/);
  const resumed = JSON.parse(fixture.read(STATE));
  assert.equal(resumed.steps.proposal.completed_at, proposalCompleted);
  assert.deepEqual(Object.keys(resumed.steps), ["proposal", "specs", "design"]);
  assert.deepEqual(resumed.starts.map(({ mode }: { mode: string }) => mode), ["new", "resume"]);
});

test("INTEG-2: guidance launch failure is refused without recording a resume", async () => {
  const { fixture, context, next } = await startedDefine();
  const before = fixture.read(STATE);
  const installed = context.env.PATH;
  context.env.PATH = pathWithout(fixture, ["openspec"]);
  const refused = await next(START);
  assert.equal(refused.isError, true);
  assert.match(refused.text, /^Refused: openspec instructions .*could not start.*ENOENT/s);
  assert.equal(fixture.read(STATE), before);
  context.env.PATH = installed;
  assert.match((await next(START)).text, /Resuming step: "proposal"/);
});

test("INTEG-3: failed version probes prevent start and resume before acpx or state writes", async () => {
  const fixture = makeFixture();
  assert.equal((await session(makeContext(fixture)).next(START)).isError, undefined);
  const before = fixture.read(STATE);
  const context = makeContext(fixture, { extraEnv: { FAKE_PROBE_LOG: "1" } });
  const { next } = session(context);
  const missing = pathWithout(fixture, ["openspec"]);
  const retryName = "try-version";
  for (const setup of [
    { version: "1.16.0" }, { version: "1.17.0-beta.1" }, { version: "not a version" },
    { failed: "version failure marker" }, { stderr: "version diagnostic marker" }, { path: missing },
  ]) {
    context.env.PATH = setup.path ?? fixture.env.PATH;
    context.env.FAKE_OPENSPEC_VERSION = setup.version;
    context.env.FAKE_OPENSPEC_VERSION_FAIL = setup.failed;
    context.env.FAKE_OPENSPEC_VERSION_STDERR = setup.stderr;
    for (const name of [retryName, CHANGE]) {
      const result = await next({ change_name: name, start: true });
      assert.equal(result.isError, true);
      assert.match(result.text, /^Refused: define-openspec-change requires OpenSpec 1\.17/);
      const output = setup.version ?? setup.failed ?? setup.stderr;
      if (output) assert.ok(result.text.includes(output));
      assert.equal(existsSync(join(fixture.repo, "openspec", "changes", retryName)), false);
      assert.equal(fixture.read(STATE), before);
    }
  }
  assert.equal(fakeLog(fixture).some(({ bin }) => bin === "version"), false);
  context.env.PATH = fixture.env.PATH;
  context.env.FAKE_OPENSPEC_VERSION = "1.17.0";
  assert.equal((await next({ change_name: retryName, start: true })).isError, undefined);
});

test("INTEG-3: a newer version passes, only a pass is cached per server, and advances skip both probes", async () => {
  const fixture = makeFixture();
  const context = makeContext(fixture, { extraEnv: { FAKE_OPENSPEC_VERSION: "2.2.0", FAKE_PROBE_LOG: "1" } });
  const { next } = session(context);
  writeArtifacts(fixture, CHANGE, "proposal");
  assert.equal((await next({ change_name: CHANGE })).isError, true);
  assert.deepEqual(fakeLog(fixture), []);
  const name = "supported-version";
  assert.equal((await next({ change_name: name, start: true })).isError, undefined);
  assert.deepEqual(fakeLog(fixture).slice(0, 3).map(({ bin, args }) => [bin, args[0]]), [
    ["openspec", "--version"], ["version", "--version"], ["openspec", "new"],
  ]);
  writeArtifacts(fixture, name, "proposal");
  context.env.FAKE_OPENSPEC_VERSION = "1.16.0";
  assert.match((await next({ change_name: name })).text, /^Continuing to step "specs"/);
  assert.match((await next({ change_name: name, start: true })).text, /Resuming step: "specs"/);
  assert.equal((await next({ change_name: "second-version", start: true })).isError, undefined);
  assert.equal(fakeLog(fixture).filter(({ args }) => args[0] === "--version").length, 2);
});

test("version comparison handles numeric components, prereleases, and build metadata", () => {
  for (const version of ["1.17.0", "1.17.0+build.8", "1.17.9", "1.18.0-beta.1", "2.2.0"]) {
    assert.equal(supportedVersion(version, [1, 17, 0]), true, version);
  }
  for (const version of ["1.9.9", "1.16.99", "1.17.0-beta.1+build.8", "01.17.0", "not a version"]) {
    assert.equal(supportedVersion(version, [1, 17, 0]), false, version);
  }
});

test("INTEG-4: specs validates strictly after file and status checks and advances only on success", async () => {
  const { fixture, context, next } = await startedDefine();
  writeArtifacts(fixture, CHANGE, "proposal");
  const specs = await next();
  assert.equal(specs.isError, undefined);
  assert.match(specs.text, /^Continuing to step "specs"/);
  const before = fixture.read(STATE);
  const validations = () => fakeLog(fixture).filter(({ args }) => args[0] === "validate").map(({ args }) => args);
  const strict = ["validate", "--type", "change", CHANGE, "--strict", "--no-interactive"];

  const missing = await next();
  assert.equal(missing.isError, true);
  assert.match(missing.text, /specs\/<capability>\/spec\.md/);
  assert.deepEqual(validations(), []);

  writeArtifacts(fixture, CHANGE, "specs");
  const path = `${DIR}/specs/reading-time/spec.md`;
  const validSpec = fixture.read(path);
  fixture.write(path, validSpec.replace("The page SHALL show minutes.", `The page SHALL show ${"x".repeat(510)}.`));
  context.env.FAKE_OPENSPEC_STATUS_OMIT = "specs";
  const incomplete = await next();
  assert.equal(incomplete.isError, true);
  assert.match(incomplete.text, /reports no status for it/);
  assert.equal(fixture.read(STATE), before);
  assert.deepEqual(validations(), []);

  delete context.env.FAKE_OPENSPEC_STATUS_OMIT;
  const warning = "ADDED requirement description exceeds 500 characters";
  context.env.FAKE_OPENSPEC_VALIDATE_WARNING = `discarded prefix ${"x".repeat(4100)}\n${warning}`;
  const refused = await next();
  assert.equal(refused.isError, true);
  assert.ok(refused.text.includes(`openspec validate --type change ${CHANGE} --strict`));
  assert.ok(refused.text.includes(warning));
  assert.doesNotMatch(refused.text, /discarded prefix/);
  assert.ok(refused.text.match(/x{100,}/)?.[0].length === 3999 - warning.length);
  assert.equal(fixture.read(STATE), before);
  assert.deepEqual(validations(), [strict]);

  delete context.env.FAKE_OPENSPEC_VALIDATE_WARNING;
  fixture.write(path, validSpec);
  assert.match((await next()).text, /^Continuing to step "design"/);
  assert.deepEqual(validations(), [strict, strict]);
});

function writeInlineFixture(fixture: Fixture) {
  fixture.write("plugin/workflow.yaml", `name: Inline test
description: Inline fixture
steps:
  - id: proposal
    prompt: |
      For {{change_name}}.
      {{review:sample.md}}
  - id: specs
    prompt: For the specs.
`);
  fixture.write("plugin/reviews/sample.md", "review line 1\nreview line 2");
  return join(fixture.repo, "plugin");
}

test("INTEG-5: a step's own step file and review placeholders inline complete fixture files", async () => {
  const fixture = makeFixture();
  const root = writeInlineFixture(fixture);
  fixture.write("plugin/steps/proposal.md", "step line 1 {{change_name}}\nstep line 2");
  const workflow = loadWorkflow(root);
  const { next } = session(makeContext(fixture, { workflow }));
  const result = await next(START);
  assert.equal(result.isError, undefined);
  assertInOrder(result.text, [
    `For ${CHANGE}.`, "review line 1\nreview line 2", "<step_file>\nstep line 1 {{change_name}}\nstep line 2\n</step_file>",
  ]);
  assert.doesNotMatch(result.text, /\{\{review:sample\.md\}\}/);
  const specs = renderStep({ workflow, changeName: CHANGE, step: "specs", mode: "continue", completed: [] });
  assert.ok(specs.includes("For the specs."));
  assert.doesNotMatch(specs, /<step_file>|step line/);
});

test("INTEG-5: hidden step files are skipped, and stray or symlinked-out ones refuse workflow startup", () => {
  const fixture = makeFixture();
  const root = writeInlineFixture(fixture);
  const steps = join(root, "steps");
  fixture.write("plugin/steps/.DS_Store", "hidden");
  assert.equal(loadWorkflow(root).stepFiles.size, 0);
  fixture.write("plugin/steps/sample.md", "a process for no step");
  assert.throws(() => loadWorkflow(root), /workflow\.yaml.*steps\/sample\.md.*not named after a step/);
  rmSync(join(steps, "sample.md"));
  const outside = join(fixture.repo, "outside");
  mkdirSync(outside);
  fixture.write("outside/proposal.md", "outside process");
  symlinkSync(join(outside, "proposal.md"), join(steps, "proposal.md"));
  const outsideFolder = /workflow\.yaml.*proposal\.md.*inside the steps folder/;
  assert.throws(() => loadWorkflow(root), outsideFolder);
  renameSync(steps, `${steps}-old`);
  symlinkSync(outside, steps);
  assert.throws(() => loadWorkflow(root), outsideFolder);
});

function modeFixtureText(label: string): string {
  return [`Before ${label}`, ...defineModes.flatMap((mode) => [
    `{{#${mode}}}`, `${mode} ${label}`, `{{/${mode}}}`,
  ]), `After ${label}`].join("\n");
}

function modeWorkflow(fixture: Fixture) {
  const block = (label: string) => modeFixtureText(label).split("\n").map((line) => `      ${line}`).join("\n");
  const steps = STEPS.map((step) => `  - id: ${step}\n    prompt: |\n${block(step)}`);
  fixture.write("plugin/workflow.yaml", [
    "name: Mode fixture", "description: Mode rendering", "shared_prompts:", "  every_step: |", block("shared"),
    "steps:", ...steps,
  ].join("\n"));
  fixture.write("plugin/steps/proposal.md", modeFixtureText("file"));
  return loadWorkflow(join(fixture.repo, "plugin"));
}

function assertModeText(result: ToolText, mode: DefineMode, step: string): void {
  assert.equal(result.isError, undefined, result.text);
  const labels = step === "proposal" ? [step, "file", "shared"] : [step, "shared"];
  assertInOrder(result.text, labels.flatMap((label) => [`Before ${label}`, `${mode} ${label}`, `After ${label}`]));
  const other = mode === "quick" ? "interactive" : "quick";
  for (const label of labels) {
    assert.ok(!result.text.includes(`${other} ${label}`));
  }
}

for (const mode of defineModes) {
  test(`INTEG-1: ${mode} mode persists from start to finish`, async () => {
    const fixture = makeFixture();
    const context = makeContext(fixture, { workflow: modeWorkflow(fixture) });
    const { next } = session(context);
    const result = await next({ ...START, mode });
    assert.ok(result.text.includes(`Define mode: ${mode}.`));
    assertModeText(result, mode, "proposal");
    assert.equal(JSON.parse(fixture.read(STATE)).mode, mode);
    writeArtifacts(fixture);
    assertModeText(await next(), mode, "specs");

    const resumed = session(context).next;
    const resumedResult = await resumed(mode === "quick" ? START : { ...START, mode: "quick" });
    assertModeText(resumedResult, mode, "specs");
    assert.ok(resumedResult.text.includes(`Define mode: ${mode}.`));
    assert.equal(JSON.parse(fixture.read(STATE)).mode, mode);
    for (const step of STEPS.slice(2)) {
      assertModeText(await resumed(), mode, step);
    }
    const finished = await resumed({ publish: false });
    assert.equal(finished.isError, undefined, finished.text);
    const committed = JSON.parse(fixture.git("show", `HEAD:${STATE}`));
    assert.equal(committed.mode, mode);
    assert.equal(committed.status, "complete");
    const files = fixture.git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD").split("\n");
    assert.equal(files.length, 6);
    assert.ok(files.every((path) => path.startsWith(`${DIR}/`)));
  });
}

test("INTEG-1: legacy state resumes as interactive even when quick is requested", async () => {
  const fixture = makeFixture();
  const context = makeContext(fixture, { workflow: modeWorkflow(fixture) });
  await session(context).next(START);
  const state = JSON.parse(fixture.read(STATE));
  delete state.mode;
  fixture.write(STATE, JSON.stringify(state));

  const result = await session(context).next({ ...START, mode: "quick" });
  assertModeText(result, "interactive", "proposal");
  assert.ok(result.text.includes("Define mode: interactive."));
});

test("removing a mode section leaves paragraph spacing and retains placeholders for the renderer", () => {
  const source = [
    "First {{change_name}}.", "", "{{#quick}}", "Hidden", "{{/quick}}", "",
    "{{#interactive}}", "Rendered", "{{/interactive}}", "", "Last {{review:sample.md}}.",
  ].join("\n");
  assert.equal(textForMode(source, "interactive"), "First {{change_name}}.\n\nRendered\n\nLast {{review:sample.md}}.");
  const workflow = parseWorkflow(`name: Modes\ndescription: Fixture\nsteps:\n  - id: proposal\n    prompt: |\n${source.replace(/^/gm, "      ")}`);
  workflow.inlineText.set("{{review:sample.md}}", "Inline review");
  const result = renderStep({ workflow, changeName: CHANGE, step: "proposal", mode: "new", completed: [] });
  assert.match(result, new RegExp(`First ${CHANGE}\\.\\n\\nRendered\\n\\nLast Inline review\\.`));
  assert.doesNotMatch(result, /<step_file>/);
});

const injectInvalidMode = {
  prompt: (fixture: Fixture, source: string, invalid: string) =>
    fixture.write("plugin/workflow.yaml", source.replace("      For {{change_name}}.", invalid.replace(/^/gm, "      "))),
  shared: (fixture: Fixture, source: string, invalid: string) =>
    fixture.write("plugin/workflow.yaml", `${source}shared_prompts:\n  every_step: |\n${invalid.replace(/^/gm, "      ")}\n`),
  file: (fixture: Fixture, _source: string, invalid: string) => fixture.write("plugin/steps/proposal.md", invalid),
};

for (const [part, inject] of Object.entries(injectInvalidMode)) {
  test(`workflow loading rejects invalid mode markers in the ${part}`, () => {
    const fixture = makeFixture();
    const root = writeInlineFixture(fixture);
    const source = fixture.read("plugin/workflow.yaml");
    const file = part === "file" ? "steps/proposal.md" : "workflow.yaml";
    const cases = [
      ["{{#quick}}", /unclosed quick/],
      ["{{#quick}}\n{{/interactive}}", /unexpected closing marker/],
      ["{{#interactive}}\n{{#quick}}", /nested mode section/],
      ["{{#future}}", /unknown mode/],
      ["Text {{#quick}}", /on its own line/],
    ] as const;
    for (const [invalid, reason] of cases) {
      inject(fixture, source, invalid);
      assert.throws(() => loadWorkflow(root), (error: Error) => error.message.includes(file) && reason.test(error.message));
    }
  });
}
