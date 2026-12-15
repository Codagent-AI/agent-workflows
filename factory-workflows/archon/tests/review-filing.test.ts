import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createSandbox, reviewPublisher, scriptPath, type Sandbox } from './helpers.ts';
import { emptyRanking, type Ranking } from '../.shared/lib/review-inventory.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { factoryItem } from '../.shared/lib/review-factory.ts';
import { parseAnswer, startRound } from '../.shared/lib/review-round.ts';
import { disputeQuestion } from '../.shared/lib/review-questions.ts';
import { publishedItems, readPages } from '../.shared/lib/review-pages.ts';
import { checkResponse, recordRetest } from '../.shared/lib/review-work.ts';

let box: Sandbox;
let forge: ReturnType<typeof reviewPublisher>;
const folder = 'openspec/changes/demo';
const dir = () => box.path('artifacts');
const saved = () => JSON.parse(box.read('artifacts/review-answers-round-1.json'));
const issues = () => forge.seen.filter(call => call.op === 'workitem.create');
const choice = { item: 'factory:round', question: 0, option: 'file-issue', note: 'Please fix this.' };
const steps = { archive: { ok: true }, finalize: { ok: true } };
const questionless = { type: 'Risk', title: 'Settings', summary: 'Check the settings.', links: [], source: ['CHECK-1'], questions: [] };
const note = { item: 'CHECK-1', question: 0, option: 'note', note: 'Check phone layout.' };
const followUp = { item: 'DP-7', question: 0, option: 'follow-up', note: 'Track this separately.' };
const factoryRanking = (): Ranking => ({ ...emptyRanking(), yellow: [questionless], factory: [
  factoryItem(choice.item, 'A wasted round', 'The round repeated.', 'It delayed the result.'),
  factoryItem('factory:unchecked', 'Unselected', 'Summary', ''),
] });
const dataBlock = (round: number) =>
  JSON.parse(/id="page-data">([^<]+)/.exec(box.read(`artifacts/review-page-round-${round}.html`))?.[1] ?? '{}');

function publish(round: number, ranking: Ranking) {
  return publishPackage(forge.tools, { dir: dir(), folder, ranking }, { round, run: 'test-run', archonUrl: '' });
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
  publish(1, factoryRanking());
});
afterEach(() => box.dispose());

