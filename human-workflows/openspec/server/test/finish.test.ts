import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { reserveLogDir } from "../src/callchild.js";
import { specsDeclaration } from "../src/checks.js";
import { repoLogDir } from "../src/context.js";
import { STATE_FILE } from "../src/state.js";
import { compareTrees, snapshotTree } from "../src/worktree.js";
import { addDirtySubmodule, advanceSubmodule, CHANGE, defined, driveToApproachReview, fakeLog, type Fixture, makeContext, makeFixture, pathWithout, session, writeArtifacts } from "./helpers.js";

const DIR = `openspec/changes/${CHANGE}`;
const STRICT_ARGS = ["validate", "--type", "change", CHANGE, "--strict", "--no-interactive"];

function validationCalls(fixture: ReturnType<typeof makeFixture>): string[][] {
  return fakeLog(fixture).filter(({ bin, args }) => bin === "openspec" && args[0] === "validate").map(({ args }) => args);
}

function committedFiles(fixture: ReturnType<typeof makeFixture>): string[] {
  return fixture.git("show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean).sort();
}

async function finish(fixture: ReturnType<typeof makeFixture>, extraEnv?: NodeJS.ProcessEnv) {
  const { next } = session(makeContext(fixture, extraEnv ? { extraEnv } : {}));
  await driveToApproachReview(next, fixture);
  return { result: await next({ change_name: CHANGE }), next };
}

for (const publish of [undefined, false]) {
  const mode = publish === false ? "with publishing off" : "with publish omitted";
  test(`on the default branch ${mode} it validates, commits only the change folder, and pushes nothing`, async () => {
    const fixture = makeFixture({ remote: true });
    fixture.write("unrelated.txt", "staged but not part of the define\n");
    fixture.git("add", "unrelated.txt");
    const { next } = session(makeContext(fixture));
    await driveToApproachReview(next, fixture);
    const remoteBefore = fixture.git("ls-remote", "origin", "refs/heads/main");

    const result = await next(publish === undefined ? { change_name: CHANGE } : { change_name: CHANGE, publish });
    assert.equal(result.isError, undefined, result.text);
    assert.equal(fixture.git("branch", "--show-current"), "main");
    const sha = fixture.git("rev-parse", "--short", "HEAD");
    assert.ok(result.text.includes(`Committed ${sha}`));
    assert.ok(result.text.includes("unrelated.txt"));
    assert.equal(fixture.git("log", "-1", "--format=%s"), `chore: add change documents for ${CHANGE}`);
    assert.deepEqual(committedFiles(fixture), [
      `${DIR}/.define-openspec-change.json`,
      `${DIR}/.openspec.yaml`,
      `${DIR}/design.md`,
      `${DIR}/proposal.md`,
      `${DIR}/specs/reading-time/spec.md`,
      `${DIR}/test-plan.md`,
    ]);
    assert.equal(fixture.git("diff", "--cached", "--name-only"), "unrelated.txt", "other staged work stays staged");
    assert.equal(fixture.git("ls-remote", "origin", "refs/heads/main"), remoteBefore, "main was not pushed");
    assert.equal(fakeLog(fixture).some((entry) => entry.bin === "gh"), false);

    const state = JSON.parse(fixture.git("show", `HEAD:${DIR}/${STATE_FILE}`));
    assert.equal(state.status, "complete");
    assert.equal(state.current_step, null);
    assert.ok(state.completed_at);
    assert.ok(state.steps["approach-review"].completed_at);
    assert.deepEqual(validationCalls(fixture), [STRICT_ARGS, STRICT_ARGS]);
  });
}

test("publishing off on a feature branch commits the change without pushing or calling gh", async () => {
  const branch = "feat/reading-time";
  const fixture = makeFixture({ remote: true, branch });
  const { next } = session(makeContext(fixture));
  await driveToApproachReview(next, fixture);
  const parent = fixture.git("rev-parse", "HEAD");
  fixture.write("unrelated.txt", "keep staged\n");
  fixture.git("add", "unrelated.txt");

  const result = await next({ change_name: CHANGE, publish: false });
  assert.equal(result.isError, undefined, result.text);
  assert.match(result.text, /committed on feat\/reading-time and were not pushed/);
  assert.match(result.text, /carry out the rest/i);
  assert.equal(fixture.git("rev-parse", "HEAD^"), parent);
  assert.equal(fixture.git("rev-parse", branch), fixture.git("rev-parse", "HEAD"));
  const files = committedFiles(fixture);
  assert.ok(files.includes(`${DIR}/proposal.md`));
  assert.ok(files.every((file) => file.startsWith(`${DIR}/`)));
  assert.equal(fixture.git("diff", "--cached", "--name-only"), "unrelated.txt");
  assert.equal(fixture.git("ls-remote", "origin", `refs/heads/${branch}`), "");
  assert.equal(fakeLog(fixture).some(({ bin }) => bin === "gh"), false);
  assert.equal(fixture.events().find(({ event }) => event === "finished")?.outcome, "unpublished");
  assert.deepEqual(validationCalls(fixture), [STRICT_ARGS, STRICT_ARGS]);
});

test("on a feature branch it pushes the branch and opens a pull request against the default branch", async () => {
  const fixture = makeFixture({ remote: true, branch: "feat/reading-time" });
  const hook = join(fixture.repo, ".git", "hooks", "pre-push");
  writeFileSync(hook, `#!/bin/sh\nprintf '%s\\n' '{"bin":"push","args":[]}' >> "$FAKE_LOG"\n`, { mode: 0o755 });
  const { next } = session(makeContext(fixture));
  await driveToApproachReview((stepArgs) => next({ ...stepArgs, publish: false }), fixture);
  const result = await next({ change_name: CHANGE });
  assert.equal(result.isError, undefined, result.text);
  assert.match(
    result.text,
    /Pushed feat\/reading-time to origin and opened a pull request against main: https:\/\/github\.com\/example\/fixture\/pull\/7/,
  );
  assert.equal(fixture.git("ls-remote", "origin", "refs/heads/feat/reading-time").split("\t")[0], fixture.git("rev-parse", "HEAD"));
  assert.equal(fixture.git("rev-parse", "--abbrev-ref", "@{upstream}"), "origin/feat/reading-time");
  const publication = fakeLog(fixture).filter(({ bin }) => bin === "push" || bin === "gh");
  assert.deepEqual(publication.map(({ bin }) => bin), ["push", "gh"]);
  const args = defined(publication[1]).args;
  assert.deepEqual(args.slice(0, 8), ["pr", "create", "--base", "main", "--head", "feat/reading-time", "--title", `Define OpenSpec change ${CHANGE}`]);
  assert.equal(args[8], "--body");
  const body = defined(args[9]);
  for (const path of ["proposal.md", "specs/reading-time/spec.md", "design.md", "test-plan.md"]) {
    assert.ok(body.includes(`- \`${DIR}/${path}\``), path);
  }
  assert.ok(body.endsWith(`Validated with \`openspec validate --type change ${CHANGE} --strict\`.`));
  assert.deepEqual(validationCalls(fixture), [STRICT_ARGS, STRICT_ARGS]);
});

test("a push failure is reported once, with the commit kept and no pull request", async () => {
  const fixture = makeFixture({ remote: true, branch: "feat/reading-time" });
  fixture.git("remote", "set-url", "origin", join(fixture.dir, "missing.git"));
  const { next } = session(makeContext(fixture));
  await driveToApproachReview(next, fixture);

  const result = await next({ change_name: CHANGE });
  assert.match(result.text, /Committed [0-9a-f]+ "chore: add change documents for add-reading-time"/);
  assert.match(result.text, /Push failed:/);
  assert.equal(fakeLog(fixture).some((entry) => entry.bin === "gh" && entry.args[0] === "pr"), false);
  assert.equal(fixture.git("log", "-1", "--format=%s"), `chore: add change documents for ${CHANGE}`);

  const again = await next({ change_name: CHANGE });
  assert.match(again.text, /is already defined/, "a later call does not retry the push");
});

for (const failure of ["GraphQL: pull request create failed", "To get started with GitHub CLI, please run: gh auth login"]) {
  test(`a pull request failure is reported after the push: ${failure}`, async () => {
    const fixture = makeFixture({ remote: true, branch: "feat/reading-time" });
    const { result, next } = await finish(fixture, { FAKE_GH_FAIL: failure });

    assert.equal(result.isError, undefined, result.text);
    assert.match(result.text, /Pushed feat\/reading-time to origin, but opening the pull request against main failed/);
    assert.equal(result.text.split(failure).length, 2, "the failure appears once");
    assert.equal(fixture.git("ls-remote", "origin", "refs/heads/feat/reading-time").split("\t")[0], fixture.git("rev-parse", "HEAD"));
    assert.equal(fixture.events().find(({ event }) => event === "finished")?.outcome, "pr_failed");
    await next({ change_name: CHANGE });
    assert.equal(fakeLog(fixture).filter((entry) => entry.bin === "gh").length, 1);
  });
}

for (const recordedDefault of [true, false]) {
  test(`INTEG-1: pushes without gh with ${recordedDefault ? "a local" : "only a remote"} default branch record`, async () => {
    const branch = "feat/reading-time";
    const fixture = makeFixture({ remote: true, branch });
    if (!recordedDefault) fixture.git("symbolic-ref", "--delete", "refs/remotes/origin/HEAD");
    const { result } = await finish(fixture, { PATH: pathWithout(fixture, ["gh"]) });
    assert.equal(result.isError, undefined, result.text);
    assert.match(result.text, /Pushed feat\/reading-time to origin\. Open the pull request from feat\/reading-time against main/);
    assert.equal(fakeLog(fixture).some(({ bin }) => bin === "gh"), false);
    assert.equal(fixture.git("ls-remote", "origin", `refs/heads/${branch}`).split("\t")[0], fixture.git("rev-parse", "HEAD"));
    assert.equal(fixture.events().find(({ event }) => event === "finished")?.outcome, "pr_skipped");
  });
}

test("INTEG-1: commits without pushing when the remote cannot identify its default branch", async () => {
  const branch = "feat/reading-time";
  const fixture = makeFixture({ remote: true, branch });
  fixture.git("symbolic-ref", "--delete", "refs/remotes/origin/HEAD");
  fixture.git(`--git-dir=${fixture.remote}`, "symbolic-ref", "HEAD", "refs/heads/nonexistent");
  const { result } = await finish(fixture, { PATH: pathWithout(fixture, ["gh"]) });
  assert.equal(result.isError, undefined, result.text);
  assert.match(result.text, /feat\/reading-time was not pushed/);
  assert.equal(fixture.events().find(({ event }) => event === "finished")?.outcome, "unknown_default");
  assert.equal(fixture.git("log", "-1", "--format=%s"), `chore: add change documents for ${CHANGE}`);
  assert.equal(fixture.git("ls-remote", "origin", `refs/heads/${branch}`), "");
});

test("INTEG-1: a feature branch without origin commits only", async () => {
  const fixture = makeFixture({ branch: "feat/reading-time" });
  const { result } = await finish(fixture);
  assert.equal(result.isError, undefined, result.text);
  assert.equal(fixture.events().find(({ event }) => event === "finished")?.outcome, "no_origin");
  assert.equal(fixture.events().find(({ event }) => event === "finished")?.base, "main");
  assert.equal(fixture.git("log", "-1", "--format=%s"), `chore: add change documents for ${CHANGE}`);
  assert.equal(fakeLog(fixture).some(({ bin }) => bin === "gh"), false);
});

test("a repository with no remote on main commits only", async () => {
  const fixture = makeFixture();
  const { result } = await finish(fixture);
  assert.match(result.text, /On the default branch main, so nothing was pushed\./);
  assert.equal(fixture.git("remote"), "");
});

test("INTEG-4: finish refuses a strict warning or a missing artifact without committing", async () => {
  const fixture = makeFixture();
  const context = makeContext(fixture);
  const { next } = session(context);
  await driveToApproachReview(next, fixture);
  const head = fixture.git("rev-parse", "HEAD");
  const before = fixture.read(`${DIR}/${STATE_FILE}`);
  const warning = "ADDED requirement description exceeds 500 characters";
  const spec = `${DIR}/specs/reading-time/spec.md`;
  const goodSpec = fixture.read(spec);
  fixture.write(spec, goodSpec.replace("The page SHALL show minutes.", `The page SHALL show ${"x".repeat(510)}.`));
  context.env.FAKE_OPENSPEC_VALIDATE_WARNING = warning;
  const result = await next({ change_name: CHANGE });
  assert.equal(result.isError, true);
  assert.ok(result.text.includes(`openspec validate --type change ${CHANGE} --strict`));
  assert.ok(result.text.includes(warning));
  assert.equal(fixture.git("rev-parse", "HEAD"), head);
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), before);

  delete context.env.FAKE_OPENSPEC_VALIDATE_WARNING;
  fixture.write(spec, goodSpec);
  fixture.write(`${DIR}/design.md`, "");
  const missing = await next({ change_name: CHANGE });
  assert.equal(missing.isError, true);
  assert.ok(missing.text.includes(`a non-empty ${DIR}/design.md`));
  assert.equal(fixture.git("rev-parse", "HEAD"), head);
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), before);
  assert.deepEqual(validationCalls(fixture), [STRICT_ARGS, STRICT_ARGS, STRICT_ARGS]);
});

