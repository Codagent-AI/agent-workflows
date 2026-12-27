import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { test, type TestContext } from "node:test";

import type { ToolText } from "../src/finish.js";
import type { DefineMode } from "../src/modes.js";
import { completedSteps, newState, readState, StateError, STATE_FILE } from "../src/state.js";
import { parseWorkflow, type RenderInput, renderStep } from "../src/steps.js";
import { CHANGE, defined, fakeLog, makeContext, makeFixture, modeWorkflow, session, writeArtifacts } from "./helpers.js";

const DIR = `openspec/changes/${CHANGE}`;
const STATE = `${DIR}/${STATE_FILE}`;
const START = { change_name: CHANGE, start: true };
const SWITCH = { ...START, mode: "quick" } as const;

test("INTEG-2: a quick define can declare no specs from the specs step", async (t) => {
  const fixture = makeFixture();
  t.after(() => rmSync(fixture.dir, { recursive: true, force: true }));
  const { next } = session(makeContext(fixture));
  const dir = `openspec/changes/${CHANGE}`;
  const declaration = `${dir}/.openspec.yaml`;
  const state = `${dir}/${STATE_FILE}`;
  const validations = () => fakeLog(fixture).filter(({ bin, args }) => bin === "openspec" && args[0] === "validate");
  assert.equal((await next({ change_name: CHANGE, start: true, mode: "quick" })).isError, undefined);
  writeArtifacts(fixture, CHANGE, "proposal");
  assert.match((await next()).text, /^Continuing to step "specs"/);

  const atSpecs = fixture.read(state);
  const needsSpec = await next();
  assert.equal(needsSpec.isError, true);
  assert.ok(needsSpec.text.includes(`${dir}/specs/<capability>/spec.md`));

  fixture.write(declaration, "skip_specs: [\n");
  const unreadable = await next();
  assert.equal(unreadable.isError, true);
  assert.ok(unreadable.text.includes(declaration));
  assert.equal(fixture.read(state), atSpecs);

  fixture.write(declaration, "skip_specs: true\n");
  const design = await next();
  assert.equal(design.isError, undefined, design.text);
  assert.match(design.text, /^Continuing to step "design"/);
  assert.equal(JSON.parse(fixture.read(state)).current_step, "design");
  assert.deepEqual(validations(), []);

  fixture.write(`${dir}/design.md`, "Keep behavior.\n");
  assert.match((await next()).text, /^Continuing to step "test-plan"/);
  fixture.write(`${dir}/test-plan.md`, "Local tests.\n");
  assert.match((await next()).text, /^Continuing to step "approach-review"/);
  const finished = await next({ publish: false });
  assert.equal(finished.isError, undefined, finished.text);
  assert.deepEqual(validations().map(({ args }) => args), [
    ["validate", "--type", "change", CHANGE, "--strict", "--no-interactive"],
  ]);
  assert.equal(JSON.parse(fixture.git("show", `HEAD:${state}`)).status, "complete");
});

test("quick proposal completion names invalid YAML before checking OpenSpec artifact status", async (t) => {
  const fixture = makeFixture();
  t.after(() => rmSync(fixture.dir, { recursive: true, force: true }));
  const { next } = session(makeContext(fixture, { extraEnv: { FAKE_OPENSPEC_STATUS_FAIL: "Invalid YAML in metadata file" } }));
  const dir = `openspec/changes/${CHANGE}`;
  const declaration = `${dir}/.openspec.yaml`;
  const state = `${dir}/${STATE_FILE}`;

  assert.equal((await next({ change_name: CHANGE, start: true, mode: "quick" })).isError, undefined);
  writeArtifacts(fixture, CHANGE, "proposal");
  fixture.write(declaration, "schema: [\n");
  const before = fixture.read(state);
  const refusal = await next();

  assert.equal(refusal.isError, true);
  assert.ok(refusal.text.includes(declaration), refusal.text);
  assert.equal(fixture.read(state), before);
  assert.equal(fakeLog(fixture).some(({ bin, args }) => bin === "openspec" && args[0] === "status"), false);
});

