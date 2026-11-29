import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createSandbox, reviewPublisher, scriptPath, type Sandbox } from './helpers.ts';
import { emptyRanking, type Ranking } from '../.archon/workflows/codagent/.shared/lib/review-inventory.ts';
import { publishPackage } from '../.archon/workflows/codagent/.shared/lib/publish-review.ts';
import { factoryItem } from '../.archon/workflows/codagent/.shared/lib/review-factory.ts';
import { parseAnswer, startRound } from '../.archon/workflows/codagent/.shared/lib/review-round.ts';
import { readPages } from '../.archon/workflows/codagent/.shared/lib/review-pages.ts';
import { checkResponse } from '../.archon/workflows/codagent/.shared/lib/review-work.ts';

let box: Sandbox;
let forge: ReturnType<typeof reviewPublisher>;
const folder = 'openspec/changes/demo';
const dir = () => box.path('artifacts');
const saved = () => JSON.parse(box.read('artifacts/review-answers-round-1.json'));
const issues = () => forge.seen.filter(call => call.op === 'workitem.create');
const choice = { item: 'factory:round', question: 0, option: 'file-issue', note: 'Please fix this.' };
const steps = { archive: { ok: true }, finalize: { ok: true } };

function publish(round: number, ranking: Ranking) {
  return publishPackage(forge.tools, { dir: dir(), folder, ranking }, { round, wait: true, run: 'test-run', archonUrl: '' });
}

function start(text: string) {
  return startRound(forge.tools, { dir: dir(), folder, text });
}

function answer(action: 'feedback' | 'merge', round = 1, answers = [choice]) {
  return JSON.stringify({ action, round, head: box.head(), answers, screenshotComments: [] });
}

beforeEach(() => {
  box = createSandbox();
  forge = reviewPublisher(box);
  box.write('artifacts/step-results.json', JSON.stringify(steps));
  publish(1, { ...emptyRanking(), factory: [
    factoryItem(choice.item, 'A wasted round', 'The round repeated.', 'It delayed the result.'),
    factoryItem('factory:unchecked', 'Unselected', 'Summary', ''),
  ] });
});
afterEach(() => box.dispose());

test('INTEG-3 feedback files selected factory issues once and records a linked recap', () => {
  start(answer('feedback'));
  const issue = issues()[0]?.request;
  expect(issue).toMatchObject({
    repo: { host: 'github.com', path: 'Codagent-AI/agent-workflows' },
    marker: '<!-- codagent factory: owner/repo#7 factory:round -->', title: 'A wasted round',
  });
  for (const text of ['The round repeated.', 'It delayed the result.', choice.note, 'https://github.com/owner/repo/pull/7', 'test-run']) {
    expect((issue as { body: string }).body).toContain(text);
  }
  const url = saved().answers[0].issue;
  expect(url).toContain('/issues/');
  start('');
  expect(issues()).toHaveLength(1);
  box.write('artifacts/review-response-round-1.json', JSON.stringify([
    { item: choice.item, status: 'no-change' }, { item: 'note', status: 'fixed', note: 'Addressed the note' },
  ]));
  expect(checkResponse(dir(), 2, false, '').ok).toBe(true);
  box.write('artifacts/review-response-round-1.json', JSON.stringify([{ item: 'unknown', status: 'no-change' }]));
  expect(checkResponse(dir(), 2, false, '').problems).toContain('unknown');
  publish(2, emptyRanking());
  const html = box.read('artifacts/review-page-round-2.html');
  const data = JSON.parse(/id="page-data">([^<]+)/.exec(html)?.[1] ?? '{}');
  expect(data.recap).toContainEqual({ note: 'Filed a factory issue:', label: 'A wasted round', href: url });
  expect(data.factory).toEqual([]);
});

test.each(['new', 'already merged', 'resume'])('INTEG-3 merge files pending choices only after a successful merge (%s)', mode => {
  if (mode === 'already merged') forge.merged();
  if (mode === 'resume') {
    forge.merged();
    box.write('artifacts/review-answers-round-1.json', JSON.stringify({
      ...JSON.parse(answer('merge')), time: 'earlier',
      answers: [{ ...choice, item: 'factory:unchecked', issue: 'https://example.test/already' }, choice],
    }));
  }
  const page = readPages(dir())[0];
  expect(parseAnswer(answer('merge', 1, [choice, { ...choice, option: 'fix' }]), page)?.answers).toEqual([choice]);
  expect(start(mode === 'resume' ? '' : answer('merge')).mode).toBe('merged');
  expect(issues()).toHaveLength(1);
  if (mode === 'new') expect(forge.seen.map(call => call.op).indexOf('pr.merge')).toBeLessThan(forge.seen.map(call => call.op).indexOf('workitem.create'));
  expect(saved().answers.some((entry: typeof choice) => entry.item === choice.item)).toBe(true);
  start('');
  expect(issues()).toHaveLength(1);
});

test('INTEG-3 refused post-merge issues are kept in artifacts and never retried', () => {
  forge.refuseIssues('permission denied');
  expect(start(answer('merge'))).toMatchObject({ mode: 'merged', reason: expect.stringContaining('A wasted round') });
  expect(box.read('artifacts/review/unfiled-issues.md')).toContain('It delayed the result.');
  const outcome = Bun.spawnSync([process.execPath, scriptPath('finish')], {
    cwd: box.dir, env: { ...process.env, ARTIFACTS_DIR: dir(), INPUTS_OP: 'end-run' },
  });
  expect(outcome.exitCode).toBe(0);
  expect(JSON.parse(outcome.stdout.toString())).toMatchObject({
    succeeded: true, reason: expect.stringContaining('review/unfiled-issues.md'),
  });
  start('');
  expect(issues()).toHaveLength(1);
});

test.each(['conflict', 'approval'])('INTEG-3 refused merge saves factory choices for the next action (%s)', mode => {
  forge.refused(mode === 'conflict' ? 'refused: merge conflict' : 'refused: approval required');
  expect(start(answer('merge')).mode).toBe(mode === 'conflict' ? 'refused' : 'stale');
  expect(saved().answers).toContainEqual(expect.objectContaining(choice));
  if (mode === 'approval') {
    expect(issues()).toHaveLength(0);
    forge.refused('');
    expect(start('merge').mode).toBe('merged');
  }
  expect(issues()).toHaveLength(1);
});

test.each(['fix', 'leave'])('INTEG-3 a refused factory issue becomes orange and retries only when requested (%s)', option => {
  forge.refuseIssues('temporary failure');
  start(answer('feedback'));
  expect(JSON.parse(box.read('artifacts/step-results.json'))['follow-up'].problems).toContain('temporary failure');
  publish(2, emptyRanking());
  const data = JSON.parse(/id="page-data">([^<]+)/.exec(box.read('artifacts/review-page-round-2.html'))?.[1] ?? '{}');
  expect(data.orange[0].source).toEqual(['failure:follow-up']);
  forge.refuseIssues('');
  start(answer('feedback', 2, [{ item: 'failure:follow-up', option, question: 0, note: '' }]));
  expect(issues()).toHaveLength(option === 'fix' ? 2 : 1);
});