test("a failed commit restores the state file and unstages the change", async () => {
  const fixture = makeFixture();
  const hook = join(fixture.repo, ".git", "hooks", "pre-commit");
  writeFileSync(hook, "#!/bin/sh\necho 'hook says no' >&2\nexit 1\n");
  chmodSync(hook, 0o755);
  const { next } = session(makeContext(fixture));
  await driveToApproachReview(next, fixture);
  const before = fixture.read(`${DIR}/${STATE_FILE}`);

  const result = await next({ change_name: CHANGE });
  assert.equal(result.isError, true);
  assert.match(result.text, /committing openspec\/changes\/add-reading-time\/ failed[\s\S]*hook says no/);
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), before);
  assert.equal(fixture.git("diff", "--cached", "--name-only"), "");
  assert.equal(fixture.git("log", "-1", "--format=%s"), "initial");
});

test("with publishing off a rejected commit restores state and staged entries and can be retried", async () => {
  const branch = "feat/reading-time";
  const fixture = makeFixture({ remote: true, branch });
  const hook = join(fixture.repo, ".git", "hooks", "pre-commit");
  writeFileSync(hook, "#!/bin/sh\nexit 1\n");
  chmodSync(hook, 0o755);
  const { next } = session(makeContext(fixture));
  await driveToApproachReview(next, fixture);
  fixture.write(`${DIR}/design.md`, "staged version\n");
  fixture.git("add", `${DIR}/design.md`);
  fixture.write(`${DIR}/design.md`, "later edit\n");
  const before = fixture.read(`${DIR}/${STATE_FILE}`);
  const head = fixture.git("rev-parse", "HEAD");

  const result = await next({ change_name: CHANGE, publish: false });
  assert.equal(result.isError, true);
  assert.equal(fixture.git("rev-parse", "HEAD"), head);
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), before);
  assert.equal(fixture.git("show", `:${DIR}/design.md`), "staged version");
  assert.equal(fixture.read(`${DIR}/design.md`), "later edit\n");
  assert.equal(fixture.git("diff", "--cached", "--name-only").trim(), `${DIR}/design.md`);
  assert.equal(fixture.git("ls-remote", "origin", `refs/heads/${branch}`), "");
  assert.equal(fakeLog(fixture).some(({ bin }) => bin === "gh"), false);

  unlinkSync(hook);
  const retry = await next({ change_name: CHANGE, publish: false });
  assert.equal(retry.isError, undefined, retry.text);
  assert.equal(fixture.git("rev-parse", "HEAD^"), head);
  assert.equal(fixture.git("show", `HEAD:${DIR}/design.md`), "later edit");
  assert.equal(fixture.git("ls-remote", "origin", `refs/heads/${branch}`), "");
});

