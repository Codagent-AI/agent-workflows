import { afterEach, beforeEach, expect, test } from 'bun:test';
import { checkGate, startRound } from '../.shared/lib/acceptance.ts';
import { ARTIFACTS } from '../.shared/lib/artifacts.ts';
import { createSandbox, scriptPath, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

function run(script: string, folder: string, inputs: Record<string, string> = {}) {
  const result = Bun.spawnSync([process.execPath, scriptPath(script)], {
    cwd: box.dir, env: { ...process.env, ARTIFACTS_DIR: box.path(folder), ...inputs },
  });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return JSON.parse(result.stdout.toString());
}

function reset(previous: number, folder = 'evidence') {
  return run('reset-round-evidence', folder, { INPUTS_PREVIOUS_ROUND: String(previous), INPUTS_ROUNDS: '3' });
}

function ready(folder: string) {
  box.write(`${folder}/${ARTIFACTS.testedRevision}`, box.head());
  box.write(`${folder}/${ARTIFACTS.roundStatus}`, `READY ${box.head()}`);
  box.write(`${folder}/${ARTIFACTS.handoff}`, 'Round finished');
}

test('INTEG-1 archives each log and requires current evidence across acceptance, retest and resume', () => {
  const dir = 'evidence';
  const log = `${dir}/${ARTIFACTS.explorationLog}`;
  box.write(`${dir}/${ARTIFACTS.roundNumber}`, '1');
  box.write(log, 'First round observations');
  ready(dir);
  expect(reset(1).round).toBe(2);
  box.write(log, 'Second round observations');
  expect(reset(2).round).toBe(3);
  expect(box.read(`${dir}/${ARTIFACTS.explorationRoundLog(1)}`)).toBe('First round observations');
  expect(box.read(`${dir}/${ARTIFACTS.explorationRoundLog(2)}`)).toBe('Second round observations');
  expect(box.exists(log)).toBe(false);

  ready(dir);
  const gate = () => run('acceptance-gate', dir, { INPUTS_LAST: 'true' });
  expect(gate()).toMatchObject({ ready: false, reasons: expect.stringContaining(ARTIFACTS.explorationLog) });
  box.write(log, 'Partial third round observations');
  expect(reset(2).round).toBe(3);
  expect(box.read(log)).toBe('Partial third round observations');
  box.write(log, 'Third round observations');
  ready(dir);
  expect(gate()).toEqual({ ready: true, fix: false, reasons: '' });

  const retest = () => run('prepare-retest', dir, { INPUTS_REVIEW_ROUND: '2' });
  expect(retest().round).toBe(4);
  expect(box.exists(log)).toBe(false);
  box.write(log, 'Fourth round observations');
  expect(retest().round).toBe(4);
  expect(box.read(log)).toBe('Fourth round observations');
  expect(box.read(`${dir}/${ARTIFACTS.explorationRoundLog(3)}`)).toBe('Third round observations');
});

test('INTEG-1 resumes after a predecessor without a log and preserves an existing archive', () => {
  const log = `resume/${ARTIFACTS.explorationLog}`;
  const archived = `resume/${ARTIFACTS.explorationRoundLog(1)}`;
  box.write(`resume/${ARTIFACTS.roundNumber}`, '1');
  expect(reset(1, 'resume').round).toBe(2);
  box.write(log, 'Second round observations');
  expect(reset(1, 'resume').round).toBe(2);
  expect(box.read(log)).toBe('Second round observations');
  expect(box.exists(archived)).toBe(false);
  box.write(archived, 'Preserved first round');
  box.write(`resume/${ARTIFACTS.roundNumber}`, '1');
  startRound(box.path('resume'), '1', 3);
  expect(box.read(archived)).toBe('Preserved first round');
});

test('the acceptance gate refuses an empty current log even with an earlier archive', () => {
  ready('evidence');
  box.write(`evidence/${ARTIFACTS.explorationRoundLog(1)}`, 'Archived observations');
  box.write(`evidence/${ARTIFACTS.explorationLog}`, '');
  expect(checkGate(box.exec, box.path('evidence'), false)).toMatchObject({
    ready: false, fix: true, reasons: expect.stringContaining(ARTIFACTS.explorationLog),
  });
});

test('the acceptance gate refuses when local HEAD cannot be read', () => {
  ready('evidence');
  const exec: Sandbox['exec'] = (command, args, options) =>
    command === 'git' && args[0] === 'rev-parse'
      ? { status: 128, stdout: '', stderr: 'HEAD unavailable' }
      : box.exec(command, args, options);
  expect(checkGate(exec, box.path('evidence'), false)).toEqual({
    ready: false, fix: true, reasons: '- local HEAD could not be resolved',
  });
});
