import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import {
  agent, bin, calls, due, env, first, fixture, git, home, invoke, label, named, node, notices, prompts,
  readCycle, records, run, saveCycle, script, second, start, startState, tabs,
} from './scheduled-maintenance-fixture.ts';

test.each([
  ['first cycle', '', due, true],
  ['13 calendar days', start, '2027-01-17T09:00:00', false],
  ['14 calendar days with later start', start, due, true],
  ['no-update cycle started five days ago', '2027-01-13T11:15:00', due, false],
  ['14 calendar days across daylight saving', '2027-03-01T11:15:00', '2027-03-15T09:00:00', true],
] as const)('INTEG-1 due date: %s', (_name, previous, now, send) => {
  if (previous) saveCycle('cycles/2027-01-04.json', { ...startState, startedAt: previous });
  invoke(['check'], { MAINTENANCE_NOW: now });
  expect(prompts().map(call => call[2])).toEqual(send ? ['p1'] : []);
  expect(notices()).toEqual([]);
  expect(existsSync(join(records, 'open.json'))).toBe(false);
  expect(readFileSync(join(records, 'check.log'), 'utf8').trim().split('\n')).toHaveLength(1);
});

test('scheduled maintenance skips stray JSON and reports damaged cycle archives', () => {
  saveCycle('cycles/2027-01-04.json');
  saveCycle('cycles/2027-01-04-choices.json', {});

  invoke(['check'], { MAINTENANCE_NOW: '2027-01-17T09:00:00' });
  expect(readFileSync(join(records, 'check.log'), 'utf8')).toContain('Cycle not due');
  expect(prompts()).toEqual([]);

  invoke(['check'], { MAINTENANCE_NOW: due });
  expect(prompts().map(call => call[2])).toEqual(['p1']);
  expect(notices()).toEqual([]);

  saveCycle('cycles/2027-01-04-2.json', {});
  const status = run(['status']);
  expect(status.status).toBe(1);
  expect(status.stderr).toContain('2027-01-04-2.json: invalid cycle record');
});

test.each([
  ['named free', agent(1, 'done'), tabs, { pane: 'p1' }],
  ['named working', agent(1, 'working'), tabs, { reason: 'working' }],
  ['named blocked', agent(1, 'blocked'), tabs, { reason: 'blocked' }],
  ['named unknown', agent(1, 'unknown'), tabs, { reason: 'unknown' }],
  ['named missing', agent(1), [second, first], { pane: 'p2' }],
  ['named without Claude', agent(1, 'idle', 'codex'), tabs, { pane: 'p2' }],
] as const)('INTEG-1 selects the target: %s', (_name, preferred, tabList, { pane, reason }: { pane?: string; reason?: string }) => {
  fixture([preferred, agent(3), agent(2)], { tabs: tabList });
  invoke(['check'], { MAINTENANCE_HERDR_SESSION: 'isolated' });
  expect(calls('herdr').every(args => args[0] === '--session' && args[1] === 'isolated')).toBe(true);
  expect(prompts().map(call => call[2])).toEqual(pane ? [pane] : []);
  if (reason) expect(notices()).toEqual([expect.stringMatching(new RegExp(`${reason}[\\s\\S]*scheduled-maintenance`))]);
  else expect(notices()).toEqual([]);
});

test('INTEG-1 fallback skips non-free candidates and other workspaces', () => {
  fixture([agent(2, 'unknown'), agent(3), { ...agent(4), tab_id: 't2', workspace_id: 'w2' }], {
    tabs: [second, first],
  });
  invoke(['check']);
  expect(prompts().map(call => call[2])).toEqual(['p3']);
  expect(notices()).toEqual([]);
});

test('INTEG-1 considers free Claude panes in the named tab before fallback', () => {
  fixture([agent(1, 'working'), agent(2), { ...agent(4), tab_id: named.tab_id }]);
  invoke(['check']);
  expect(prompts().map(call => call[2])).toEqual(['p4']);
  expect(notices()).toEqual([]);
});

