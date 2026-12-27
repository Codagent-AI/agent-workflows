import { afterEach, beforeEach, expect, test } from 'bun:test';
import { reply, rule, Sandbox } from './helpers.ts';

const waiter = new URL('../../../human-workflows/archon/plugin/skills/implement-on-archon/wait-run.sh', import.meta.url).pathname;
const answeredAt = '2026-12-01T10:00:00Z';
const answeredSeconds = Date.parse(answeredAt) / 1000;

let box: Sandbox;
beforeEach(() => { box = new Sandbox({ git: false }); });
afterEach(() => box.dispose());

function runRecord(round: number, answered = false) {
  return { id: 'run', status: 'paused', metadata: { wait: { pauseId: `pause-${round}`,
    message: `Review round ${round}: answer the page`, ...(answered && { answeredAt }) } } };
}

function fakeWait(sequence: object[], now = answeredSeconds) {
  box.fake('archon', [
    rule(['workflow', 'get', 'run', '--cwd', box.dir, '--json'], ...sequence.map(record => reply(JSON.stringify(record)))),
    rule(['workflow', 'wait', 'run', '--cwd', box.dir, '--json', '--timeout'], reply('{"attention":{"kind":"human_input"}}')),
  ]);
  box.fake('date', [rule(['+%s'], reply(String(now))), rule([], reply('2026-12-01 10:00:00'))]);
  box.fake('sleep', [rule([], reply(''))]);
}

function invokeWait(...args: string[]) {
  const result = Bun.spawnSync(['bash', waiter, 'run', box.dir, '--out', box.path('run.json'), ...args],
    { env: process.env, timeout: 5000 });
  return { status: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
}

test('INTEG-2 stops at an unanswered review page without sleeping', () => {
  fakeWait([runRecord(1)]);
  const result = invokeWait();
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('STOPPED paused');
  expect(result.stdout).toContain('Review round 1:');
  expect(box.calls('sleep')).toHaveLength(0);
});

test('INTEG-2 waits through the answered pause and stops at the next review page', () => {
  fakeWait([runRecord(1, true), runRecord(2)]);
  const result = invokeWait();
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Review round 2:');
  expect(result.stdout).toContain('STOPPED paused');
  expect(JSON.parse(box.read('run.json'))).toEqual(runRecord(2));
  expect(box.calls('sleep').map(call => call.args)).toEqual([['60']]);
});

test('INTEG-2 reports an answer stuck for ten minutes', () => {
  fakeWait([runRecord(1, true)], answeredSeconds + 600);
  const result = invokeWait();
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('STOPPED not-continued');
  expect(box.calls('sleep')).toHaveLength(0);
});

test.each([
  ['--quiet-continuation', []],
  ['--continuation-since', [String(answeredSeconds + 600)]],
] as const)(
  'INTEG-2 retains %s for continuation retries',
  (flag, values) => {
    fakeWait([runRecord(1, true), runRecord(2)], answeredSeconds + 600);
    expect(invokeWait(flag, ...values).stdout).toContain('Review round 2:');
    expect(box.calls('sleep')).toHaveLength(1);
  },
);

test.each(['--answer', '--pause'])('INTEG-2 rejects removed %s option', option => {
  const result = invokeWait(option);
  expect(result.status).toBe(64);
  expect(result.stderr).toContain(`unknown option: ${option}`);
});
