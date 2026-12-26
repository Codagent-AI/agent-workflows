import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, relative } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { childEnv, detectLead, SESSION_ENV_VARS } from "../src/acpx.js";
import { ACPX_REQUIREMENT, supportedVersion } from "../src/version.js";
import { snapshotOf } from "../src/call.js";
import { chooseCrosscheck, readConfig } from "../src/config.js";
import { repoLogDir, waitMsFromEnv } from "../src/context.js";
import { descendantGroups } from "../src/reviewer.js";
import { readReview, reviewOutcome } from "../src/reviewoutcome.js";
import { CHANGE, defined, fakeLog, type Fixture, makeContext, makeFixture, pathWithout, session, writeConfig } from "./helpers.js";

const config = (...names: string[]) =>
  `human-workflows:\n  crosscheck:\n${names.map((cli) => `    - cli: ${cli}\n`).join("")}`;

function parse(result: { text: string }) {
  return JSON.parse(result.text);
}

async function settled(calls: ReturnType<typeof session>["calls"], id: string) {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const result = await calls.get(id);
    if (parse(result).status !== "running") return result;
  }
  return assert.fail(`crosscheck ${id} did not settle`);
}

function launches(fixture: Fixture) {
  return fakeLog(fixture).filter(({ bin }) => bin === "acpx");
}

function byAgent(fixture: Fixture) {
  return Object.fromEntries(launches(fixture).map((launch) => [launch.agent, launch]));
}

test("config accepts named agents and optional data, and rejects each invalid list", () => {
  const fixture = makeFixture({ config: `${config("gemini", "agy")}      model: gemini-4-neon\n      effort: low\n` });
  const read = () => readConfig(fixture.env);
  const result = read();
  assert.ok(result.ok);
  assert.deepEqual(result.crosscheck, [
    { cli: "gemini", effort: "high" },
    { cli: "agy", model: "gemini-4-neon", effort: "low" },
  ]);
  for (const [contents, expected] of [
    ["human-workflows:\n  crosscheck: []\n", /one entry per CLI/],
    [config("codex", "codex"), /more than one entry/],
    [`${config("claude")}      command: shell\n`, /unknown keys: command/],
    ...["-option", "run shell", "Codex", "a_b"].map((name) => [config(name), /must start with a lowercase letter/] as const),
  ] as const) {
    writeConfig(fixture, contents);
    const invalid = read();
    assert.ok(!invalid.ok);
    assert.equal(invalid.reason, "invalid");
    assert.match(invalid.message, expected);
  }
});

test("reviewer selection follows lead and local availability rules", () => {
  const fixture = makeFixture();
  const entries = ["claude", "codex", "agy", "gemini"].map((cli) => ({ cli, effort: "high" }));
  const env = { PATH: pathWithout(fixture, ["agy"]) };
  assert.equal(detectLead("codex-client", { CLAUDECODE: "1" }), "codex");
  assert.equal(detectLead("another", { CLAUDECODE: "1" }), "claude");
  assert.equal(detectLead("another", {}), undefined);
  assert.deepEqual(childEnv({ CLAUDECODE: "1", CLAUDE_CONFIG_DIR: "/fixture" }), { DEFINE_OPENSPEC_CHANGE_CHILD: "1", CLAUDE_CONFIG_DIR: "/fixture" });
  assert.deepEqual(chooseCrosscheck(entries, "codex", env).map(({ entry }) => entry.cli), ["claude", "gemini"]);
  assert.deepEqual(chooseCrosscheck(entries, undefined, env).map(({ entry }) => entry.cli), ["claude", "codex", "gemini"]);
  assert.deepEqual(chooseCrosscheck(entries.slice(0, 3), "codex", { PATH: pathWithout(fixture, ["agy", "claude"]) }), [{ entry: entries[1], executable: { variable: "CODEX_PATH", path: join(fixture.dir, "bin-without-agy-claude", "codex") } }]);
  assert.deepEqual(chooseCrosscheck(entries.slice(0, 3), "codex", { PATH: "" }), []);
});

