import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import type { Cli } from "../src/acpx.js";
import { defaultLogBase, repoLogDir } from "../src/context.js";
import { signal } from "../src/reviewer.js";
import { checkFolderTrust, claudeRecordPath, codexRecordPath } from "../src/trust.js";
import { compareTrees, snapshotTree } from "../src/worktree.js";
import { CHANGE, fakeLog, type Fixture, makeContext, makeFixture, pathWithout, PLUGIN_ROOT, session, writeTrust } from "./helpers.js";

type TextResult = { content: Array<{ type: string; text?: string }>; isError?: boolean };

function text(result: unknown): string {
  return (result as TextResult).content.map((part) => part.text ?? "").join("");
}

async function connect(fixture: ReturnType<typeof makeFixture>, clientName: string, cwd = fixture.repo, extraEnv: Record<string, string> = {}) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(PLUGIN_ROOT, "server.mjs")],
    cwd,
    env: { ...(fixture.env as Record<string, string>), DEFINE_OPENSPEC_CHANGE_WAIT_SECONDS: "0.03", ...extraEnv },
    stderr: "pipe",
  });
  const client = new Client({ name: clientName, version: "0.0.0" });
  await client.connect(transport);
  return client;
}

async function poll(client: Client, crosscheck_id: string) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = JSON.parse(text(await client.callTool({ name: "get_crosscheck", arguments: { crosscheck_id } })));
    if (result.status !== "running") return result;
  }
  return assert.fail(`crosscheck ${crosscheck_id} did not settle`);
}