test("a merge conflict in the change folder is refused before the index changes", async () => {
  const fixture = makeFixture();
  const { next } = session(makeContext(fixture));
  await driveToApproachReview(next, fixture);
  const blob = fixture.git("hash-object", "-w", `${DIR}/design.md`);
  const stages = [1, 2, 3].map((stage) => `100644 ${blob} ${stage}\t${DIR}/design.md\n`).join("");
  execFileSync("git", ["update-index", "--index-info"], { cwd: fixture.repo, env: fixture.env, input: stages });
  const before = fixture.read(`${DIR}/${STATE_FILE}`);

  const result = await next({ change_name: CHANGE });
  assert.equal(result.isError, true);
  assert.match(result.text, /^Refused: openspec\/changes\/add-reading-time\/ has unresolved merge conflicts \(openspec\/changes\/add-reading-time\/design\.md\)/);
  assert.equal(fixture.git("ls-files", "-u", "--", `${DIR}/design.md`).split("\n").length, 3, "the conflict stages are kept");
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), before);
  assert.equal(fixture.git("log", "-1", "--format=%s"), "initial");
});

test("the push runs with git terminal prompts off", async () => {
  const fixture = makeFixture({ remote: true, branch: "feature/define" });
  const seen = join(fixture.dir, "prompt-setting.txt");
  const hook = join(fixture.repo, ".git", "hooks", "pre-push");
  writeFileSync(hook, `#!/bin/sh\nprintf '%s' "$GIT_TERMINAL_PROMPT" > '${seen}'\n`);
  chmodSync(hook, 0o755);
  const { next } = session(makeContext(fixture));
  await driveToApproachReview(next, fixture);
  await next({ change_name: CHANGE });
  assert.equal(readFileSync(seen, "utf8"), "0");
});