const executableVariables = new Map([["claude", "CLAUDE_CODE_EXECUTABLE"], ["codex", "CODEX_PATH"]]);

function assertExecutable(context: ReturnType<typeof makeContext>, id: string, launch: ReturnType<typeof launches>[number], path?: string) {
  const batch = join(repoLogDir(context, defined(launch.cwd)), id);
  const reviewerDir = defined(readdirSync(batch).find((dir) => dir.endsWith(`-${launch.agent}`)));
  const command = JSON.parse(readFileSync(join(batch, reviewerDir, "command.json"), "utf8"));
  const variable = executableVariables.get(defined(launch.agent));
  if (variable) {
    assert.equal(launch.env?.[variable], path);
  } else {
    for (const name of executableVariables.values()) assert.equal(launch.env?.[name], undefined);
  }
  assert.deepEqual(command.executable, variable ? { variable, path } : undefined);
}

test("INTEG-1: all launches use the exact acpx command, cwd, environment and stdin", async (t) => {
  const fixture = makeFixture({
    config: `human-workflows:
  crosscheck:
    - {cli: claude, model: opus, effort: low}
    - {cli: codex, model: gpt-6-astra, effort: medium}
    - {cli: agy, model: gemini-4-neon, effort: high}
    - {cli: gemini, effort: high}
`,
  });
  t.after(() => rmSync(fixture.dir, { recursive: true }));
  const prompt = `${"α\n".repeat(60_000)}  `;
  const extraEnv = Object.fromEntries(SESSION_ENV_VARS.filter((key) => key !== "CLAUDECODE").map((key) => [key, "session"]));
  const context = makeContext(fixture, { client: "codex", extraEnv });
  const { calls } = session(context);
  const result = parse(await calls.start(prompt, join(fixture.repo, "openspec")));
  assert.equal(result.status, "succeeded");
  const fromClaude = await session(makeContext(fixture, { client: "claude", extraEnv })).calls.start(prompt, join(fixture.repo, "openspec"));
  assert.equal(parse(fromClaude).status, "succeeded");
  const captured = byAgent(fixture);
  for (const [agent, args] of Object.entries({
    claude: ["--model", "opus", "claude", "exec", "-f", "-", "--config-option", "effort=low"],
    codex: ["--model", "gpt-6-astra", "codex", "exec", "-f", "-", "--config-option", "reasoning_effort=medium"],
    agy: ["--model", "gemini-4-neon", "--agent", "agy acp", "exec", "-f", "-", "--config-option", "thought_level=high"],
    gemini: ["gemini", "exec", "-f", "-"],
  })) {
    const launch = defined(captured[agent], agent);
    const id = agent === "claude" ? result.crosscheck_id : parse(fromClaude).crosscheck_id;
    assertExecutable(context, id, launch, executableVariables.has(agent) ? join(fixture.dir, "bin", agent) : undefined);
    assert.equal(launch.cwd, fixture.repo);
    assert.equal(launch.prompt, prompt);
    assert.deepEqual(launch.args, [
      "--format", "json", "--json-strict", "--suppress-reads", "--approve-all", "--timeout", "3660", "--cwd", fixture.repo, ...args,
    ]);
    assert.equal(launch.env?.DEFINE_OPENSPEC_CHANGE_CHILD, "1");
    assert.ok(SESSION_ENV_VARS.every((key) => launch.env?.[key] === undefined));
  }
  assert.equal(result.reviewers.find(({ cli }: { cli: string }) => cli === "gemini").effort, "not applied (high)");
  assert.equal(parse(await calls.start("portable review", fixture.dir)).working_tree, "unknown");
  for (const launch of launches(fixture).slice(6)) {
    assert.equal(launch.cwd, fixture.dir);
    assert.equal(launch.args[launch.args.indexOf("--cwd") + 1], fixture.dir);
  }
});