function switchFixture(t: TestContext, options?: Parameters<typeof makeFixture>[0]) {
  const fixture = makeFixture(options);
  t.after(() => rmSync(fixture.dir, { recursive: true, force: true }));
  const context = makeContext(fixture, { workflow: modeWorkflow(fixture) });
  const saved = () => defined(readState(context.workflow, fixture.repo, CHANGE), "define state");
  return { fixture, context, next: session(context).next, saved };
}

function assertSwitchedStep(result: ToolText, step: string): void {
  assert.equal(result.isError, undefined, result.text);
  assert.match(result.text, /during "design"/);
  for (const marker of [`Before ${step}`, `quick ${step}`, "Before shared", "quick shared"]) {
    assert.ok(result.text.includes(marker), marker);
  }
  assert.ok(!result.text.includes(`interactive ${step}`));
  assert.ok(!result.text.includes("interactive shared"));
}

test("INTEG-1: an interactive define switches to quick and stays quick to the finish", async (t) => {
  const { fixture, context, next, saved } = switchFixture(t, { remote: true, branch: "feature" });
  const initialHead = fixture.git("rev-parse", "HEAD");
  const initialRemoteRefs = fixture.git("ls-remote", "--heads", "origin");
  assert.equal((await next(START)).isError, undefined);
  writeArtifacts(fixture);
  assert.match((await next()).text, /^Continuing to step "specs"/);
  assert.match((await next()).text, /^Continuing to step "design"/);
  const before = saved();

  const switched = await session(context).next(SWITCH);
  assert.match(switched.text, /Resuming step: "design"/);
  assert.match(switched.text, /Define mode: quick/);
  assertSwitchedStep(switched, "design");
  const state = saved();
  assert.equal(state.mode, "quick");
  assert.equal(state.current_step, "design");
  assert.equal(state.switched_at, "design");
  assert.deepEqual(state.steps, before.steps);
  assert.deepEqual(completedSteps(context.workflow, state), ["proposal", "specs"]);

  const resumed = session(context).next;
  assertSwitchedStep(await resumed(START), "design");
  assertSwitchedStep(await resumed(), "test-plan");
  const later = session(context).next;
  const testPlan = await later(START);
  assert.match(testPlan.text, /Resuming step: "test-plan"/);
  assertSwitchedStep(testPlan, "test-plan");
  assertSwitchedStep(await later(), "approach-review");
  const finished = await later();
  assert.equal(finished.isError, undefined, finished.text);
  assert.equal(fixture.git("rev-parse", "HEAD^"), initialHead);
  const files = fixture.git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD").split("\n");
  assert.deepEqual(files, [
    STATE_FILE, ".openspec.yaml", "design.md", "proposal.md", "specs/reading-time/spec.md", "test-plan.md",
  ].map((file) => `${DIR}/${file}`));
  const committed = JSON.parse(fixture.git("show", `HEAD:${STATE}`));
  assert.equal(committed.status, "complete");
  assert.equal(committed.mode, "quick");
  assert.equal(committed.switched_at, "design");
  assert.equal(fixture.git("ls-remote", "--heads", "origin"), initialRemoteRefs);
  assert.ok(!fakeLog(fixture).some(({ bin }) => bin === "gh"));
});

test("INTEG-2: a call that cannot switch changes nothing", async (t) => {
  const { fixture, context, next, saved } = switchFixture(t, { remote: true, branch: "feature" });
  assert.equal((await next(START)).isError, undefined);
  writeArtifacts(fixture, CHANGE, "proposal");
  const before = fixture.read(STATE);
  assert.equal((await next({ change_name: CHANGE, mode: "quick" })).isError, true);
  assert.equal(fixture.read(STATE), before);

  context.env.FAKE_OPENSPEC_INSTRUCTIONS_FAIL = "switch guidance failure";
  const resume = session(context).next;
  const refused = await resume(SWITCH);
  assert.equal(refused.isError, true);
  assert.match(refused.text, /switch guidance failure/);
  assert.equal(fixture.read(STATE), before);

  delete context.env.FAKE_OPENSPEC_INSTRUCTIONS_FAIL;
  assert.equal((await resume(SWITCH)).isError, undefined);
  const switched = saved();
  assert.equal(switched.mode, "quick");
  assert.equal(switched.current_step, "proposal");
  assert.equal(switched.switched_at, "proposal");
});