test('INTEG-1 delivers to the plain-text composer of a titled Claude session', () => {
  fixture([agent(1)], { composer: '────────────────\nprevious output\n──────────────── release ─\n❯\n────────────────\nReady' });
  invoke(['check']);
  expect(calls('herdr')).toContainEqual(['pane', 'read', '--source', 'visible', '--format', 'text', 'p1']);
  expect(prompts().map(call => call[2])).toEqual(['p1']);
  expect(notices()).toEqual([]);
});

test.each([
  ['slash draft', '❯ /help', 'unsent slash command'],
  ['shell mode', '! printf DRAFT_ONLY', 'unsent slash command'],
  ['shell draft', '❯ ! printf DRAFT_ONLY', 'unsent slash command'],
  ['unknown composer', '> something else', 'Cannot verify the Claude input box'],
] as const)('INTEG-1 leaves unsent input untouched and reports undelivered: %s', (_name, input, reason) => {
  fixture([agent(1)], { composer: `previous output\n────────────────\n${input}\n────────────────\nReady` });
  invoke(['check']);
  expect(prompts()).toEqual([]);
  expect(notices()).toEqual([expect.stringContaining(reason)]);
  expect(readFileSync(join(records, 'check.log'), 'utf8')).toContain('Prompt not delivered');
  expect(existsSync(join(records, 'open.json'))).toBe(false);
});

test.each([
  ['no Claude', [], {}, 'No free Claude'],
  ['missing workspace', [agent(1)], { workspaces: [] }, 'No agent-workflows workspace'],
  ['server unavailable', [agent(1)], { failure: 'no server listening' }, 'no server listening'],
  ['accepted with no working state', [agent(1)], { promptState: 'idle' }, 'did not start working'],
  ['stalled prompt', [agent(1)], { promptError: 'agent_prompt_stalled' }, 'agent_prompt_stalled'],
] as const)('INTEG-1 failed delivery is reported and retried: %s', (_name, agents, overrides, reason) => {
  fixture([...agents], overrides);
  invoke(['check']);
  expect(notices()).toEqual([expect.stringContaining(reason)]);
  expect(existsSync(join(records, 'open.json'))).toBe(false);
  fixture();
  invoke(['check'], { MAINTENANCE_NOW: '2027-01-19T09:00:00' });
  expect(prompts().at(-1)?.[2]).toBe('p1');
  expect(prompts().at(-1)?.slice(4)).toEqual(['--wait', '--until', 'working', '--timeout', '30000']);
  expect(notices()).toHaveLength(1);
});

test('INTEG-1 missing herdr executable reports failure without claiming the cycle', () => {
  rmSync(join(bin, 'herdr'));
  invoke(['check']);
  expect(notices()).toEqual([expect.stringContaining('ENOENT')]);
  expect(existsSync(join(records, 'open.json'))).toBe(false);
});

test.each(['{', '{}'])('INTEG-1 invalid open record is preserved: %s', corrupt => {
  writeFileSync(join(records, 'open.json'), corrupt);
  invoke(['check']);
  expect(prompts()).toEqual([]);
  expect(notices()).toEqual([expect.stringContaining('Cannot read')]);
  expect(readFileSync(join(records, 'open.json'), 'utf8')).toBe(corrupt);
});

test.each([
  ['idle owner', [agent(1, 'idle')], 'p1', null],
  ['done owner moved to a new pane', [agent(2, 'done', 'claude', 's1'), agent(1)], 'p2', null],
  ['owner working', [agent(1, 'working'), agent(2)], null, null],
  ['owner blocked', [agent(1, 'blocked'), agent(2)], null, 'blocked'],
  ['owner unknown', [agent(1, 'unknown'), agent(2)], null, 'unknown'],
  ['owner gone', [agent(2)], 'p2', null],
  ['new session in owner pane is not the working owner', [agent(1, 'working', 'claude', 'replacement'), agent(2)], null, 'working'],
  ['pane fallback when herdr omits the session ID', [agent(1, 'working', 'claude', null), agent(2)], null, null],
] as const)('INTEG-1 resumes an open cycle: %s', (_name, agents, pane, reason) => {
  saveCycle('open.json');
  fixture([...agents]);
  invoke(['check'], { MAINTENANCE_NOW: '2027-01-23T09:00:00' });
  expect(prompts().map(call => call[2])).toEqual(pane ? [pane] : []);
  if (pane) {
    expect(prompts()[0]?.[3]).toContain(`continue maintenance cycle ${startState.id}`);
    expect(prompts()[0]?.[3]).toContain(`begin --resume-orphan ${startState.id}`);
  }
  if (reason) expect(notices()).toEqual([expect.stringContaining(reason)]);
  else expect(notices()).toEqual([]);
  expect(readCycle()).toEqual(startState);
});