test("INTEG-2: non-lead reviewers overlap and a slow result can be polled", async () => {
  const fixture = makeFixture({ config: config("claude", "codex", "agy") });
  const { calls } = session(makeContext(fixture, {
    waitMs: 10,
    extraEnv: { FAKE_REVIEWERS: JSON.stringify({ agy: { delay: 350 }, codex: { delay: 350 } }) },
  }));
  const pending = parse(await calls.start("review"));
  assert.equal(pending.status, "running");
  assert.match(pending.crosscheck_id, /^cc-[a-f\d]{8}$/);
  assert.equal(typeof pending.elapsed, "string");
  assert.equal(pending.working_tree, undefined);
  assert.equal(pending.changed_paths, undefined);
  assert.equal(pending.reviewers.length, 2);
  for (const reviewer of pending.reviewers) {
    assert.equal(reviewer.status, "running");
    assert.equal(typeof reviewer.elapsed, "string");
    assert.equal(reviewer.response, undefined);
  }
  const end = parse(await settled(calls, pending.crosscheck_id));
  assert.equal(end.status, "succeeded");
  assert.deepEqual(end.reviewers.map(({ cli, model, effort }: { cli: string; model: string; effort: string }) => [cli, model, effort]), [
    ["codex", "default", "high"], ["agy", "default", "high"],
  ]);
  const starts = launches(fixture).map(({ started }) => defined(started));
  const ends = fakeLog(fixture).filter(({ bin }) => bin === "review-end").map(({ ended }) => defined(ended));
  assert.ok(Math.max(...starts) < Math.min(...ends));
});

test("INTEG-1: CLI overrides, symlinks, relative PATH and reviewer availability", async (t) => {
  const fixture = makeFixture({ config: config("claude", "codex", "agy") });
  t.after(() => rmSync(fixture.dir, { recursive: true }));
  const bin = pathWithout(fixture, ["agy", "codex", "claude"]);
  const linkedBin = join(fixture.dir, "linked-bin");
  mkdirSync(linkedBin);
  const link = join(linkedBin, "claude");
  symlinkSync(join(fixture.dir, "bin", "claude"), link);
  const all = defined(fixture.env.PATH);
  const withLink = [relative(process.cwd(), linkedBin), bin].join(delimiter);
  const cases = [
    { client: "codex", PATH: all, variable: "CLAUDE_CODE_EXECUTABLE", override: " /custom/claude ", expected: " /custom/claude ", agent: "claude" },
    { client: "claude", PATH: all, variable: "CODEX_PATH", override: "/custom/codex", expected: "/custom/codex", agent: "codex" },
    { client: "claude", PATH: bin, variable: "CODEX_PATH", override: "/custom/codex", expected: "/custom/codex", agent: "codex" },
    { client: "codex", PATH: withLink, variable: "CLAUDE_CODE_EXECUTABLE", override: "  ", expected: link, agent: "claude" },
    { client: "claude", PATH: withLink, variable: "CLAUDE_CODE_EXECUTABLE", override: "", CODEX_PATH: " ", expected: link, agent: "claude" },
  ];
  for (const { client, PATH, variable, override, CODEX_PATH, expected, agent } of cases) {
    const context = makeContext(fixture, { client, extraEnv: { PATH, CODEX_PATH, [variable]: override } });
    const offset = launches(fixture).length;
    const result = parse(await session(context).calls.start("review"));
    assert.equal(result.status, "succeeded");
    const selected = launches(fixture).slice(offset).filter((launch) => launch.agent !== "agy");
    assert.deepEqual(selected.map((launch) => launch.agent), [agent]);
    assert.equal(launches(fixture).slice(offset).some((launch) => launch.agent === "agy"), PATH === all);
    assertExecutable(context, result.crosscheck_id, defined(selected[0]), expected);
  }
});