test('INTEG-3 feedback files selected factory issues once and records a linked recap', () => {
  start(answer('feedback', 1, [choice, note, { item: 'note', option: '', question: 0, note: 'Review the summary.' }]));
  const issue = issues()[0]?.request;
  expect(issue).toMatchObject({
    repo: { host: 'github.com', path: 'Codagent-AI/agent-workflows' },
    marker: '<!-- codagent factory: run test-run factory:round -->', title: 'A wasted round',
  });
  for (const text of ['The round repeated.', 'It delayed the result.', choice.note, 'test-run']) {
    expect((issue as { body: string }).body).toContain(text);
  }
  expect(JSON.stringify(issue)).not.toContain('owner/repo');
  const url = saved().answers[0].issue;
  expect(url).toContain('/issues/');
  start('');
  expect(issues()).toHaveLength(1);
  expect(saved().answers).toContainEqual(note);
  box.write('artifacts/review-response-round-1.json', JSON.stringify([
    { item: note.item, status: 'fixed', note: 'Checked the phone layout.' },
    { item: choice.item, status: 'no-change' }, { item: 'note', status: 'fixed', note: 'Addressed the note' },
  ]));
  expect(checkResponse(dir(), 2, false, { reason: '' }).ok).toBe(true);
  box.write('artifacts/review-response-round-1.json', JSON.stringify([{ item: 'unknown', status: 'no-change' }]));
  expect(checkResponse(dir(), 2, false, { reason: '' }).problems).toContain('unknown');
  publish(2, factoryRanking());
  const data = dataBlock(2);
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
  expect(parseAnswer(answer('merge', 1, [choice, { ...choice, option: 'fix' }]), page, null, publishedItems(dir(), page))?.answers).toEqual([choice]);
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

test.each<[typeof choice, string]>([[choice, 'fix'], [choice, 'leave'], [followUp, 'fix']])
  ('INTEG-3 a refused issue becomes orange, retries when requested and appears only in the filing round (%j, %s)', (request, option) => {
  const isFactory = request.option === 'file-issue';
  if (!isFactory) publish(1, { ...emptyRanking(), orange: [{ ...questionless, type: 'Dispute',
    title: 'DP-7: A deferred dispute', source: [request.item], questions: [disputeQuestion('')] }] });
  forge.refuseIssues('temporary failure');
  start(answer('feedback', 1, [request]));
  expect(JSON.parse(box.read('artifacts/step-results.json'))['follow-up'].problems).toContain('temporary failure');
  publish(2, emptyRanking());
  expect(dataBlock(2).orange[0].source).toEqual(['failure:follow-up']);
  expect(dataBlock(2).recap).toEqual([]);
  forge.refuseIssues('');
  start(answer('feedback', 2, [{ item: 'failure:follow-up', option, question: 0, note: '' }]));
  expect(issues()).toHaveLength(option === 'fix' ? 2 : 1);
  publish(3, emptyRanking());
  if (option === 'fix') {
    expect(saved().answers[0]).toMatchObject({ issueRound: 3, issue: expect.stringContaining('/issues/') });
    expect(dataBlock(3).recap).toContainEqual({
      note: isFactory ? 'Filed a factory issue:' : 'Filed a follow-up issue:',
      label: isFactory ? 'A wasted round' : 'A deferred dispute', href: saved().answers[0].issue,
    });
  } else expect(dataBlock(3).recap).toEqual([]);
  start(answer('feedback', 3, []));
  publish(4, emptyRanking());
  expect(dataBlock(4).recap).toEqual([]);
});

test.each([true, false])('INTEG-3 plain feedback keeps saved filing choices and a page answer replaces them (%s)', plain => {
  forge.refused('refused: approval required');
  expect(start(answer('merge')).mode).toBe('stale');
  expect(saved().answers).toEqual([choice]);
  const replacement = { ...choice, item: 'factory:unchecked' };
  expect(start(plain ? 'Review the spacing.' : answer('feedback', 1, [replacement])).mode).toBe('feedback');
  expect(saved().answers).toEqual([expect.objectContaining(plain ? choice : replacement)]);
  if (plain) expect(saved().note).toBe('Review the spacing.');
  expect(issues()).toHaveLength(1);
});

test('INTEG-3 the recap removes decision and dispute codes, lists declined requests and includes a passing retest', () => {
  start(answer('feedback', 1, [note]));
  box.write('artifacts/review-response-round-1.json', JSON.stringify([
    { item: note.item, status: 'fixed', note: 'DECIDE-9: Documented the fix (DISPUTE-2).' },
    { item: 'DECIDE-1', status: 'no-change', note: 'Kept the old behaviour.' },
    { item: 'note', status: 'declined', note: 'Left the phone layout for you to check.' },
    { item: 'DECIDE-2', status: 'spec-change', note: 'Asked whether the timeout should change in the spec.' },
    { item: 'DP-1', status: 'settled', note: 'Dropped the request.' },
  ]));
  recordRetest(dir(), 2, true, '');
  publish(2, emptyRanking());
  expect(dataBlock(2).recap).toEqual([
    { note: 'Documented the fix.' }, { note: 'Left the phone layout for you to check.' },
    { note: 'Asked whether the timeout should change in the spec.' }, { note: 'The selected acceptance journeys passed.' },
  ]);
});

test.each(['', 'still refused'])('INTEG-3 a merge retries a factory issue an earlier round could not file (%s)', refusal => {
  forge.refuseIssues('temporary failure');
  start(answer('feedback', 1, [choice]));
  box.write('artifacts/step-results.json', JSON.stringify({ ...JSON.parse(box.read('artifacts/step-results.json')), ...steps }));
  publish(2, emptyRanking());
  forge.refuseIssues(refusal);
  const result = start(answer('merge', 2, []));
  expect(result.mode).toBe('merged');
  expect(issues()).toHaveLength(2);
  if (refusal) {
    expect(result.reason).toContain('A wasted round');
    expect(box.read('artifacts/review/unfiled-issues.md')).toContain('It delayed the result.');
  } else {
    expect(result.reason).toBe('');
    expect(saved().answers[0].issue).toContain('/issues/');
  }
});