const staged = (fixture: Fixture) => {
  fixture.write("README.md", "staged\n");
  fixture.git("add", "README.md");
  fixture.write("README.md", "unstaged\n");
};

test("INTEG-4: real git snapshots report exact changed paths or unknown", async () => {
  const cases: Array<[string[], (fixture: Fixture) => void, ((fixture: Fixture) => void)?]> = [
    [["README.md"], (f) => f.write("README.md", "edited")],
    [["new file\nname"], (f) => f.write("new file\nname", "added")],
    [["README.md"], (f) => rmSync(join(f.repo, "README.md"))],
    [["README.md"], (f) => { f.write("README.md", "indexed"); f.git("add", "README.md"); }],
    [["link"], (f) => { rmSync(join(f.repo, "link")); symlinkSync("changed", join(f.repo, "link")); }, (f) => symlinkSync("old", join(f.repo, "link"))],
    [["README.md", "new"], (f) => f.git("mv", "README.md", "new")],
    [["HEAD", "README.md"], (f) => { f.write("README.md", "commit"); f.git("commit", "-qam", "next"); }],
    [[], () => {}, addDirtySubmodule],
    [["nested"], advanceSubmodule, addDirtySubmodule],
    [["README.md"], (f) => f.write("README.md", "edited twice"), (f) => f.write("README.md", "edited")],
    [["README.md"], (f) => chmodSync(join(f.repo, "README.md"), 0o755), (f) => f.write("README.md", "edited")],
    [["README.md"], (f) => { f.write("README.md", "staged again"); f.git("add", "README.md"); f.write("README.md", "unstaged\n"); }, staged],
  ];
  for (const [changed_paths, mutate, prepare] of cases) {
    const fixture = makeFixture();
    const options = { cwd: fixture.repo, env: fixture.env };
    prepare?.(fixture);
    const before = await snapshotTree(options);
    mutate(fixture);
    const after = await snapshotTree(options);
    const result = await compareTrees(before, after, options);
    assert.deepEqual(result, changed_paths.length > 0 ? { working_tree: "changed", changed_paths } : { working_tree: "unchanged" });
  }
  const unavailable = makeFixture();
  const outside = { cwd: unavailable.dir, env: unavailable.env };
  const inside = { cwd: unavailable.repo, env: unavailable.env };
  const before = await snapshotTree(inside);
  rmSync(join(unavailable.repo, ".git"), { recursive: true });
  const failed = await snapshotTree(inside);
  assert.ok(before);
  assert.equal(failed, undefined);
  assert.equal(await snapshotTree(outside), undefined);
  assert.deepEqual(await compareTrees(before, failed, inside), { working_tree: "unknown" });
  assert.deepEqual(await compareTrees(failed, before, inside), { working_tree: "unknown" });
  const fixture = makeFixture();
  const { calls } = session(makeContext(fixture, {
    extraEnv: { FAKE_REVIEWERS: JSON.stringify({ codex: { write: "reviewer-written" } }) },
  }));
  const result = JSON.parse((await calls.start("review")).text);
  assert.equal(result.working_tree, "changed");
  assert.deepEqual(result.changed_paths, ["reviewer-written"]);
});