test("INTEG-2: each crosscheck resolves the CLI again and keeps it through launch", async (t) => {
  const fixture = makeFixture();
  t.after(() => rmSync(fixture.dir, { recursive: true }));
  const earlierBin = join(fixture.dir, "earlier");
  const earlierCli = join(earlierBin, "codex");
  const laterCli = join(fixture.dir, "bin", "codex");
  mkdirSync(earlierBin);
  const context = makeContext(fixture, { extraEnv: {
    PATH: [earlierBin, fixture.env.PATH].join(delimiter),
    FAKE_REVIEWERS: JSON.stringify({ codex: { checkExecutable: true } }),
  } });
  const { calls } = session(context);
  assert.equal(parse(await calls.start("first")).status, "succeeded");
  copyFileSync(laterCli, earlierCli);
  assert.equal(parse(await calls.start("second")).status, "succeeded");
  writeFileSync(join(earlierBin, "git"), [
    "#!/bin/sh",
    'if [ "$1" = status ]; then rm -f -- "$FAKE_REMOVE_CLI"; fi',
    'exec /usr/bin/git "$@"',
  ].join("\n"), { mode: 0o755 });
  context.env.FAKE_REMOVE_CLI = earlierCli;
  const third = parse(await calls.start("third")).reviewers[0];
  assert.equal(third.status, "failed");
  assert.ok(third.error.includes(`CLI file not found: ${earlierCli}`));
  assert.deepEqual(launches(fixture).map(({ env }) => env?.CODEX_PATH), [laterCli, earlierCli, earlierCli]);
});

test("INTEG-2: overlapping starts and steps are refused before they start work", async () => {
  const fixture = makeFixture();
  const { calls, next } = session(makeContext(fixture, {
    waitMs: 10, extraEnv: { FAKE_REVIEWERS: JSON.stringify({ codex: { delay: 180 } }) },
  }));
  const started = calls.start("first");
  const empty = await calls.start(" \n");
  assert.equal(parse(empty).error.code, "invalid_request");
  const overlap = parse(await calls.start("second"));
  assert.equal(overlap.error.code, "crosscheck_in_progress");
  const startingStep = await next({ change_name: CHANGE, start: true });
  assert.equal(startingStep.isError, true);
  assert.ok(startingStep.text.includes(overlap.crosscheck_id));
  const pending = parse(await started);
  assert.equal(pending.crosscheck_id, overlap.crosscheck_id);
  const runningStep = await next({ change_name: CHANGE, start: true });
  assert.equal(runningStep.isError, true);
  assert.ok(runningStep.text.includes(pending.crosscheck_id));
  assert.equal(parse(await settled(calls, pending.crosscheck_id)).status, "succeeded");
  const step = next({ change_name: CHANGE, start: true });
  assert.equal(parse(await calls.start("third")).error.code, "step_in_progress");
  assert.equal((await step).isError, undefined);
  assert.equal(launches(fixture).length, 1);
  assert.equal(parse(await calls.get("missing")).error.code, "unknown_crosscheck");
  assert.equal(parse(await calls.cancel("missing")).error.code, "unknown_crosscheck");
});

test("INTEG-2: private logs are separated across managers", async () => {
  const fixture = makeFixture();
  const context = makeContext(fixture);
  const first = session(context).calls.start("first review");
  const second = session(context).calls.start("second review");
  const results = (await Promise.all([first, second])).map(parse);
  const ids = results.map(({ crosscheck_id }) => crosscheck_id);
  assert.notEqual(ids[0], ids[1]);
  for (const id of ids) {
    const base = repoLogDir(context, fixture.repo);
    const batch = join(base, id);
    const reviewer = join(batch, "1-codex");
    for (const dir of [context.logBase, base, batch, reviewer]) assert.equal(statSync(dir).mode & 0o777, 0o700);
    assert.deepEqual(readdirSync(reviewer).sort(), ["command.json", "events.ndjson", "prompt.txt", "response.txt", "stderr.txt"]);
    for (const file of readdirSync(reviewer)) assert.equal(statSync(join(reviewer, file)).mode & 0o777, 0o600);
  }
  assert.equal(fixture.events().filter(({ event }) => event === "crosscheck_end").length, 2);
});

test("the wait override and minimum acpx version are checked", () => {
  assert.equal(waitMsFromEnv({}), 50_000);
  assert.equal(waitMsFromEnv({ DEFINE_OPENSPEC_CHANGE_WAIT_SECONDS: "0.1" }), 100);
  for (const version of ["0.23.0", "0.23.0+build", "0.100.0", "1.0.0"]) assert.ok(supportedVersion(version, ACPX_REQUIREMENT.minimum), version);
  for (const version of ["0.22.9", "0.23.0-rc.1", "unknown", "0.023.0"]) assert.ok(!supportedVersion(version, ACPX_REQUIREMENT.minimum), version);
});