test("E2E-1: the committed server exposes the four tools and runs, polls and cancels over stdio", async () => {
  const fixture = makeFixture({ config: "human-workflows:\n  crosscheck:\n    - cli: codex\n    - cli: agy\n" });
  const client = await connect(fixture, "claude-code", fixture.repo, {
    FAKE_REVIEWERS: JSON.stringify({ codex: { delay: 400 }, agy: { delay: 400 } }),
  });
  try {
    const tools = new Map((await client.listTools()).tools.map((tool) => [tool.name, tool]));
    assert.deepEqual([...tools.keys()].sort(), ["cancel_crosscheck", "crosscheck", "get_crosscheck", "next_step"]);
    const manifest = JSON.parse(readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8")) as { version: string };
    assert.equal(client.getServerVersion()?.version, manifest.version);
    assert.equal(tools.get("next_step")?.annotations?.destructiveHint, true);
    const nextStepSchema = tools.get("next_step")?.inputSchema;
    assert.deepEqual(Object.keys(nextStepSchema?.properties ?? {}).sort(), ["change_name", "mode", "publish", "start"]);
    assert.equal((nextStepSchema?.properties?.publish as { type?: string } | undefined)?.type, "boolean");
    assert.ok(!nextStepSchema?.required?.includes("publish"));
    assert.equal(tools.get("get_crosscheck")?.annotations?.readOnlyHint, true);
    assert.equal(tools.get("crosscheck")?.annotations?.readOnlyHint, false);
    assert.deepEqual(Object.keys(tools.get("crosscheck")?.inputSchema.properties ?? {}).sort(), ["change_name", "folder", "prompt"]);
    const run = async () => JSON.parse(text(await client.callTool({ name: "crosscheck", arguments: { prompt: "Review." } })));
    const started = await run();
    assert.equal(started.status, "running");
    const result = await poll(client, started.crosscheck_id);
    assert.equal(result.status, "succeeded");
    assert.deepEqual(result.reviewers.map(({ response }: { response: string }) => response), ["codex review", "agy review"]);

    const second = await run();
    assert.equal(second.status, "running");
    await client.callTool({ name: "cancel_crosscheck", arguments: { crosscheck_id: second.crosscheck_id } });
    assert.equal((await poll(client, second.crosscheck_id)).status, "canceled");
  } finally {
    await client.close();
  }
});

test("E2E-1: Codex sandboxCwd and CLI overrides reach the shipped server", async (t) => {
  const fixture = makeFixture();
  t.after(() => rmSync(fixture.dir, { recursive: true }));
  const manifest = JSON.parse(readFileSync(join(PLUGIN_ROOT, ".codex-mcp.json"), "utf8"));
  const hostEnv = {
    ACPX_CLAUDE_INCLUDE_USER_SETTINGS: "1",
    CLAUDE_CODE_EXECUTABLE: join(fixture.dir, "alternate-claude"),
    CODEX_PATH: join(fixture.dir, "alternate-codex"),
  };
  const metadata = { "codex/sandbox-state-meta": { sandboxCwd: pathToFileURL(fixture.dir).href } };
  for (const [agent, variable] of [["claude", "CLAUDE_CODE_EXECUTABLE"], ["codex", "CODEX_PATH"]] as const) {
    const forwarded = Object.fromEntries(Object.entries(hostEnv).filter(([name]) =>
      manifest.mcpServers.define.env_vars.includes(name) && (agent === "claude" || name !== "CLAUDE_CODE_EXECUTABLE"),
    ));
    const PATH = agent === "claude" ? fixture.env.PATH : pathWithout(fixture, ["claude"]);
    const offset = fakeLog(fixture).length;
    const client = await connect(fixture, "codex-mcp-client", PLUGIN_ROOT, { ...forwarded, PATH: PATH ?? "" });
    try {
      const missing = await client.callTool({ name: "crosscheck", arguments: { prompt: "Missing metadata." } });
      assert.equal((missing as TextResult).isError, true);
      assert.equal(JSON.parse(text(missing)).error.code, "session_folder_unavailable");
      const review = JSON.parse(text(await client.callTool({ name: "crosscheck", arguments: { prompt: "Review." }, _meta: metadata })));
      const final = review.status === "running" ? await poll(client, review.crosscheck_id) : review;
      assert.equal(final.status, "succeeded");
      assert.equal(final.working_tree, "unknown");
      assert.equal(final.reviewers[0].cli, agent);
      const child = fakeLog(fixture).slice(offset).find(({ bin }) => bin === "acpx");
      assert.ok(child);
      assert.equal(child.cwd, fixture.dir);
      assert.equal(child.env?.ACPX_CLAUDE_INCLUDE_USER_SETTINGS, "1");
      assert.equal(child.env?.[variable], hostEnv[variable]);
      assert.equal(child.args[child.args.indexOf("--cwd") + 1], fixture.dir);
    } finally {
      await client.close();
    }
  }
});

test("E2E-1: the shipped server starts a quick define and returns fetched guidance over stdio", async (t) => {
  const fixture = makeFixture();
  t.after(() => rmSync(fixture.dir, { recursive: true, force: true }));
  const client = await connect(fixture, "claude-code", fixture.dir, {
    CLAUDE_PROJECT_DIR: fixture.repo,
    FAKE_OPENSPEC_STATUS_FAIL: "Invalid YAML in metadata file",
    FAKE_OPENSPEC_INSTRUCTIONS: JSON.stringify({
      proposal: { instruction: "stdio instruction marker", template: "stdio template marker" },
    }),
  });
  try {
    assert.ok((await client.listTools()).tools.some(({ name }) => name === "next_step"));
    const started = await client.callTool({ name: "next_step", arguments: { change_name: CHANGE, start: true, mode: "quick" } });
    assert.equal((started as TextResult).isError, undefined);
    assert.match(text(started), /<openspec_guidance[^>]*>\n<instruction>\nstdio instruction marker\n<\/instruction>\n<template>\nstdio template marker\n<\/template>\n<\/openspec_guidance>/);
    assert.doesNotMatch(text(started), /\{\{[#/](?:quick|interactive)\}\}/);
    const dir = `openspec/changes/${CHANGE}`;
    const statePath = `${dir}/.define-openspec-change.json`;
    const before = fixture.read(statePath);
    const state = JSON.parse(before);
    assert.equal(state.mode, "quick");
    assert.equal(state.current_step, "proposal");

    fixture.write(`${dir}/proposal.md`, "## Why\n\nFixture.\n");
    const declaration = `${dir}/.openspec.yaml`;
    fixture.write(declaration, "schema: [\n");
    const refused = await client.callTool({ name: "next_step", arguments: { change_name: CHANGE } });
    assert.equal((refused as TextResult).isError, true);
    assert.ok(text(refused).includes(declaration), text(refused));
    assert.equal(fixture.read(statePath), before);
  } finally {
    await client.close();
  }
});

test("E2E-1: a reviewer server exposes no tools and the Codex manifest forwards marker and wait", async () => {
  const fixture = makeFixture();
  const client = await connect(fixture, "codex-mcp-client", fixture.repo, { DEFINE_OPENSPEC_CHANGE_CHILD: "1" });
  try {
    assert.deepEqual((await client.listTools()).tools, []);
  } finally {
    await client.close();
  }
  const manifest = JSON.parse(readFileSync(join(PLUGIN_ROOT, ".codex-mcp.json"), "utf8"));
  const variables = manifest.mcpServers.define.env_vars;
  assert.ok(variables.includes("DEFINE_OPENSPEC_CHANGE_CHILD"));
  assert.ok(variables.includes("DEFINE_OPENSPEC_CHANGE_WAIT_SECONDS"));
});

test("an internal error shows its message and omits the stack", async () => {
  const { guarded } = await import("../src/server.js");
  const failed = await guarded(async () => {
    throw new Error("boom");
  });
  assert.equal(failed.isError, true);
  assert.equal(failed.content[0]?.text, "define-openspec-change internal error: boom");
});


test("a symlinked repository log folder cannot direct logs into the checkout", async () => {
  const fixture = makeFixture();
  const context = makeContext(fixture, { logBase: join(fixture.dir, basename(defaultLogBase())) });
  const dir = repoLogDir(context, fixture.repo);
  mkdirSync(dirname(dir), { recursive: true });
  symlinkSync(fixture.repo, dir);
  const client = await connect(fixture, "claude-code", fixture.repo, { TMPDIR: fixture.dir });
  try {
    const result = await client.callTool({ name: "crosscheck", arguments: { prompt: "Review." } });
    assert.equal((result as TextResult).isError, true);
    assert.match(text(result), /log directory resolves inside the working tree/);
    assert.equal(existsSync(join(fixture.repo, "events.jsonl")), false);
    assert.equal(fixture.git("status", "--porcelain"), "");
  } finally {
    await client.close();
  }
});

test("signal permission errors keep groups live and are reported", (t) => {
  const error = t.mock.method(console, "error", () => {});
  const kill = t.mock.method(process, "kill", () => {
    throw Object.assign(new Error("permission denied"), { code: "EPERM" });
  });
  assert.equal(signal(-20, 0), true);
  assert.equal(signal(-20, "SIGKILL"), false);
  assert.equal(error.mock.callCount(), 2);
  assert.match(String(error.mock.calls[1]?.arguments[0]), /SIGKILL.*permission denied/);
  kill.mock.mockImplementation(() => { throw Object.assign(new Error("no such process"), { code: "ESRCH" }); });
  assert.equal(signal(-20, 0), false);
  assert.equal(error.mock.callCount(), 2);
});


test("blank prompts return the same structured refusal over stdio", async () => {
  const fixture = makeFixture();
  const client = await connect(fixture, "claude-code");
  try {
    for (const prompt of ["", " \t\n"]) {
      const result = await client.callTool({ name: "crosscheck", arguments: { prompt } });
      assert.equal((result as TextResult).isError, true);
      assert.equal(JSON.parse(text(result)).error.code, "invalid_request");
    }
  } finally {
    await client.close();
  }
});

test("a named crosscheck keeps its result when its define is replaced", async () => {
  const fixture = makeFixture();
  const client = await connect(fixture, "claude-code", fixture.repo, {
    FAKE_REVIEWERS: JSON.stringify({ codex: { delay: 800 } }),
  });
  try {
    const started = await client.callTool({ name: "next_step", arguments: { start: true, change_name: CHANGE } });
    assert.ok(!(started as TextResult).isError, text(started));
    const statePath = `openspec/changes/${CHANGE}/.define-openspec-change.json`;
    const run = await client.callTool({ name: "crosscheck", arguments: { prompt: "Review.", change_name: CHANGE } });
    const running = JSON.parse(text(run));
    assert.equal(running.status, "running");
    const original = JSON.parse(fixture.read(statePath));
    const replacement = JSON.stringify({ ...original, created_at: "2000-01-01T00:00:00.000Z" });
    fixture.write(statePath, replacement);
    assert.equal((await poll(client, running.crosscheck_id)).status, "succeeded");
    assert.equal(fixture.read(statePath), replacement);
  } finally {
    await client.close();
  }
});

test("snapshot reports unknown for a raw Git path that is not UTF-8", async () => {
  const fixture = makeFixture();
  const options = { cwd: fixture.repo, env: fixture.env };
  const before = await snapshotTree(options);
  assert.ok(before);
  writeFileSync(join(fixture.dir, "bin", "git"), [
    "#!/bin/sh",
    'if [ "$1" = status ]; then printf " M invalid-\\377\\000"; else exec /usr/bin/git "$@"; fi',
    "",
  ].join("\n"), { mode: 0o700 });
  const after = await snapshotTree(options);
  assert.equal(after, undefined);
  assert.deepEqual(await compareTrees(before, after, options), { working_tree: "unknown" });
});

const claudeRecord = (...trusted: string[]) => JSON.stringify({ projects: Object.fromEntries(trusted.map((dir) => [dir, { hasTrustDialogAccepted: true }])) });
const codexRecord = (...trusted: string[]) => trusted.map((dir) => `[projects.${JSON.stringify(dir)}]\ntrust_level = "trusted"\n`).join("");

/** Replaces the fixture's trust record for one CLI, or removes it with null. */
function setRecord(fixture: Fixture, cli: Cli, contents: string | null): void {
  const path = (cli === "claude" ? claudeRecordPath : codexRecordPath)(fixture.env);
  rmSync(path, { force: true });
  if (contents !== null) {
    writeFileSync(path, contents);
  }
}

const trustedBy = (fixture: Fixture, cli: Cli, folder: string) => checkFolderTrust(folder, cli, fixture.env).trusted;

test("crosscheck stops before acpx starts in an untrusted folder, and runs in a trusted one, on both CLIs", async () => {
  const fixture = makeFixture();
  for (const [client, lead] of [["claude-code", "claude"], ["codex-mcp-client", "codex"]] as const) {
    writeTrust(fixture, []);
    const { calls } = session(makeContext(fixture, { client, extraEnv: { FAKE_PROBE_LOG: "1" } }));
    const runs = () => fakeLog(fixture).filter(({ bin }) => bin === "acpx" || bin === "version").length;
    const before = runs();
    const refused = await calls.start("Review.");
    assert.equal(refused.isError, true);
    assert.equal(JSON.parse(refused.text).error.code, "folder_not_trusted");
    assert.match(JSON.parse(refused.text).error.message, new RegExp(lead === "claude" ? "Claude Code" : "Codex"));
    assert.equal(runs(), before, "acpx runs neither the probe nor a reviewer in an untrusted folder");
    writeTrust(fixture, [fixture.repo]);
    assert.equal(JSON.parse((await calls.start("Review.")).text).status, "succeeded");
  }
});

test("a crosscheck can review another folder: reviewers run in its git root, and that folder is the one checked for trust", async () => {
  const fixture = makeFixture();
  const other = join(fixture.dir, "other");
  mkdirSync(join(other, "sub"), { recursive: true });
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: other, env: fixture.env });
  const otherRoot = realpathSync(other);
  const { calls } = session(makeContext(fixture, { client: "claude-code", extraEnv: { FAKE_PROBE_LOG: "1" } }));
  const acpxRuns = () => fakeLog(fixture).filter(({ bin }) => bin === "acpx");
  const cwdOf = (launch: { args: string[] }) => launch.args[launch.args.indexOf("--cwd") + 1];

  // The session's folder is trusted, the other one is not: refused before acpx runs.
  const before = fakeLog(fixture).length;
  const refused = await calls.start("Review.", fixture.repo, undefined, join(other, "sub"));
  assert.equal(JSON.parse(refused.text).error.code, "folder_not_trusted");
  assert.equal(fakeLog(fixture).length, before, "no acpx process runs for an untrusted folder");

  // Trusting the other folder's root lets the review run there, from a subfolder, with a relative path too.
  writeTrust(fixture, [otherRoot]);
  assert.equal(JSON.parse((await calls.start("Review.", fixture.repo, undefined, join(other, "sub"))).text).status, "succeeded");
  assert.equal(JSON.parse((await calls.start("Review.", fixture.dir, undefined, "other")).text).status, "succeeded");
  const runs = acpxRuns().filter(({ args }) => args.includes("exec"));
  assert.ok(runs.length >= 2);
  for (const launch of runs) {
    assert.equal(cwdOf(launch), otherRoot);
  }

  // No folder keeps today's behavior: the session's repository, which is now untrusted.
  assert.equal(JSON.parse((await calls.start("Review.", fixture.repo)).text).error.code, "folder_not_trusted");
});

test("a crosscheck folder that does not exist, is a file, or comes with change_name is refused before acpx runs", async () => {
  const fixture = makeFixture();
  const { calls } = session(makeContext(fixture));
  const file = join(fixture.dir, "a-file");
  writeFileSync(file, "x");
  const before = fakeLog(fixture).length;
  for (const folder of [join(fixture.dir, "missing"), file]) {
    assert.equal(JSON.parse((await calls.start("Review.", fixture.repo, undefined, folder)).text).error.code, "folder_not_found");
  }
  const both = await calls.start("Review.", fixture.repo, CHANGE, fixture.dir);
  assert.equal(JSON.parse(both.text).error.code, "invalid_request");
  assert.equal(fakeLog(fixture).length, before);
});

test("a trust record that is missing, unreadable, or malformed stops a crosscheck, and so does an unknown lead", async () => {
  const fixture = makeFixture();
  const bad: Array<[Cli, string | null]> = [
    ["claude", null], ["claude", "{ not json"], ["claude", "[]"], ["claude", '{"projects":[]}'],
    ["codex", null], ["codex", "projects = ["], ["codex", 'projects = "x"'],
    ["codex", `${codexRecord(fixture.dir)}[projects.${JSON.stringify(fixture.repo)}]\ntrust_level = false\n`],
  ];
  for (const [cli, contents] of bad) {
    writeTrust(fixture);
    setRecord(fixture, cli, contents);
    const refused = await session(makeContext(fixture, { client: cli === "claude" ? "claude-code" : "codex-mcp-client" })).calls.start("Review.");
    assert.equal(JSON.parse(refused.text).error.code, "trust_record_unreadable", `${cli}: ${contents}`);
  }
  writeTrust(fixture);
  const unknown = await session(makeContext(fixture, { client: "something-else" })).calls.start("Review.");
  assert.equal(JSON.parse(unknown.text).error.code, "trust_record_unreadable");
  assert.equal(fakeLog(fixture).filter(({ bin }) => bin === "acpx").length, 0);
});

test("the committed server refuses an untrusted folder over stdio", async () => {
  const fixture = makeFixture();
  writeTrust(fixture, []);
  const client = await connect(fixture, "claude-code");
  try {
    const result = await client.callTool({ name: "crosscheck", arguments: { prompt: "Review." } });
    assert.equal(JSON.parse(text(result)).error.code, "folder_not_trusted");
  } finally {
    await client.close();
  }
});

test("trust follows each CLI's own folder rules", () => {
  const fixture = makeFixture();
  const sub = join(fixture.repo, "openspec");
  const plain = join(fixture.dir, "plain");
  mkdirSync(plain);
  const both = (trusted: string[]) => {
    setRecord(fixture, "claude", claudeRecord(...trusted));
    setRecord(fixture, "codex", codexRecord(...trusted));
  };
  both([fixture.repo]);
  assert.deepEqual([fixture.repo, sub].map((dir) => trustedBy(fixture, "claude", dir)), [true, true]);
  assert.deepEqual([fixture.repo, sub].map((dir) => trustedBy(fixture, "codex", dir)), [true, true]);
  both([fixture.dir]);
  for (const cli of ["claude", "codex"] as const) {
    assert.equal(trustedBy(fixture, cli, fixture.repo), false, `${cli}: a parent of the repository does not trust it`);
  }
  assert.equal(trustedBy(fixture, "claude", plain), true, "Claude trusts a parent outside a repository");
  assert.equal(trustedBy(fixture, "codex", plain), false, "Codex checks the folder only outside a repository");
  both([]);
  assert.equal(trustedBy(fixture, "claude", fixture.repo), false);
  setRecord(fixture, "claude", JSON.stringify({ projects: { [fixture.repo]: { hasTrustDialogAccepted: false } } }));
  assert.equal(trustedBy(fixture, "claude", fixture.repo), false);
  setRecord(fixture, "codex", `${codexRecord(fixture.repo)}[projects.${JSON.stringify(sub)}]\ntrust_level = "untrusted"\n`);
  assert.deepEqual([fixture.repo, sub].map((dir) => trustedBy(fixture, "codex", dir)), [true, false]);
});

test("trust compares real paths, so a symlinked folder or record key still matches", () => {
  const fixture = makeFixture();
  const link = join(fixture.dir, "link");
  symlinkSync(fixture.repo, link);
  for (const [trusted, folder] of [[link, fixture.repo], [fixture.repo, link], [link, link]]) {
    setRecord(fixture, "claude", claudeRecord(trusted as string));
    setRecord(fixture, "codex", codexRecord(trusted as string));
    assert.deepEqual([trustedBy(fixture, "claude", folder as string), trustedBy(fixture, "codex", folder as string)], [true, true]);
  }
});

test("conflicting keys for one folder do not trust it, and a symlinked .git does not hide a repository", () => {
  const fixture = makeFixture();
  const link = join(fixture.dir, "link");
  symlinkSync(fixture.repo, link);
  for (const keys of [[fixture.repo, link], [link, fixture.repo]]) {
    const projects = Object.fromEntries(keys.map((key) => [key, { hasTrustDialogAccepted: key === link }]));
    setRecord(fixture, "claude", JSON.stringify({ projects }));
    setRecord(fixture, "codex", keys.map((key) => `[projects.${JSON.stringify(key)}]\ntrust_level = "${key === link ? "trusted" : "untrusted"}"\n`).join(""));
    assert.deepEqual([trustedBy(fixture, "claude", fixture.repo), trustedBy(fixture, "codex", fixture.repo)], [false, false]);
  }
  const nested = join(fixture.dir, "outer", "nested");
  mkdirSync(nested, { recursive: true });
  symlinkSync(join(fixture.repo, ".git"), join(nested, ".git"));
  setRecord(fixture, "claude", claudeRecord(join(fixture.dir, "outer")));
  assert.equal(trustedBy(fixture, "claude", nested), false);
});

for (const [level, code] of [
  ['"untrusted"', "folder_not_trusted"],
  ["false", "trust_record_unreadable"],
] as const) {
  test(`Codex keeps duplicate trust_level = ${level} over an unset level`, (t) => {
    const fixture = makeFixture();
    t.after(() => rmSync(fixture.dir, { recursive: true, force: true }));
    const folder = join(fixture.repo, "openspec");
    const link = join(fixture.dir, "link");
    symlinkSync(folder, link);
    const trustedRoot = codexRecord(fixture.repo);
    for (const explicit of [folder, link]) {
      for (const keys of [[folder, link], [link, folder]]) {
        const entries = keys.map((key) => {
          const setting = key === explicit ? `trust_level = ${level}\n` : "";
          return `[projects.${JSON.stringify(key)}]\n${setting}`;
        });
        setRecord(fixture, "codex", trustedRoot + entries.join(""));
        const result = checkFolderTrust(folder, "codex", fixture.env);
        assert.equal(result.trusted ? undefined : result.code, code, `explicit: ${explicit}, order: ${keys.join(", ")}`);
      }
    }
  });
}

test("a duplicate Codex denial prevents trust through the main checkout", (t) => {
  const fixture = makeFixture();
  t.after(() => rmSync(fixture.dir, { recursive: true, force: true }));
  const worktree = join(fixture.dir, "worktree");
  fixture.git("worktree", "add", "-q", "-b", "side", worktree);
  const folder = join(worktree, "nested");
  mkdirSync(folder);
  const link = join(fixture.dir, "link");
  symlinkSync(folder, link);
  const trustedMain = codexRecord(fixture.repo);
  const unset = `[projects.${JSON.stringify(folder)}]\n`;
  const untrusted = `[projects.${JSON.stringify(link)}]\ntrust_level = "untrusted"\n`;

  setRecord(fixture, "codex", trustedMain + unset);
  assert.equal(trustedBy(fixture, "codex", folder), true);
  for (const duplicates of [unset + untrusted, untrusted + unset]) {
    setRecord(fixture, "codex", trustedMain + duplicates);
    const result = checkFolderTrust(folder, "codex", fixture.env);
    assert.equal(result.trusted ? undefined : result.code, "folder_not_trusted");
  }
});

test("a linked worktree is trusted through its main checkout, but a copied .git file is not", () => {
  const fixture = makeFixture();
  const worktree = join(fixture.dir, "worktree");
  fixture.git("worktree", "add", "-q", "-b", "side", worktree);
  setRecord(fixture, "claude", claudeRecord(fixture.repo));
  setRecord(fixture, "codex", codexRecord(fixture.repo));
  assert.deepEqual(["claude", "codex"].map((cli) => trustedBy(fixture, cli as Cli, worktree)), [true, true]);
  const copy = join(fixture.dir, "copy");
  mkdirSync(copy);
  writeFileSync(join(copy, ".git"), readFileSync(join(worktree, ".git")));
  assert.deepEqual(["claude", "codex"].map((cli) => trustedBy(fixture, cli as Cli, copy)), [false, false]);
  setRecord(fixture, "claude", claudeRecord(worktree));
  setRecord(fixture, "codex", codexRecord(worktree));
  assert.deepEqual(["claude", "codex"].map((cli) => trustedBy(fixture, cli as Cli, fixture.repo)), [false, false]);
});

test("CLAUDE_CONFIG_DIR and CODEX_HOME move each trust record", () => {
  const fixture = makeFixture();
  const claudeDir = join(fixture.dir, "claude-config");
  const codexDir = join(fixture.dir, "codex-home");
  mkdirSync(claudeDir);
  mkdirSync(codexDir);
  writeFileSync(join(claudeDir, ".claude.json"), claudeRecord(fixture.repo));
  writeFileSync(join(codexDir, "config.toml"), codexRecord(fixture.repo));
  setRecord(fixture, "claude", claudeRecord());
  setRecord(fixture, "codex", codexRecord());
  const env = { ...fixture.env, CLAUDE_CONFIG_DIR: claudeDir, CODEX_HOME: codexDir };
  assert.deepEqual([checkFolderTrust(fixture.repo, "claude", env).trusted, checkFolderTrust(fixture.repo, "codex", env).trusted], [true, true]);
  assert.deepEqual([trustedBy(fixture, "claude", fixture.repo), trustedBy(fixture, "codex", fixture.repo)], [false, false]);
});
