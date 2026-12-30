import { afterEach, beforeEach, expect, test } from 'bun:test';
import { checkGate, checkHandoff } from '../.shared/lib/acceptance.ts';
import { ARTIFACTS } from '../.shared/lib/artifacts.ts';
import { type Sandbox, createSandbox, scriptPath } from './helpers.ts';

const { handoff, explorationLog, roundStatus, testedRevision, explorationRoundLog } = ARTIFACTS;
const sha = 'a'.repeat(40);
const ready = { [handoff]: 'handoff', [explorationLog]: 'log', [roundStatus]: `READY ${sha}\n`, [testedRevision]: `${sha}\n` };

let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

function writeFiles(files: Record<string, string | undefined>): void {
  for (const [name, contents] of Object.entries(files)) {
    if (contents !== undefined) box.write(`artifacts/${name}`, contents);
  }
}

function handoffCheck() {
  return checkHandoff(box.path('artifacts'), 2);
}

function checkScript() {
  const result = Bun.spawnSync([process.execPath, scriptPath('check-handoff')], {
    cwd: box.dir,
    env: { ...process.env, INPUTS_ROUND: '2', ARTIFACTS_DIR: box.path('artifacts') },
  });
  expect(result.exitCode).toBe(0);
  return JSON.parse(result.stdout.toString());
}

test('complete handoffs accept final status and revision lines and earlier numbered logs', () => {
  writeFiles({ ...ready, [roundStatus]: `NOT_READY\r\nREADY ${sha}\r\n\r\n`,
    [testedRevision]: `prior line\n${sha}\n`, [explorationRoundLog(1)]: 'previous log' });
  expect(handoffCheck()).toEqual({ ok: true, problems: '' });
});

test.each([handoff, explorationLog])('missing and empty %s each make the handoff incomplete', name => {
  writeFiles({ ...ready, [name]: undefined });
  expect(handoffCheck()).toMatchObject({ ok: false, problems: expect.stringContaining(name) });
  writeFiles({ [name]: '' });
  expect(handoffCheck()).toMatchObject({ ok: false, problems: expect.stringContaining(name) });
});

test.each([undefined, '', 'READY', 'READY abc', `ready ${sha}`, 'unknown'])('incomplete status %p names the required verdict form', verdict => {
  writeFiles({ ...ready, [roundStatus]: verdict });
  const result = handoffCheck();
  expect(result.ok).toBe(false);
  expect(result.problems).toContain(roundStatus);
  expect(result.problems).toContain('NOT_READY or READY followed by a full 40-character commit SHA');
});

test.each([undefined, '', 'abc', 'x'.repeat(40)])('incomplete tested revision %p names the required SHA form', revision => {
  writeFiles({ ...ready, [testedRevision]: revision });
  const result = handoffCheck();
  expect(result.ok).toBe(false);
  expect(result.problems).toContain(`${testedRevision} must end with a full 40-character commit SHA`);
});

test.each([undefined, 'malformed'])('status %p and no tested revision allow an honest NOT_READY handoff', verdict => {
  writeFiles({ ...ready, [roundStatus]: verdict, [testedRevision]: undefined });
  const result = checkScript();
  expect(result.ok).toBe(false);
  expect(result.problems).toContain(roundStatus);
  expect(result.problems).toContain(`${testedRevision} must end with a full 40-character commit SHA for READY`);
  expect(result.problems).toContain('If you tested no commit, write NOT_READY without recording a tested revision');
  writeFiles({ [roundStatus]: 'NOT_READY' });
  expect(checkScript()).toEqual({ ok: true, problems: '' });
});

test('handoff accepts two full SHAs and the gate rejects the off-head tested revision', () => {
  writeFiles({ ...ready, [roundStatus]: `READY ${box.head()}` });
  expect(handoffCheck()).toEqual({ ok: true, problems: '' });
  const gate = checkGate(box.exec, box.path('artifacts'), false);
  expect(gate).toMatchObject({ ready: false, fix: true, reasons: expect.stringContaining(testedRevision) });
});

const completeNotReady = { ...ready, [roundStatus]: 'NOT_READY', [testedRevision]: undefined };

test.each([
  ['complete ready round', ready],
  ['complete NOT_READY round without a tested revision', completeNotReady],
] as const)('handoff script accepts %s', (_name, files) => {
  writeFiles(files);
  expect(checkScript()).toEqual({ ok: true, problems: '' });
});

test.each([
  ['missing handoff and status', { [handoff]: undefined, [roundStatus]: undefined },
    [`${handoff} is missing or empty`, `${roundStatus} is missing or empty`]],
  ['only numbered log', { [explorationLog]: undefined, [explorationRoundLog(2)]: 'log' }, [explorationLog, explorationRoundLog(2)]],
  ['both log names', { [explorationRoundLog(2)]: 'duplicate' }, [explorationLog, explorationRoundLog(2)]],
  ['short tested revision', { [testedRevision]: 'abc' }, [testedRevision]],
] as const)('handoff script reports %s', (_name, files, diagnostics) => {
  writeFiles({ ...ready, ...files });
  const result = checkScript();
  expect(result.ok).toBe(false);
  for (const diagnostic of diagnostics) expect(result.problems).toContain(diagnostic);
});

test.each([false, true])('handoff script reports faulty evidence only when handoff completeness fails (complete=%s)', complete => {
  if (complete) writeFiles(ready);
  writeFiles({
    'acceptance-commands/round-2/broken.txt': 'unrecorded output',
    'acceptance-commands/round-2/manifest.json': JSON.stringify([
      { title: 'Command', shows: 'Result', excerpt: 'unrecorded output', output: 'broken.txt' },
    ]),
  });
  const result = checkScript();
  expect(result.ok).toBe(complete);
  if (complete) expect(result.problems).toBe('');
  else {
    expect(result.problems).toContain(handoff);
    expect(result.problems).toContain('broken.txt: Error: output was not recorded');
  }
});

test.each(['acceptance-commands', 'acceptance-screenshots', 'acceptance-journeys'])(
  'a malformed %s root is reported without stopping handoff recovery',
  root => {
    writeFiles({ ...completeNotReady, [handoff]: undefined, [root]: 'not a directory' });
    const expected = handoffCheck();
    expect(expected.ok).toBe(false);
    expect(expected.problems).toContain(`${handoff} is missing or empty`);
    expect(expected.problems).toContain(`- ${box.path(`artifacts/${root}`)}: `);
    expect(expected.problems).toContain('ENOTDIR');
    expect(checkScript()).toEqual(expected);

    writeFiles({ [handoff]: 'complete' });
    expect(checkScript()).toEqual({ ok: true, problems: '' });
  },
);

test('the gate names a still-missing handoff and follows the ordinary not-ready path', () => {
  writeFiles({ ...ready, [roundStatus]: `READY ${box.head()}`, [testedRevision]: box.head(), [handoff]: undefined });
  expect(handoffCheck().ok).toBe(false);
  expect(checkGate(box.exec, box.path('artifacts'), false)).toEqual({
    ready: false,
    fix: true,
    reasons: `- ${handoff} is missing or empty`,
  });
});