test("result formatting omits interim answers and sets MCP error only for no successes", () => {
  const now = new Date("2026-11-27T01:01:05Z");
  const startedAt = new Date("2026-11-27T01:00:00Z");
  const batch = { id: "cc-12345678", startedAt };
  const success = {
    entry: { cli: "gemini", effort: "high" },
    startedAt, endedAt: now, outcome: { status: "succeeded", response: "answer" } as const,
  };
  const failure = {
    entry: { cli: "codex", model: "model-id", effort: "low" },
    startedAt, endedAt: now, outcome: { status: "failed", code: "empty_answer", error: "empty" } as const,
  };
  const running = parse(snapshotOf({ ...batch, status: "running", reviewers: [success, failure] }, now));
  assert.deepEqual(running.reviewers, [
    { cli: "gemini", model: "default", effort: "not applied (high)", status: "succeeded", elapsed: "1m 5s" },
    { cli: "codex", model: "model-id", effort: "low", status: "failed", elapsed: "1m 5s" },
  ]);
  assert.equal(running.working_tree, undefined);
  const mixed = snapshotOf({
    ...batch, status: "failed", reviewers: [success, failure],
    tree: { working_tree: "changed", changed_paths: ["changed.md"] },
  }, now);
  assert.equal(mixed.isError, false);
  assert.equal(parse(mixed).reviewers[0].response, "answer");
  assert.deepEqual(parse(mixed).changed_paths, ["changed.md"]);
  assert.equal(snapshotOf({ ...batch, status: "failed", reviewers: [failure] }, now).isError, true);
});
test("review parser joins multi-chunk records and the returned answer stays within its cap", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crosscheck-parser-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const chunk = (text: string) => ({
    method: "session/update", params: { update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } } },
  });
  const other = { id: 8, result: { stopReason: "max_tokens" } };
  writeFileSync(join(dir, "stderr.txt"), `${"padding ".repeat(500)}error tail`);
  const answer = `first\u2028${"second".repeat(200_000)}\u2029third`;
  const log = [
    { id: 7, method: "session/prompt" }, chunk(answer), chunk(" and "), chunk("last"),
    { id: 6, error: { message: "recovered error", data: { details: "recovered detail" } } },
    { id: 7, result: { stopReason: "end_turn" } }, other, { id: 9, error: { message: "fallback error" } },
  ];
  writeFileSync(join(dir, "events.ndjson"), `not json\n${log.map((event) => JSON.stringify(event)).join("\r\n")}`);
  const matched = await readReview(dir);
  assert.equal(matched.answer, `${answer} and last`);
  assert.equal(matched.stop, "end_turn");
  const capped = reviewOutcome({ code: 0 }, matched);
  assert.equal(capped.status, "succeeded");
  assert.equal(capped.response.length, 200_000);
  assert.match(capped.response, /\n\[Answer truncated.*\]$/);
  assert.deepEqual(reviewOutcome({ code: 0 }, { ...matched, answer: "x".repeat(200_000) }), { status: "succeeded", response: "x".repeat(200_000) });
  assert.doesNotMatch(matched.error, /recovered/);
  assert.match(matched.error, /^fallback error\n\.\.\..*error tail$/);
  writeFileSync(join(dir, "events.ndjson"), JSON.stringify(other));
  assert.equal((await readReview(dir)).stop, "max_tokens");
  assert.equal(reviewOutcome({ code: 3, stopped: "canceled" }).status, "canceled");
  assert.deepEqual(reviewOutcome({ code: 0, stopped: "timeout" }), { status: "failed", code: "timeout", error: "Crosscheck reached its time limit." });
});

