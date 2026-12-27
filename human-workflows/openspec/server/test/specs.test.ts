import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { test } from "node:test";

import { STATE_FILE } from "../src/state.js";
import { CHANGE, fakeLog, makeContext, makeFixture, session, writeArtifacts } from "./helpers.js";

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