test('INTEG-1 weekly reminder updates the saved reminder date and names the tab', () => {
  const question = '- Approve sync\n- Check the release notes';
  invoke(['begin'], { MAINTENANCE_NOW: start });
  invoke(['wait', question], { MAINTENANCE_NOW: start });
  invoke(['check'], { MAINTENANCE_NOW: '2027-01-07T09:00:00' });
  expect(notices()).toEqual([`${question}\nOpen tab: ${named.label}`]);
  invoke(['check'], { MAINTENANCE_NOW: '2027-01-11T09:00:00' });
  expect(notices()).toEqual(Array(2).fill(`${question}\nOpen tab: ${named.label}`));
  expect(readCycle().lastAskedAt).toBe(new Date('2027-01-11T14:00:00Z').toISOString());
  invoke(['check'], { MAINTENANCE_NOW: '2027-01-12T09:00:00' });
  expect(notices()).toHaveLength(2);
  expect(prompts()).toEqual([]);
});

const secondSession = { CLAUDE_CODE_SESSION_ID: 's2', HERDR_PANE_ID: 'p2' };
const outsideSession = { CLAUDE_CODE_SESSION_ID: 'outside', HERDR_PANE_ID: '' };
const outsidePid = 90001;
const outsideStarted = 'Mon Jan  4 09:05:00 2027';
function outsideProcesses(pid: number, started = outsideStarted) {
  return {
    [process.pid]: `${pid} ${started} /bin/zsh`,
    [pid]: `1 ${started} /home/dev/.local/share/claude/versions/2.1.358`,
  };
}
const outsideProcess = outsideProcesses(outsidePid);
const unverifiableNotice = expect.stringContaining('Cannot verify outside owner has ended');

function expectNoHandoffForUnverifiableOwner() {
  invoke(['check']);
  expect(prompts()).toEqual([]);
  expect(notices()).toEqual([unverifiableNotice]);
}

test.each([
  ['live process', { processes: outsideProcess }, []],
  ['unreadable process state', { processError: 'ps unavailable' }, [unverifiableNotice]],
] as const)('INTEG-1 protects an external owner from morning takeover: %s', (_name, processState, expectedNotices) => {
  fixture([agent(2)], { processes: outsideProcess });
  const opened = JSON.parse(invoke(['begin'], outsideSession));
  const original = readCycle();
  fixture([agent(2)], processState);
  invoke(['check']);
  expect(prompts()).toEqual([]);
  expect(notices()).toEqual([...expectedNotices]);
  expect(JSON.parse(invoke(['begin', '--resume-orphan', opened.id], secondSession)).action).toBe('owned');
  expect(JSON.parse(invoke(['begin'], secondSession)).action).toBe('owned');
  expect(readCycle()).toEqual(original);
  invoke(['wait', '--keep-working', 'Approve sync'], outsideSession);
  expect(notices()).toEqual([...expectedNotices, 'Approve sync']);
});

test('INTEG-1 outside owner fingerprint uses UTC across caller time zones', () => {
  fixture([agent(2)], { processesByZone: {
    UTC: outsideProcess,
    'Asia/Tokyo': outsideProcesses(outsidePid, 'Mon Jan  4 18:05:00 2027'),
    'America/New_York': outsideProcesses(outsidePid, 'Mon Jan  4 04:05:00 2027'),
  } });
  invoke(['begin'], { ...outsideSession, TZ: 'Asia/Tokyo' });
  expect(readCycle().owner.process).toEqual({ pid: outsidePid, started: outsideStarted, zone: 'UTC' });
  invoke(['check'], { TZ: 'America/New_York' });
  expect(prompts()).toEqual([]);
  expect(notices()).toEqual([]);
});

