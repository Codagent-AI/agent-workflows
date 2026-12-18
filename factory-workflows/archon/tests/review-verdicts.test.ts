import { afterEach, beforeEach, expect, test } from 'bun:test';
import { applyVerdicts, emptyState, startCycle, addFindings, type FindingState, type ReviewState, type Verdict } from '../.shared/lib/review.ts';
import { createSandbox, scriptPath, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

function run(name: string, inputs: Record<string, unknown>) {
  const env: NodeJS.ProcessEnv = { ...process.env, ARTIFACTS_DIR: box.path('artifacts') };
  for (const [key, value] of Object.entries(inputs)) {
    env[`INPUTS_${key.toUpperCase()}`] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  const result = Bun.spawnSync([process.execPath, scriptPath(name)], { cwd: box.dir, env });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return JSON.parse(result.stdout.toString());
}

test('INTEG-6 re-review persists mapped verdicts and brings only the rejected fix back', () => {
  const start = box.head(); box.commitFix();
  const prepared = run('prepare-review', { mode: 'initial', place: 'before-pr',
    start: { kind: 'git', commit: start, worktree: { status: 'clean' } }, change_dir: 'openspec/changes/demo' });
  const findings = ['Closed fix', 'Rejected fix', 'Decline', 'Reply'].map(title => ({
    title, file: 'file.txt', line: 1, severity: 'high', category: 'correctness', problem: title, fix: 'Correct the behavior',
  }));
  run('record-review', { ...prepared, mode: 'initial', review_name: 'review-change', result: { findings } });
  const actions = (['fixed', 'fixed', 'declined', 'declined'] as const).map((action, index) =>
    ({ id: `REVIEW-${index + 1}`, action, note: 'First response' }));
  const fix = (entries: typeof actions | { id: string; action: 'replied'; note: string }[]) =>
    run('record-review-fixes', { review_name: 'fix-review-findings', result: { actions: entries, blocked: false, reason: '' } });
  const judgeRound = (end: string, verdicts: { id: string; verdict: string; reason: string }[]) =>
    run('end-review-round', { end, review_name: 're-review', result: { verdicts, findings: [] } });
  judgeRound(fix(actions).end, [{ id: 'REVIEW-4', verdict: 'contested', reason: 'Review reply' }]);
  const second = fix([{ id: 'REVIEW-4', action: 'replied', note: 'Replied to concern' }]);
  judgeRound(second.end, ['accepted', 'contested', 'rejected', 'accepted'].map((verdict, index) =>
    ({ id: `REVIEW-${index + 1}`, verdict, reason: index === 1 ? 'Introduced a slow path' : 'Review reason' })));
  const { findings: [closed, open, declined, replied] } = JSON.parse(box.read('artifacts/review/state.json')) as ReviewState;
  expect(closed).toMatchObject({ state: 'closed', accepted_decline: false });
  expect(closed.history.at(-1)).toMatchObject({ action: 'confirmed', note: expect.stringContaining('accepted') });
  expect(open).toMatchObject({ state: 'open' });
  expect(open.history.at(-1)).toMatchObject({ action: 'rejected', note: expect.stringContaining('Introduced a slow path') });
  expect(declined).toMatchObject({ state: 'contested' });
  expect(declined.history.at(-1)).toMatchObject({ action: 'contested', note: expect.stringContaining('rejected') });
  expect(replied).toMatchObject({ state: 'closed', accepted_decline: true });
});

const mappings: [FindingState, Verdict['verdict'], FindingState, Verdict['verdict']][] = [
  ['replied', 'confirmed', 'closed', 'accepted'],
  ['replied', 'rejected', 'disputed', 'contested'],
  ['declined', 'confirmed', 'closed', 'accepted'],
];
test.each(mappings)('maps a %s finding with verdict %s to %s', (initial, verdict, expected, action) => {
  const state = emptyState();
  startCycle(state, { place: 'before-pr', round: 0, start: 'base', end: 'head' });
  addFindings(state, [{ title: 'Validate input', file: 'file.txt', line: 1, severity: 'high',
    category: 'quality', problem: 'Input can be empty', fix: 'Validate input before use' }]);
  const [finding] = state.findings;
  finding.state = initial;
  applyVerdicts(state, [{ id: finding.id, verdict, reason: 'Reviewer rationale' }]);
  expect(finding).toMatchObject({ state: expected, accepted_decline: action === 'accepted' });
  expect(finding.history.at(-1)).toMatchObject({ action, note: `Reviewer rationale (Reviewer returned ${verdict}.)` });
});
