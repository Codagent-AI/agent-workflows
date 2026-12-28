import { afterEach, beforeEach, expect } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const script = fileURLToPath(new URL('../../../.claude/skills/scheduled-maintenance/maintenance.mjs', import.meta.url));
export const node = Bun.which('node') ?? 'node';
export const start = '2027-01-04T11:15:00';
export const due = '2027-01-18T09:00:00';
export const label = 'dev.codagent.scheduled-maintenance';
export const startState = { id: '2027-01-04', startedAt: start, state: 'working', owner: { pane: 'p1', session: 's1', tab: 'Earlier tab' } };
const workspace = { label: 'agent-workflows', workspace_id: 'w1' };
export const named = { label: 'scheduled-maintenance', workspace_id: 'w1', tab_id: 't1', number: 3 };
export const first = { label: 'first', workspace_id: 'w1', tab_id: 't2', number: 1 };
export const second = { label: 'second', workspace_id: 'w1', tab_id: 't3', number: 2 };
export const tabs = [named, second, first];

export function agent(pane: number, state = 'idle', type = 'claude', session: string | null = `s${pane}`) {
  return {
    agent: type, pane_id: `p${pane}`, tab_id: `t${pane}`, workspace_id: 'w1', agent_status: state,
    agent_session: session ? { value: session, agent: type, kind: 'id', source: 'hook' } : null,
  };
}

interface Call { tool: string; args: string[] }
export let home: string;
export let bin: string;
export let records: string;
export let env: NodeJS.ProcessEnv;

export function fixture(agents: ReturnType<typeof agent>[] = [agent(1), agent(2), agent(3)], overrides = {}) {
  writeFileSync(join(home, 'herdr.json'), JSON.stringify({ agents, workspaces: [workspace], tabs, ...overrides }));
}

export function saveCycle(file: string, data: object = startState) {
  writeFileSync(join(records, file), JSON.stringify(data));
}

export function readCycle() {
  return JSON.parse(readFileSync(join(records, 'open.json'), 'utf8'));
}

export function calls(tool: string) {
  if (!existsSync(join(home, 'calls'))) return [];
  const entries: Call[] = readFileSync(join(home, 'calls'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  return entries.filter(entry => entry.tool === tool).map(entry => entry.args);
}

export function prompts() {
  return calls('herdr').map(args => args[0] === '--session' ? args.slice(2) : args)
    .filter(args => args[0] === 'agent' && args[1] === 'prompt');
}

export function notices() {
  return calls('osascript').map(args => args.at(-1));
}

export function run(args: string[], extra: NodeJS.ProcessEnv = {}, cwd = home, entry = script) {
  return spawnSync(node, [entry, ...args], { env: { ...env, ...extra }, cwd, encoding: 'utf8', timeout: 5_000 });
}

export function invoke(args: string[], extra: NodeJS.ProcessEnv = {}, cwd = home, entry = script) {
  const result = run(args, extra, cwd, entry);
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  return result.stdout;
}

export function git(cwd: string, ...args: string[]) {
  const result = spawnSync('git', args, { env, cwd, encoding: 'utf8' });
  expect(result.stderr).not.toContain('fatal:');
  expect(result.status).toBe(0);
}

beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'scheduled-maintenance-')));
  bin = join(home, 'bin');
  records = join(home, 'records');
  mkdirSync(bin);
  mkdirSync(join(records, 'cycles'), { recursive: true });
  env = {
    HOME: home, PATH: [bin, '/usr/bin', '/bin'].join(delimiter),
    MAINTENANCE_DIR: records, MAINTENANCE_NOW: due, TZ: 'America/New_York',
    CLAUDE_CODE_SESSION_ID: 's1', HERDR_PANE_ID: 'p1',
  };
  for (const tool of ['herdr', 'osascript', 'launchctl', 'ps']) {
    writeFileSync(join(bin, tool), `#!${node}\n${fakeCommand}`, { mode: 0o755 });
  }
  fixture();
});

afterEach(() => rmSync(home, { recursive: true, force: true }));

const fakeCommand = `
const fs = require('node:fs');
const path = require('node:path');
const tool = path.basename(process.argv[1]);
let args = process.argv.slice(2);
const home = process.env.HOME;
fs.appendFileSync(path.join(home, 'calls'), JSON.stringify({ tool, args }) + '\\n');
if (tool === 'osascript') {
  if (process.env.TEST_OSASCRIPT_FAILURE) { console.error('notification unavailable'); process.exit(1); }
  if (args.at(-1)?.startsWith('-') && args.at(-2) !== '--') {
    console.error('illegal option');
    process.exit(2);
  }
  process.exit(0);
}
if (tool === 'launchctl') {
  const record = path.join(home, 'loaded');
  if (args[0] === 'print') {
    if (!fs.existsSync(record)) { console.error('Could not find service'); process.exit(113); }
  } else if (args[0] === 'bootstrap') {
    if (fs.existsSync(record) || !fs.existsSync(args[2])) process.exit(1);
    fs.writeFileSync(record, args[2]);
  } else if (args[0] === 'bootout') {
    fs.unlinkSync(record);
  } else process.exit(1);
  process.exit(0);
}
if (args[0] === '--session') args = args.slice(2);
const fixture = JSON.parse(fs.readFileSync(path.join(home, 'herdr.json'), 'utf8'));
if (tool === 'ps') {
  if (fixture.processError) { console.error(fixture.processError); process.exit(1); }
  const rows = fixture.processesByZone?.[process.env.TZ] ?? fixture.processes;
  const row = rows?.[args.at(-1)];
  if (!row) process.exit(1);
  console.log(row);
  process.exit(0);
}
if (fixture.failure) { console.error(fixture.failure); process.exit(1); }
const [group, action] = args;
if (group === 'pane' && action === 'read') {
  if (fixture.composerError) { console.error(fixture.composerError); process.exit(1); }
  let composer = fixture.composer ?? 'previous output\\n────────────────\\n❯ Try a prompt\\n────────────────\\nReady';
  if (args.includes('--raw') || args.includes('--ansi')) {
    const esc = String.fromCharCode(27);
    composer = composer.split('\\n').map(line => esc + '[38;2;138;138;138m' + line + esc + '[0m').join('\\n');
  }
  console.log(composer);
  process.exit(0);
}
if (group === 'tab' && process.env.TEST_TAB_GATE) {
  const gate = process.env.TEST_TAB_GATE;
  fs.writeFileSync(gate + '.ready', '');
  const cell = new Int32Array(new SharedArrayBuffer(4));
  for (let i = 0; i < 150 && !fs.existsSync(gate); i++) Atomics.wait(cell, 0, 0, 20);
  if (!fs.existsSync(gate)) process.exit(1);
}
const key = group === 'workspace' ? 'workspaces' : group + 's';
let result;
if (action === 'list') {
  const items = fixture[key];
  result = { type: group + '_list', [key]: group === 'tab' ? items.filter(tab => tab.workspace_id === args[3]) : items };
} else if (group === 'agent' && action === 'prompt') {
  if (fixture.promptError) { console.error(fixture.promptError); process.exit(1); }
  result = { type: 'agent_prompted', agent: { agent_status: fixture.promptState ?? 'working' } };
} else process.exit(1);
console.log(JSON.stringify({ id: 1, result }));
`;