test("an existing log folder forces a new crosscheck ID without altering prior logs", () => {
  const fixture = makeFixture();
  const context = makeContext(fixture);
  const taken = "cc-01234567";
  const occupied = join(repoLogDir(context, fixture.repo), taken);
  mkdirSync(occupied, { recursive: true });
  const previousLog = join(occupied, "prompt.txt");
  writeFileSync(previousLog, "prior review");
  const reserved = reserveLogDir(context, fixture.repo, taken);
  assert.notEqual(reserved.id, taken);
  assert.equal(reserved.dir, join(repoLogDir(context, fixture.repo), reserved.id));
  assert.equal(statSync(reserved.dir).mode & 0o777, 0o700);
  assert.equal(readFileSync(previousLog, "utf8"), "prior review");
});

test("INTEG-2: a temp path inside the working tree uses the external private log base", async () => {
  const fixture = makeFixture();
  const alias = join(fixture.dir, "repo-alias");
  symlinkSync(fixture.repo, alias);
  const context = makeContext(fixture, { logBase: join(alias, "temp-logs") });
  const { calls } = session(context);
  const result = JSON.parse((await calls.start("review")).text);
  assert.equal(result.status, "succeeded");
  assert.equal(result.working_tree, "unchanged");
  assert.equal(fixture.git("status", "--porcelain"), "");
  const directory = repoLogDir(context, fixture.repo);
  assert.equal(statSync(join(directory, result.crosscheck_id)).mode & 0o777, 0o700);
  rmSync(directory, { recursive: true });
});