test('INTEG-1 a legacy local-time fingerprint cannot establish PID reuse', () => {
  saveCycle('open.json', { ...startState, owner: {
    session: 'outside', pane: null, tab: null, process: { pid: outsidePid, started: 'Mon Jan  4 18:05:00 2027' },
  } });
  fixture([agent(2)], { processes: outsideProcess });
  expectNoHandoffForUnverifiableOwner();
  expect(JSON.parse(invoke(['begin'], secondSession)).action).toBe('owned');
});

test.each([
  ['exited process', {}],
  ['reused PID', { [outsidePid]: '1 Tue Jan  5 10:00:00 2027 /bin/zsh' }],
] as const)('INTEG-1 scheduled recovery resumes the existing cycle after an external owner is gone: %s', (_name, processes) => {
  fixture([agent(2)], { processes: outsideProcess });
  const opened = JSON.parse(invoke(['begin'], outsideSession));
  const original = readCycle();
  expect(original.owner).toEqual({ session: 'outside', pane: null, tab: null, process: { pid: outsidePid, started: outsideStarted, zone: 'UTC' } });
  fixture([agent(2)], { processes });
  invoke(['check']);
  expect(prompts().map(call => call[2])).toEqual(['p2']);
  fixture([agent(2), agent(1, 'working', 'claude', 'outside')], { processes });
  expect(JSON.parse(invoke(['begin'], secondSession)).action).toBe('owned');
  fixture([agent(2)], { processes });
  expect(JSON.parse(invoke(['begin'], secondSession))).toMatchObject({ action: 'continued', id: opened.id, log: opened.log });
  expect(readCycle()).toEqual({ ...original, owner: { session: 's2', pane: 'p2', tab: first.label } });
  invoke(['end'], secondSession);
  expect(run(['begin', '--resume-orphan', opened.id], secondSession).status).toBe(1);
  expect(existsSync(join(records, 'open.json'))).toBe(false);
});

test('INTEG-2 a manual start needs explicit takeover from an external named session', () => {
  const opened = JSON.parse(invoke(['begin'], outsideSession));
  const original = readCycle();
  fixture([agent(2)]);
  expectNoHandoffForUnverifiableOwner();
  expect(JSON.parse(invoke(['begin'], secondSession))).toMatchObject({ action: 'owned', owner: original.owner });
  expect(readCycle()).toEqual(original);
  expect(JSON.parse(invoke(['begin', '--take-over'], secondSession))).toMatchObject({
    action: 'continued', id: opened.id, owner: { session: 's2', pane: 'p2', tab: first.label },
  });
});

test.each([
  ['continue', ['continue']],
  ['wait', ['wait', '--keep-working', 'Approve sync']],
  ['supervised', ['supervised', 'sync']],
] as const)(
  'INTEG-2 a resumed outside owner refreshes its identity on %s', (_action, args) => {
    fixture([agent(2)], { processes: outsideProcess });
    invoke(['begin'], outsideSession);
    fixture([agent(2)], { processes: outsideProcesses(outsidePid + 1) });
    invoke([...args], outsideSession);
    expect(readCycle().owner.process.pid).toBe(outsidePid + 1);
    const previousNotices = notices();
    invoke(['check']);
    expect(prompts()).toEqual([]);
    expect(notices()).toEqual(previousNotices);
  },
);

test.each(['begin', 'continue'])('INTEG-2 %s clears a dead outside owner fingerprint when detection fails', action => {
  fixture([agent(2)], { processes: outsideProcess });
  invoke(['begin'], outsideSession);
  fixture([agent(2)]);
  invoke([action], outsideSession);
  expect(readCycle().owner.process).toBeUndefined();
  invoke(['check']);
  expect(prompts()).toEqual([]);
  expect(notices()).toEqual([unverifiableNotice]);
});