test("INTEG-3: acpx failures and successful answers survive together", async (t) => {
  const agents = {
    delayed: { delay: 200, answer: "final review", beforeTool: true, trailingUpdate: true },
    unknown: { code: 1, error: "agent is unknown" },
    codex: { checkExecutable: true },
    claude: { code: 1, error: "Claude CLI is too old for this adapter" },
    "bad-model": { code: 1, error: "model is not offered" },
    "bad-effort": { code: 1, error: "unsupported effort" },
    "disabled-exec": { code: 2, error: "exec disabled" },
    timedout: { code: 3 },
    blank: { answer: "" },
    stopped: { stop: "max_tokens" },
    incomplete: { stop: null },
    lastcall: { answer: "before last call", trailingCall: true },
    long: { length: 200_100 },
  };
  const fixture = makeFixture({ config: config(...Object.keys(agents)) });
  t.after(() => rmSync(fixture.dir, { recursive: true }));
  const missing = join(fixture.dir, "missing-codex");
  const old = join(fixture.dir, "bin", "claude");
  const extraEnv = { CODEX_PATH: missing, CLAUDE_CODE_EXECUTABLE: old, FAKE_REVIEWERS: JSON.stringify(agents) };
  const { calls } = session(makeContext(fixture, { extraEnv }));
  const output = await calls.start("review");
  const result = parse(output);
  assert.equal(output.isError, false);
  assert.equal(result.status, "failed");
  assert.equal(result.reviewers.length, Object.keys(agents).length - 1);
  const reviews = Object.fromEntries(result.reviewers.map((review: { cli: string }) => [review.cli, review]));
  for (const agent of ["unknown", "bad-model", "bad-effort", "disabled-exec"] as const) {
    assert.equal(reviews[agent].status, "failed");
    assert.equal(reviews[agent].code, "execution_failed");
    assert.ok(reviews[agent].error.includes(agents[agent].error));
    assert.match(reviews[agent].error, /adapter stderr/);
  }
  assert.equal(reviews.codex.status, "failed");
  assert.equal(reviews.codex.code, "execution_failed");
  assert.ok(reviews.codex.error.includes(`CLI file not found: ${missing}`));
  assert.deepEqual(launches(fixture).filter(({ agent }) => agent === "codex").map(({ env }) => env?.CODEX_PATH), [missing]);
  assert.equal(reviews.timedout.code, "timeout");
  assert.equal(reviews.blank.code, "empty_answer");
  assert.equal(reviews.stopped.code, "stopped");
  assert.match(reviews.stopped.error, /max_tokens/);
  assert.equal(reviews.incomplete.code, "execution_failed");
  assert.equal(reviews.delayed.status, "succeeded");
  assert.equal(reviews.delayed.response, "final review");
  assert.equal(reviews.lastcall.response, "before last call");
  assert.equal(reviews.long.response.length, 200_000);
  assert.match(reviews.long.response, /truncated/);
  writeConfig(fixture, config("claude", "delayed"));
  const incompatible = parse(await session(makeContext(fixture, { client: "codex", extraEnv })).calls.start("review"));
  assert.equal(incompatible.reviewers[0].status, "failed");
  assert.equal(incompatible.reviewers[0].code, "execution_failed");
  assert.ok(incompatible.reviewers[0].error.includes(agents.claude.error));
  assert.equal(incompatible.reviewers[1].status, "succeeded");
  assert.deepEqual(launches(fixture).filter(({ agent }) => agent === "claude").map(({ env }) => env?.CLAUDE_CODE_EXECUTABLE), [old]);
});

test("INTEG-2: a spawn failure becomes launch_failed and sets the MCP error flag", async () => {
  const fixture = makeFixture();
  const { calls } = session(makeContext(fixture));
  assert.equal(await calls.acpx.refusal(fixture.repo, fixture.env), undefined);
  rmSync(join(fixture.dir, "bin", "acpx"));
  const result = await calls.start("review");
  assert.equal(result.isError, true);
  const record = parse(result);
  assert.equal(record.status, "failed");
  assert.equal(record.reviewers[0].status, "failed");
  assert.equal(record.reviewers[0].code, "launch_failed");
  assert.equal(record.reviewers[0].effort, "not applied (high)");
  assert.match(record.reviewers[0].error, /acpx.*ENOENT/);
});