test("INTEG-2: quick no-specs defines skip specs and still validate and require other artifacts at finish", async () => {
  const fixture = makeFixture({ remote: true, branch: "feat/refactor" });
  const { next } = session(makeContext(fixture));
  await next({ change_name: CHANGE, start: true, mode: "quick" });
  fixture.write(`${DIR}/.openspec.yaml`, "skip_specs: true\n");
  const artifacts = ["proposal.md", "design.md", "test-plan.md"];
  const head = fixture.git("rev-parse", "HEAD");
  for (const [artifact, step] of [["proposal.md", "design"], ["design.md", "test-plan"], ["test-plan.md", "approach-review"]]) {
    for (const content of [undefined, ""]) {
      if (content !== undefined) {
        fixture.write(`${DIR}/${artifact}`, content);
      }
      const refusal = await next();
      assert.equal(refusal.isError, true);
      assert.ok(refusal.text.includes(`${DIR}/${artifact}`));
    }
    fixture.write(`${DIR}/${artifact}`, `Fixture for ${artifact}\n`);
    assert.ok((await next()).text.startsWith(`Continuing to step "${step}"`));
  }

  for (const artifact of artifacts) {
    rmSync(join(fixture.repo, DIR, artifact));
    const refused = await next({ publish: false });
    assert.equal(refused.isError, true);
    assert.ok(refused.text.includes(`${DIR}/${artifact}`));
    assert.equal(fixture.git("rev-parse", "HEAD"), head);
    fixture.write(`${DIR}/${artifact}`, "Restored fixture\n");
  }
  const declaration = `${DIR}/.openspec.yaml`;
  const state = fixture.read(`${DIR}/${STATE_FILE}`);
  fixture.write(declaration, "skip_specs: [\n");
  const unreadable = await next({ publish: false });
  assert.equal(unreadable.isError, true);
  assert.ok(unreadable.text.includes(declaration));
  assert.equal(fixture.git("rev-parse", "HEAD"), head);
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), state);
  fixture.write(declaration, "skip_specs: true\n");

  const finished = await next({ publish: false });
  assert.equal(finished.isError, undefined, finished.text);
  assert.deepEqual(validationCalls(fixture), Array(4).fill(STRICT_ARGS));
  assert.deepEqual(committedFiles(fixture), [STATE_FILE, ".openspec.yaml", ...artifacts].sort().map((file) => `${DIR}/${file}`));
  assert.equal(JSON.parse(fixture.git("show", `HEAD:${DIR}/${STATE_FILE}`)).steps.specs, undefined);
});