test('INTEG-2 resuming in a moved pane refreshes question, reminder and completion tabs', () => {
  const opened = JSON.parse(invoke(['begin'], { MAINTENANCE_NOW: start }));
  fixture([agent(2, 'idle', 'claude', 's1'), agent(1, 'working', 'claude', 'replacement')]);
  const moved = { HERDR_PANE_ID: 'p2' };
  expect(JSON.parse(invoke(['begin'], moved))).toMatchObject({ action: 'continued', id: opened.id });
  expect(readCycle().owner).toEqual({ session: 's1', pane: 'p2', tab: first.label });
  invoke(['wait', 'Approve sync'], { ...moved, MAINTENANCE_NOW: start });
  invoke(['check'], { MAINTENANCE_NOW: '2027-01-11T09:00:00' });
  invoke(['end'], moved);
  expect(notices()).toEqual([
    `Approve sync\nOpen tab: ${first.label}`,
    `Approve sync\nOpen tab: ${first.label}`,
    `Maintenance cycle ${opened.id} ended\nOpen tab: ${first.label}`,
  ]);
});

function spawnCycle(args: string[], extra: NodeJS.ProcessEnv = {}) {
  return Bun.spawn([node, script, ...args], {
    cwd: home, env: { ...env, ...extra }, stdout: 'pipe', stderr: 'pipe',
  });
}

test('INTEG-2 concurrent begins publish exactly one complete record and report the owner', async () => {
  const processes = [spawnCycle(['begin']), spawnCycle(['begin'], secondSession)];
  const results = await Promise.all(processes.map(async process => {
    expect(await process.exited).toBe(0);
    return JSON.parse(await new Response(process.stdout).text());
  }));
  expect(results.map(result => result.action).sort()).toEqual(['owned', 'started']);
  expect(results[0].owner).toEqual(results[1].owner);
  expect(results[0].owner.tab).toBe(readCycle().owner.tab);
  expect(results[0].id).toBe(readCycle().id);
  expect(results[1].id).toBe(readCycle().id);
});

test.each(['wait', 'end'] as const)('INTEG-2 a concurrent %s rechecks ownership after takeover', async action => {
  invoke(['begin']);
  const gate = join(home, 'tab-gate');
  const takeover = spawnCycle(['begin', '--take-over'], { ...secondSession, TEST_TAB_GATE: gate });
  try {
    for (let attempt = 0; attempt < 100 && !existsSync(`${gate}.ready`); attempt++) await Bun.sleep(20);
    expect(existsSync(`${gate}.ready`)).toBe(true);
    const previous = spawnCycle(action === 'wait' ? ['wait', 'Old owner'] : ['end']);
    await Bun.sleep(150);
    expect(previous.exitCode).toBeNull();
    writeFileSync(gate, '');
    expect(await takeover.exited).toBe(0);
    expect(await previous.exited).toBe(1);
    expect(await new Response(previous.stderr).text()).toContain('The cycle belongs to first');
    expect(readCycle()).toMatchObject({ owner: { session: 's2' }, state: 'working' });
    expect(notices()).toEqual([]);
  } finally {
    writeFileSync(gate, '');
    await takeover.exited;
  }
});

test('INTEG-2 live owner cannot be displaced or mutate state after explicit takeover', () => {
  const opened = JSON.parse(invoke(['begin']));
  expect(JSON.parse(invoke(['begin'])).action).toBe('continued');
  expect(JSON.parse(invoke(['begin'], secondSession))).toMatchObject({ action: 'owned', owner: { tab: named.label } });
  expect(run(['end'], secondSession).status).toBe(1);
  expect(readCycle().owner.session).toBe('s1');
  expect(JSON.parse(invoke(['begin', '--take-over'], secondSession))).toMatchObject({
    action: 'continued', id: opened.id, owner: { session: 's2', tab: first.label },
  });
  expect(run(['wait', 'Old owner']).status).toBe(1);
  expect(notices()).toEqual([]);
});