async function ready(fixture: Fixture, expected: string) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const launch = byAgent(fixture)[expected];
    if (launch?.pids) return launch.pids;
    await delay(10);
  }
  return assert.fail(`reviewer ${expected} never started`);
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return !execFileSync("ps", ["-o", "stat=", "-p", String(pid)], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().startsWith("Z");
  } catch {
    return false;
  }
}

async function assertStopped(pids: number[]) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (!pids.some(alive)) return;
    await delay(10);
  }
  assert.fail(`still alive: ${pids.filter(alive).join(", ")}`);
}

async function waitForFastReviewer(calls: ReturnType<typeof session>["calls"], id: string) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const snapshot = parse(await calls.get(id));
    if (snapshot.reviewers.find(({ cli }: { cli: string }) => cli === "fast").status === "succeeded") return;
  }
  assert.fail("fast reviewer did not finish");
}

for (const { action, ignoreTerm } of [
  { action: "cancel", ignoreTerm: true }, { action: "cancel", ignoreTerm: false },
  { action: "timeout", ignoreTerm: true }, { action: "shutdown", ignoreTerm: false },
]) {
  test(`INTEG-3: ${action} stops process groups (acpx ignores SIGTERM: ${ignoreTerm})`, async () => {
    const fixture = makeFixture({ config: config("claude", "slow", "fast") });
    const { calls } = session(makeContext(fixture, {
      waitMs: 20, maxCallMs: action === "timeout" ? 950 : 60_000, killGraceMs: 100,
      extraEnv: { FAKE_REVIEWERS: JSON.stringify({ slow: { ignoreTerm, descendants: true, delay: 8_000 } }) },
    }));
    const pending = parse(await calls.start("review"));
    const pids = await ready(fixture, "slow");
    assert.equal(pids.length, 3);
    await waitForFastReviewer(calls, pending.crosscheck_id);
    if (action === "cancel") {
      await calls.cancel(pending.crosscheck_id);
    } else if (action === "shutdown") {
      await calls.killAll(100);
    }
    const result = parse(await settled(calls, pending.crosscheck_id));
    assert.equal(result.status, action === "timeout" ? "failed" : "canceled");
    const slow = result.reviewers.find(({ cli }: { cli: string }) => cli === "slow");
    assert.equal(slow.status, action === "timeout" ? "failed" : "canceled");
    assert.equal(slow.code, action === "timeout" ? "timeout" : undefined);
    assert.equal(result.reviewers.find(({ cli }: { cli: string }) => cli === "fast").response, "fast review");
    await assertStopped(pids);
  });
}

test("descendant group selection excludes the server group even when a descendant joins it", () => {
  const groups = descendantGroups(200, [
    { pid: 100, parent: 1, group: 90 },
    { pid: 200, parent: 100, group: 200 },
    { pid: 201, parent: 200, group: 90 },
    { pid: 202, parent: 201, group: 202 },
    { pid: 300, parent: 100, group: 300 },
  ], 100);
  assert.deepEqual(groups, [200, 202]);
});

test("INTEG-3: cancellation finds a detached child created after SIGTERM", async (t) => {
  const fixture = makeFixture();
  const { calls } = session(makeContext(fixture, {
    waitMs: 20, killGraceMs: 500,
    extraEnv: { FAKE_REVIEWERS: JSON.stringify({ codex: { lateDescendant: true, delay: 8_000 } }) },
  }));
  const pending = parse(await calls.start("review"));
  const parent = await ready(fixture, "codex");
  const lateChild = () => fakeLog(fixture).find(({ bin }) => bin === "late-descendant")?.pids ?? [];
  t.after(() => {
    for (const pid of [...parent, ...lateChild()].filter(alive)) process.kill(pid, "SIGKILL");
  });
  await calls.cancel(pending.crosscheck_id);
  assert.equal(parse(await settled(calls, pending.crosscheck_id)).status, "canceled");
  assert.equal(lateChild().length, 1);
  await assertStopped([...parent, ...lateChild()]);
});
