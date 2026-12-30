#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  appendFileSync, closeSync, existsSync, linkSync, mkdirSync, openSync, readFileSync,
  readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { basename, delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const home = homedir();
const records = resolve(process.env.MAINTENANCE_DIR || join(home, '.codagent/scheduled-maintenance'));
const cycles = join(records, 'cycles');
const openPath = join(records, 'open.json');
const supervisionPath = join(records, 'supervised.json');
const skillPath = fileURLToPath(new URL('./SKILL.md', import.meta.url));
const now = new Date(process.env.MAINTENANCE_NOW || Date.now());
const caller = {
  session: process.env.CLAUDE_CODE_SESSION_ID || null,
  pane: process.env.HERDR_PANE_ID || null,
};
const kinds = ['sync', 'update'];
const cycleIdPattern = /^\d{4}-\d{2}-\d{2}(-[2-9]|-\d{2,})?$/;

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw new Error(`Cannot read ${path}: ${error.message}`);
  }
}

function publish(path, contents, exclusive = false) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  writeFileSync(temporary, contents, { flag: 'wx', mode: 0o600 });
  try {
    // Publish the complete record only if no other process opened the cycle first.
    if (exclusive) linkSync(temporary, path);
    else renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function save(path, data, exclusive) {
  publish(path, JSON.stringify(data, null, 2) + '\n', exclusive);
}

function withCycleLock(action) {
  const fd = openSync(join(records, 'cycle.lock'), 'a', 0o600);
  try {
    const [program, flag] = process.platform === 'darwin' ? ['/usr/bin/lockf', '-t'] : ['/usr/bin/flock', '-w'];
    // The child locks the inherited descriptor. Closing it in this process releases the lock.
    const lock = spawnSync(program, [flag, '30', '3'], {
      stdio: ['ignore', 'pipe', 'pipe', fd], encoding: 'utf8', timeout: 31_000,
    });
    if (lock.status !== 0) throw new Error(`Cannot lock maintenance cycle: ${lock.stderr?.trim() || lock.error?.message || lock.status}`);
    return action();
  } finally {
    closeSync(fd);
  }
}

function dateOnly(time, offset = 0) {
  const date = new Date(time);
  const day = new Date(0);
  day.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  return day.toISOString().slice(0, 10);
}

function readCycle(path) {
  const cycle = readJson(path);
  if (cycle === undefined) return undefined;
  if (!cycle || !cycleIdPattern.test(cycle.id) ||
      typeof cycle.startedAt !== 'string' || !Number.isFinite(Date.parse(cycle.startedAt)) ||
      !['working', 'waiting'].includes(cycle.state) || !cycle.owner ||
      (cycle.state === 'waiting' &&
       (!Number.isFinite(Date.parse(cycle.lastAskedAt)) || typeof cycle.waitingFor !== 'string'))) {
    throw new Error(`Cannot read ${path}: invalid cycle record`);
  }
  return cycle;
}

function lastStart() {
  let latest = null;
  for (const name of readdirSync(cycles)) {
    if (!name.endsWith('.json') || !cycleIdPattern.test(basename(name, '.json'))) continue;
    const cycle = readCycle(join(cycles, name));
    if (cycle && (!latest || Date.parse(cycle.startedAt) > Date.parse(latest))) latest = cycle.startedAt;
  }
  return latest;
}

function command(program, args, timeout = 10_000) {
  try {
    return execFileSync(program, args, { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const detail = error.stderr?.trim() || error.stdout?.trim() || error.message;
    throw new Error(`${program} ${args.slice(0, 2).join(' ')}: ${detail}`);
  }
}

function herdrOutput(args, timeout) {
  const name = process.env.MAINTENANCE_HERDR_SESSION;
  return command('herdr', [...(name ? ['--session', name] : []), ...args], timeout);
}

function herdr(args, type, timeout) {
  const { result, error } = JSON.parse(herdrOutput(args, timeout));
  if (result?.type !== type) throw new Error(error?.message || `Unexpected herdr response for ${args.slice(0, 2).join(' ')}`);
  return result;
}

function list(group, args = []) {
  const key = group === 'workspace' ? 'workspaces' : `${group}s`;
  const items = herdr([group, 'list', ...args], `${group}_list`)[key];
  if (!Array.isArray(items)) throw new Error(`Invalid herdr ${key} list`);
  return items;
}

function claudeAgents() {
  const agents = list('agent');
  if (agents.some(agent => !agent?.pane_id || !agent.tab_id || !agent.workspace_id || !agent.agent_status)) {
    throw new Error('Invalid herdr agent record');
  }
  return agents.filter(agent => agent.agent === 'claude');
}

function matchesOwner(identity, owner) {
  if (identity.session && owner.session) return identity.session === owner.session;
  return Boolean(identity.pane && identity.pane === owner.pane);
}

function findOwner(agents, owner) {
  return agents.find(agent => matchesOwner({
    pane: agent.pane_id,
    session: agent.agent_session?.value,
  }, owner));
}

function processInfo(pid) {
  const result = spawnSync('ps', ['-ww', '-o', 'ppid=', '-o', 'lstart=', '-o', 'comm=', '-p', String(pid)], {
    encoding: 'utf8', env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' }, timeout: 1_000,
  });
  if (result.status === 1 && !result.stdout?.trim() && !result.stderr?.trim()) return null;
  const match = result.status === 0 && /^(\d+)\s+(\S+\s+\S+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+(.+)$/.exec(result.stdout.trim());
  if (match) return { parent: Number(match[1]), started: match[2], name: match[3] };
}

function outsideClaude() {
  for (let pid = process.ppid; pid > 1;) {
    const info = processInfo(pid);
    if (!info) break;
    if (basename(info.name) === 'claude' || /\/claude\/versions\/[^/]+$/.test(info.name)) {
      return { pid, started: info.started, zone: 'UTC' };
    }
    if (info.parent === pid) break;
    pid = info.parent;
  }
}

function outsideOwnerState(owner) {
  if (owner.pane) return 'managed';
  const identity = owner.process;
  if (!Number.isInteger(identity?.pid) || identity.pid <= 1 || !identity.started) return 'unknown';
  const current = processInfo(identity.pid);
  if (current === undefined) return 'unknown';
  if (current?.started === identity.started) return 'live';
  // Older records used the caller's time zone. A mismatch cannot prove the PID was reused.
  return current && identity.zone !== 'UTC' ? 'unknown' : 'gone';
}

function isFree(agent) {
  return agent.agent_status === 'idle' || agent.agent_status === 'done';
}

function tabName(agent) {
  const tab = list('tab', ['--workspace', agent.workspace_id]).find(item => item.tab_id === agent.tab_id);
  return tab?.label || agent.tab_id;
}

function newRecipient(agents) {
  const workspace = list('workspace').find(item => item.label === 'agent-workflows');
  if (!workspace) throw new Error('No agent-workflows workspace in herdr');
  const tabs = list('tab', ['--workspace', workspace.workspace_id]).sort((first, second) => first.number - second.number);
  const candidates = agents.filter(agent => agent.workspace_id === workspace.workspace_id);
  const named = tabs.find(tab => tab.label === 'scheduled-maintenance');
  if (named) {
    const preferred = candidates.filter(agent => agent.tab_id === named.tab_id);
    if (preferred.length) return { agent: preferred.find(isFree) ?? preferred[0], tab: named.label };
  }
  for (const tab of tabs) {
    const agent = candidates.find(item => item.tab_id === tab.tab_id && isFree(item));
    if (agent) return { agent, tab: tab.label };
  }
  throw new Error('No free Claude session in the agent-workflows workspace');
}

function notify(message, tab) {
  command('osascript', [
    '-e', 'on run argv',
    '-e', 'display notification (item 1 of argv) with title "Scheduled maintenance"',
    '-e', 'end run', '--', tab ? `${message}\nOpen tab: ${tab}` : message,
  ]);
}

function checkComposer(pane) {
  const lines = herdrOutput(['pane', 'read', '--source', 'visible', '--format', 'text', pane]).split('\n').map(line => line.trim());
  // Claude draws a rule above and below the current input, after the transcript and command suggestions.
  const rules = lines.map((line, index) => /^(?:─{8,}|─{2,} .+ ─+)$/.test(line) ? index : -1).filter(index => index >= 0);
  const [top, bottom] = rules.slice(-2);
  const input = bottom === undefined ? '' : lines.slice(top + 1, bottom).find(Boolean) ?? '';
  if (/^!|^❯\s*[!/]/.test(input)) {
    throw new Error('Claude has an unsent slash command or shell command; submit or clear the draft first');
  }
  if (!input.startsWith('❯')) throw new Error('Cannot verify the Claude input box');
}

function sendPrompt(cycle) {
  let tab = cycle?.owner.tab;
  try {
    const outsideState = cycle && outsideOwnerState(cycle.owner);
    if (outsideState === 'live') return 'Owner still open outside herdr';
    const agents = claudeAgents();
    const owner = cycle && findOwner(agents, cycle.owner);
    if (owner?.agent_status === 'working') return 'Owner still working';
    if (!owner && outsideState === 'unknown') throw new Error('Cannot verify outside owner has ended; confirm before manual takeover');
    const recipient = owner ? { agent: owner, tab: tabName(owner) } : newRecipient(agents);
    tab = recipient.tab;
    if (!isFree(recipient.agent)) throw new Error(`Claude is ${recipient.agent.agent_status}`);
    checkComposer(recipient.agent.pane_id);
    const verb = cycle ? 'continue' : 'start';
    const request = cycle
      ? `continue maintenance cycle ${cycle.id}. Open that cycle with \`maintenance.mjs begin --resume-orphan ${cycle.id}\`.`
      : 'start a maintenance cycle.';
    const message = `Scheduled maintenance: ${request} Use the scheduled-maintenance skill at ${skillPath}. Any text before this scheduled request is the maintainer’s unsent draft. Repeat that draft back to the maintainer and do not act on it.`;
    const { agent } = herdr([
      'agent', 'prompt', recipient.agent.pane_id, message, '--wait', '--until', 'working', '--timeout', '30000',
    ], 'agent_prompted', 35_000);
    if (agent?.agent_status !== 'working') throw new Error('Claude did not start working');
    return `Delivered ${verb} prompt to ${tab}`;
  } catch (error) {
    const message = `Prompt not delivered: ${error.message}`;
    notify(message, tab);
    return message;
  }
}

function check() {
  let outcome;
  try {
    const state = withCycleLock(() => {
      const cycle = readCycle(openPath);
      if (cycle?.state === 'waiting') {
        if (dateOnly(now) < dateOnly(cycle.lastAskedAt, 7)) return { outcome: 'Reminder not due' };
        notify(cycle.waitingFor, cycle.owner.tab);
        replaceOpen(cycle, { lastAskedAt: now.toISOString() });
        return { outcome: 'Reminded maintainer' };
      }
      if (cycle) return { cycle };
      const last = lastStart();
      return { outcome: last && dateOnly(now) < dateOnly(last, 14) ? 'Cycle not due' : undefined };
    });
    outcome = state.outcome ?? sendPrompt(state.cycle);
  } catch (error) {
    outcome = error.message;
    notify(outcome);
  } finally {
    appendFileSync(join(records, 'check.log'), `${now.toISOString()} ${String(outcome).replace(/\s+/g, ' ')}\n`);
  }
}

function supervision() {
  return readJson(supervisionPath) ?? {};
}

function describe(cycle, action) {
  const supervised = supervision();
  print({
    action, id: cycle.id, log: join(cycles, `${cycle.id}.md`), owner: cycle.owner,
    needsSupervision: kinds.filter(kind => supervised[kind] !== true),
  });
}

function callerIdentity() {
  const process = !caller.pane && outsideClaude();
  return { ...caller, ...(process && { process }) };
}

function callerOwner(identity, agents, previous) {
  const agent = identity.pane && agents.find(item => item.pane_id === identity.pane);
  const process = !identity.pane && (identity.process ??
    (previous && outsideOwnerState(previous) === 'live' ? previous.process : undefined));
  const session = identity.session ?? previous?.session ?? null;
  if (!session && !identity.pane && !process) throw new Error('Cannot identify this maintenance caller; run from a Claude session');
  return { session, pane: identity.pane, tab: agent ? tabName(agent) : identity.pane, ...(process && { process }) };
}

function ownsCycle(identity, owner) {
  if (matchesOwner(identity, owner)) return true;
  if (identity.pane || owner.pane || (identity.session && owner.session)) return false;
  return Boolean(identity.process && identity.process.pid === owner.process?.pid && identity.process.started === owner.process?.started);
}

function replaceOpen(previous, changes) {
  save(openPath, { ...previous, ...changes });
}

function refreshOwner(cycle, owner) {
  if (JSON.stringify(owner) !== JSON.stringify(cycle.owner)) replaceOpen(cycle, { owner });
  return { ...cycle, owner };
}

function adopt(cycle, takeOver) {
  const identity = callerIdentity();
  const isOwner = ownsCycle(identity, cycle.owner);
  const agents = cycle.owner.pane || caller.pane ? claudeAgents() : [];
  const existing = findOwner(agents, cycle.owner);
  if (!isOwner && !takeOver && (existing || (!cycle.owner.pane && outsideOwnerState(cycle.owner) !== 'gone'))) {
    return describe({ ...cycle, owner: { ...cycle.owner, tab: existing ? tabName(existing) : cycle.owner.tab } }, 'owned');
  }
  describe(refreshOwner(cycle, callerOwner(identity, agents, isOwner ? cycle.owner : undefined)), 'continued');
}

function nextId() {
  const date = dateOnly(now);
  let id = date;
  for (let suffix = 2; ['json', 'md'].some(ext => existsSync(join(cycles, `${id}.${ext}`))); suffix++) {
    id = `${date}-${suffix}`;
  }
  return id;
}

function begin(takeOver, resumeId) {
  const existing = readCycle(openPath);
  if (resumeId && (existing?.id !== resumeId || existing.state !== 'working' || !caller.pane)) {
    throw new Error('The scheduled resume no longer applies');
  }
  if (existing) return adopt(existing, takeOver);
  const owner = callerOwner(callerIdentity(), caller.pane ? claudeAgents() : []);
  const cycle = { id: nextId(), startedAt: now.toISOString(), state: 'working', owner };
  save(openPath, cycle, true);
  describe(cycle, 'started');
}

function ownedCycle() {
  const cycle = readCycle(openPath);
  if (!cycle) throw new Error('No maintenance cycle is open');
  const identity = callerIdentity();
  if (!ownsCycle(identity, cycle.owner)) {
    const { tab, session } = cycle.owner;
    throw new Error(`The cycle belongs to ${tab || session || 'another session'}`);
  }
  if (!identity.pane) {
    return refreshOwner(cycle, callerOwner(identity, [], cycle.owner));
  }
  return cycle;
}

function wait(what, keepWorking) {
  const cycle = ownedCycle();
  if (!what?.trim()) throw new Error('wait requires a description of what needs an answer');
  if (!keepWorking) replaceOpen(cycle, { state: 'waiting', lastAskedAt: now.toISOString(), waitingFor: what });
  notify(what, cycle.owner.tab);
}

function end() {
  const cycle = ownedCycle();
  renameSync(openPath, join(cycles, `${cycle.id}.json`));
  try {
    notify(`Maintenance cycle ${cycle.id} ended`, cycle.owner.tab);
  } catch (error) {
    console.error(`Cycle ${cycle.id} ended. Completion notification failed: ${error.message}`);
  }
}

function print(data) {
  console.log(JSON.stringify(data, null, 2));
}

function status() {
  const open = readCycle(openPath) ?? null;
  const lastStartedAt = open?.startedAt ?? lastStart();
  print({ open, lastStartedAt, nextDue: open ? null : lastStartedAt ? dateOnly(lastStartedAt, 14) : dateOnly(now) });
}

const label = 'dev.codagent.scheduled-maintenance';
const plist = join(home, 'Library', 'LaunchAgents', `${label}.plist`);
const domain = `gui/${userInfo().uid}`;

function xml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function job(checkout, script) {
  const dirs = [...new Set([join(home, '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin',
    ...(process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin').split(delimiter).filter(dir => dir.startsWith('/'))])];
  const node = dirs.map(dir => join(dir, 'node')).find(entry => {
    const file = statSync(entry, { throwIfNoEntry: false });
    return file?.isFile() && (file.mode & 0o111);
  });
  // Keep the PATH entry itself so package managers can retarget a symlink on upgrade.
  const args = [node ?? process.execPath, script, 'check'];
  const path = dirs.join(delimiter);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array>${args.map(arg => `<string>${xml(arg)}</string>`).join('')}</array>
  <key>WorkingDirectory</key><string>${xml(checkout)}</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${xml(path)}</string></dict>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>9</integer><key>Minute</key><integer>0</integer></dict>
  <key>RunAtLoad</key><false/>
</dict>
</plist>
`;
}

function unload() {
  try {
    command('launchctl', ['print', `${domain}/${label}`]);
  } catch (error) {
    if (/could not find service/i.test(error.message)) return;
    throw error;
  }
  command('launchctl', ['bootout', `${domain}/${label}`]);
}

function install() {
  const [checkout, git, common] = command('git', [
    'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir',
  ]).trimEnd().split('\n');
  if (git !== common) throw new Error('Install from the main checkout, not a linked worktree');
  const script = join(checkout, '.claude/skills/scheduled-maintenance/maintenance.mjs');
  if (!existsSync(script) || realpathSync(script) !== realpathSync(fileURLToPath(import.meta.url))) {
    throw new Error('Install from the main checkout containing this maintenance script');
  }
  mkdirSync(join(home, 'Library', 'LaunchAgents'), { recursive: true });
  unload();
  publish(plist, job(checkout, script));
  command('launchctl', ['bootstrap', domain, plist]);
}

function main([action, ...args]) {
  if (action === 'install' && !args.length) return install();
  if (action === 'uninstall' && !args.length) {
    unload();
    return rmSync(plist, { force: true });
  }
  mkdirSync(cycles, { recursive: true, mode: 0o700 });
  if (action === 'check' && !args.length) return check();
  return withCycleLock(() => cycleCommand(action, args));
}

function cycleCommand(action, args) {
  if (action === 'begin' && (!args.length || args.join(' ') === '--take-over')) return begin(args.length > 0);
  if (action === 'begin' && args.length === 2 && args[0] === '--resume-orphan' && args[1]) return begin(false, args[1]);
  if (action === 'wait' && args.length === 2 && args[0] === '--keep-working') return wait(args[1], true);
  if (action === 'wait' && args.length === 1 && args[0] !== '--keep-working') return wait(args[0], false);
  if (action === 'supervised' && args.length === 1 && kinds.includes(args[0])) {
    ownedCycle();
    return save(supervisionPath, { ...supervision(), [args[0]]: true });
  }
  if (!args.length) {
    if (action === 'continue') return replaceOpen(ownedCycle(), { state: 'working', lastAskedAt: null, waitingFor: null });
    if (action === 'status') return status();
    if (action === 'end') return end();
  }
  throw new Error('Usage: maintenance.mjs check | begin [--take-over | --resume-orphan <cycle ID>] | wait [--keep-working] <what> | continue | supervised <sync|update> | end | status | install | uninstall');
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