test.each([
  ['departed owner', [agent(2)], secondSession, 's2'],
  ['new session in same pane', [agent(1, 'idle', 'claude', 'replacement')], { CLAUDE_CODE_SESSION_ID: 'replacement' }, 'replacement'],
] as const)('INTEG-2 reclaims a cycle: %s', (_name, agents, caller, owner) => {
  const opened = JSON.parse(invoke(['begin']));
  fixture([...agents]);
  expect(JSON.parse(invoke(['begin'], caller))).toMatchObject({
    action: 'continued', id: opened.id, owner: { session: owner },
  });
});

test('INTEG-2 keep-working, wait, continue and end preserve state and notify the tab', () => {
  const opened = JSON.parse(invoke(['begin'], { MAINTENANCE_NOW: start }));
  const original = readCycle();
  invoke(['wait', '--keep-working', 'Approve risky package']);
  expect(readCycle()).toEqual(original);
  invoke(['wait', 'Approve merge']);
  expect(readCycle()).toMatchObject({ state: 'waiting', waitingFor: 'Approve merge' });
  invoke(['continue']);
  expect(readCycle()).toMatchObject({ state: 'working', waitingFor: null });
  invoke(['end']);
  expect(notices()).toEqual([
    expect.stringContaining(`Approve risky package\nOpen tab: ${named.label}`),
    expect.stringContaining(`Approve merge\nOpen tab: ${named.label}`),
    expect.stringContaining(named.label),
  ]);
  expect(JSON.parse(invoke(['status']))).toMatchObject({ open: null, nextDue: '2027-01-18' });
  expect(existsSync(join(records, 'cycles', `${opened.id}.json`))).toBe(true);
  expect(existsSync(join(records, 'open.json'))).toBe(false);
});

test('INTEG-2 distinct same-day cycles preserve records and supervision by merge kind', () => {
  const firstCycle = JSON.parse(invoke(['begin']));
  expect(firstCycle.needsSupervision).toEqual(['sync', 'update']);
  writeFileSync(firstCycle.log, 'first cycle');
  invoke(['end']);
  const secondCycle = JSON.parse(invoke(['begin']));
  expect(secondCycle).toMatchObject({ id: `${firstCycle.id}-2`, needsSupervision: ['sync', 'update'] });
  writeFileSync(secondCycle.log, 'second cycle');
  invoke(['supervised', 'update']);
  expect(JSON.parse(invoke(['begin'])).needsSupervision).toEqual(['sync']);
  invoke(['end']);
  const third = JSON.parse(invoke(['begin']));
  expect(third).toMatchObject({ id: `${firstCycle.id}-3`, needsSupervision: ['sync'] });
  invoke(['supervised', 'sync']);
  expect(JSON.parse(invoke(['begin'])).needsSupervision).toEqual([]);
  expect(readFileSync(firstCycle.log, 'utf8')).toBe('first cycle');
  expect(readFileSync(secondCycle.log, 'utf8')).toBe('second cycle');
  expect(existsSync(join(records, 'cycles', `${firstCycle.id}.json`))).toBe(true);
  expect(existsSync(join(records, 'cycles', `${secondCycle.id}.json`))).toBe(true);
});

test('INTEG-2 manual start without a herdr pane can close and count toward the next due date', () => {
  const outside = { HERDR_PANE_ID: '', CLAUDE_CODE_SESSION_ID: '' };
  expect(run(['begin'], outside).stderr).toContain('Cannot identify this maintenance caller');
  expect(existsSync(join(records, 'open.json'))).toBe(false);
  fixture([], { processes: outsideProcess });
  const cycle = JSON.parse(invoke(['begin'], outside));
  expect(cycle.owner.tab).toBeNull();
  const original = readCycle();
  fixture([], { processes: { ...outsideProcesses(outsidePid + 1), [outsidePid]: outsideProcess[outsidePid] } });
  expect(JSON.parse(invoke(['begin'], outside)).action).toBe('owned');
  expect(run(['end'], outside).status).toBe(1);
  expect(readCycle()).toEqual(original);
  fixture([], { processes: outsideProcess });
  expect(JSON.parse(invoke(['begin'], outside)).action).toBe('continued');
  invoke(['wait', '- Approve sync'], outside);
  invoke(['end'], outside);
  expect(notices()).toEqual(['- Approve sync', `Maintenance cycle ${cycle.id} ended`]);
  expect(JSON.parse(invoke(['status'])).nextDue).toBe('2027-02-01');
  expect(calls('herdr')).toEqual([]);
});