test("legacy state switches to quick and later resumes retain the first switch step", async (t) => {
  const { fixture, next, saved } = switchFixture(t);
  assert.equal((await next(START)).isError, undefined);
  const legacy = saved();
  delete legacy.mode;
  fixture.write(STATE, JSON.stringify(legacy));

  assert.equal((await next(SWITCH)).isError, undefined);
  const first = saved();
  assert.equal(first.mode, "quick");
  assert.equal(first.current_step, "proposal");
  assert.equal(first.switched_at, "proposal");
  assert.deepEqual(first.starts, [
    ...legacy.starts, { at: first.updated_at, lead: "claude", mode: "resume", step: "proposal" },
  ]);

  writeArtifacts(fixture, CHANGE, "proposal");
  assert.equal((await next()).isError, undefined);
  assert.equal((await next(SWITCH)).isError, undefined);
  const later = saved();
  assert.equal(later.mode, "quick");
  assert.equal(later.current_step, "specs");
  assert.equal(later.switched_at, "proposal");
  assert.deepEqual(later.starts.at(-1), { at: later.updated_at, lead: "claude", mode: "resume", step: "specs" });
});

test("state schema accepts legacy state and valid quick switch steps only", async (t) => {
  const { fixture, context, saved } = switchFixture(t);
  const state = newState(context.workflow, CHANGE, { at: "2026-01-01T00:00:00Z", lead: "claude" });
  delete state.mode;
  fixture.write(STATE, JSON.stringify(state));
  assert.deepEqual(saved(), state);

  fixture.write(STATE, JSON.stringify({ ...state, mode: "quick", switched_at: "proposal" }));
  assert.equal(saved().switched_at, "proposal");

  for (const [mode, step] of [[undefined, "proposal"], ["interactive", "proposal"], ["quick", "unknown-step"]]) {
    fixture.write(STATE, JSON.stringify({ ...state, mode, switched_at: step }));
    assert.throws(saved, StateError);
  }
});

test("completion refuses a quick switch before checking the artifact, including for legacy state", async (t) => {
  const { fixture, next, saved } = switchFixture(t);
  assert.equal((await next(START)).isError, undefined);
  writeArtifacts(fixture, CHANGE, "proposal");
  const interactive = saved();
  await assertCompletionRefusal();
  delete interactive.mode;
  fixture.write(STATE, JSON.stringify(interactive));
  await assertCompletionRefusal();

  async function assertCompletionRefusal() {
    const before = fixture.read(STATE);
    assert.equal((await next({ mode: "quick" })).isError, true);
    assert.equal(fixture.read(STATE), before);
    assert.ok(!fakeLog(fixture).some(({ args }) => args[0] === "status"));
  }
});

for (const mode of [undefined, "quick"] as const) {
  test(`quick completion advances with ${mode ?? "no explicit mode"}`, async (t) => {
    const { fixture, next, saved } = switchFixture(t);
    assert.equal((await next(SWITCH)).isError, undefined);
    writeArtifacts(fixture, CHANGE, "proposal");
    assert.equal((await next({ mode })).isError, undefined);
    assert.equal(saved().mode, "quick");
    assert.equal(saved().current_step, "specs");
  });
}

test("renderer places the saved switch step before guidance only for switched defines", () => {
  const workflow = parseWorkflow("name: Fixture\ndescription: Fixture\nsteps:\n  - id: current\n    prompt: Guidance marker");
  const input: RenderInput = { workflow, changeName: CHANGE, step: "current", mode: "continue", completed: [] };
  const switchedAt = "handover-origin";
  const render = (defineMode: DefineMode, origin?: string) =>
    renderStep({ ...input, defineMode, switchedAt: origin });

  const switched = render("quick", switchedAt);
  const originIndex = switched.indexOf(switchedAt);
  assert.ok(originIndex >= 0 && originIndex < switched.indexOf("Guidance marker"));
  assert.equal(switched.split("\n\n").length, render("quick").split("\n\n").length + 1);
  assert.equal(render("quick").split("\n\n").length, render("interactive").split("\n\n").length);
});