test("INTEG-2: interactive defines still require a non-empty capability spec with skip_specs set", async () => {
  const fixture = makeFixture();
  const { next } = session(makeContext(fixture));
  await next({ change_name: CHANGE, start: true, mode: "interactive" });
  fixture.write(`${DIR}/.openspec.yaml`, "skip_specs: true\n");
  writeArtifacts(fixture, CHANGE, "proposal");
  assert.match((await next()).text, /^Continuing to step "specs"/);
  for (const empty of [false, true]) {
    if (empty) {
      fixture.write(`${DIR}/specs/example/spec.md`, "");
    }
    const result = await next();
    assert.equal(result.isError, true);
    assert.ok(result.text.includes(`${DIR}/specs/<capability>/spec.md`));
  }
  assert.equal(JSON.parse(fixture.read(`${DIR}/${STATE_FILE}`)).current_step, "specs");
});

for (const [mode, skipSpecs] of [["interactive", false], ["interactive", true], ["quick", false]] as const) {
  test(`finish refuses a removed or empty spec in ${mode} mode (skip_specs: ${skipSpecs})`, async () => {
    const fixture = makeFixture();
    const { next } = session(makeContext(fixture));
    await driveToApproachReview((args) => next({ ...args, mode }), fixture);
    fixture.write(`${DIR}/.openspec.yaml`, `skip_specs: ${skipSpecs}\n`);
    const head = fixture.git("rev-parse", "HEAD");
    const state = fixture.read(`${DIR}/${STATE_FILE}`);
    const spec = `${DIR}/specs/reading-time/spec.md`;
    rmSync(join(fixture.repo, spec));
    for (const empty of [false, true]) {
      if (empty) fixture.write(spec, "");
      const result = await next({ publish: false });
      assert.equal(result.isError, true);
      assert.ok(result.text.includes(`${DIR}/specs/<capability>/spec.md`));
      assert.equal(fixture.git("rev-parse", "HEAD"), head);
      assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), state);
    }
  });
}

test("quick proposal completion refuses invalid YAML without advancing", async () => {
  const fixture = makeFixture();
  const { next } = session(makeContext(fixture));
  await next({ change_name: CHANGE, start: true, mode: "quick" });
  writeArtifacts(fixture, CHANGE, "proposal");
  fixture.write(`${DIR}/.openspec.yaml`, "skip_specs: [\n");
  const state = fixture.read(`${DIR}/${STATE_FILE}`);
  const result = await next();
  assert.equal(result.isError, true);
  assert.ok(result.text.includes(`${DIR}/.openspec.yaml`));
  assert.equal(fixture.read(`${DIR}/${STATE_FILE}`), state);
});

test("quick finish keeps the commit local even when publish is requested", async () => {
  const fixture = makeFixture({ remote: true, branch: "feat/refactor" });
  const { next } = session(makeContext(fixture));
  await driveToApproachReview((args) => next({ ...args, mode: "quick" }), fixture);
  const finished = await next({ publish: true });
  assert.equal(finished.isError, undefined, finished.text);
  assert.ok(committedFiles(fixture).includes(`${DIR}/proposal.md`));
  assert.equal(fixture.git("ls-remote", "origin", "refs/heads/feat/refactor"), "");
  assert.equal(fakeLog(fixture).some(({ bin }) => bin === "gh"), false);
});

test("quick declaration skips specs only for an explicit YAML boolean true", () => {
  const fixture = makeFixture();
  assert.deepEqual(specsDeclaration(fixture.repo, CHANGE, "quick"), { skipSpecs: false });
  for (const content of ["schema: spec-driven", "skip_specs: false", 'skip_specs: "true"', "skip_specs: true"]) {
    fixture.write(`${DIR}/.openspec.yaml`, content);
    assert.deepEqual(specsDeclaration(fixture.repo, CHANGE, "quick"), { skipSpecs: content === "skip_specs: true" });
  }
});