test('INTEG-2 an archived cycle stays closed when its completion notification fails', () => {
  const opened = JSON.parse(invoke(['begin']));
  const result = run(['end'], { TEST_OSASCRIPT_FAILURE: '1' });
  expect(result.status).toBe(0);
  expect(result.stderr).toContain(`Cycle ${opened.id} ended. Completion notification failed`);
  expect(existsSync(join(records, 'cycles', `${opened.id}.json`))).toBe(true);
  expect(existsSync(join(records, 'open.json'))).toBe(false);
});

test('INTEG-3 calendar job is portable, reinstallable and removable; linked worktree is refused', () => {
  const main = join(home, 'main & checkout');
  const linked = join(home, 'linked');
  const plist = join(home, 'Library', 'LaunchAgents', `${label}.plist`);
  const entry = '.claude/skills/scheduled-maintenance/maintenance.mjs';
  const installedScript = join(main, entry);
  const nodeEntry = join(home, '.local/bin/node');
  mkdirSync(dirname(nodeEntry), { recursive: true });
  symlinkSync(node, nodeEntry);
  mkdirSync(main);
  git(main, 'init', '-q');
  mkdirSync(dirname(installedScript), { recursive: true });
  copyFileSync(script, installedScript);
  git(main, 'add', '-f', entry);
  git(main, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'initial');
  git(main, 'worktree', 'add', '--detach', linked, 'HEAD');
  invoke(['install'], {}, main, installedScript);
  invoke(['install'], {}, main, installedScript);
  const propertyList = spawnSync('python3', [
    '-c', 'import json, plistlib, sys; print(json.dumps(plistlib.load(open(sys.argv[1], "rb"))))', plist,
  ], { encoding: 'utf8' });
  expect(propertyList.stderr).toBe('');
  expect(propertyList.status).toBe(0);
  const job = JSON.parse(propertyList.stdout);
  expect(job).toMatchObject({
    Label: label, ProgramArguments: [nodeEntry, installedScript, 'check'],
    WorkingDirectory: main, StartCalendarInterval: { Hour: 9, Minute: 0 }, RunAtLoad: false,
  });
  expect(job.EnvironmentVariables.PATH.split(delimiter)).toContain(join(home, '.local/bin'));
  expect(job.EnvironmentVariables.PATH.split(delimiter)).toContain('/opt/homebrew/bin');
  expect(readFileSync(join(home, 'loaded'), 'utf8')).toBe(plist);
  expect(calls('launchctl').map(call => call[0])).toEqual(['print', 'bootstrap', 'print', 'bootout', 'bootstrap']);
  invoke(['uninstall'], {}, main);
  expect(existsSync(plist)).toBe(false);
  expect(existsSync(join(home, 'loaded'))).toBe(false);
  expect(existsSync(records)).toBe(true);
  const refused = run(['install'], {}, linked, join(linked, entry));
  expect(refused.status).toBe(1);
  expect(refused.stderr).toContain('linked worktree');
  expect(existsSync(plist)).toBe(false);
});

test('INTEG-3 refuses to install from an unrelated main checkout before touching launchd', () => {
  const unrelated = join(home, 'unrelated checkout');
  mkdirSync(unrelated);
  git(unrelated, 'init', '-q');
  const result = run(['install'], {}, unrelated);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('checkout containing this maintenance script');
  expect(calls('launchctl')).toEqual([]);
  expect(existsSync(join(home, 'Library', 'LaunchAgents', `${label}.plist`))).toBe(false);
});
