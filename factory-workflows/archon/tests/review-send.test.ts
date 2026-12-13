import { afterEach, beforeEach, expect, test } from 'bun:test';
import { factoryItem } from '../.shared/lib/review-factory.ts';
import { emptyRanking, type Item } from '../.shared/lib/review-inventory.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { createSandbox, reviewPublisher, type Sandbox } from './helpers.ts';
import { render } from './review-dom.ts';

let box: Sandbox;
let forge: ReturnType<typeof reviewPublisher>;
const folder = 'openspec/changes/demo';
const saved = 'artifacts/review-answers-round-1.json';
const archive = { ok: true };
const factory = factoryItem('factory:duplicate', 'Duplicate step', 'The step ran twice.', 'Two duplicate invocations.');
const item: Item = { type: 'Dispute', source: ['DISPUTE-1'], title: 'Change the default', summary: 'The default is under discussion.',
  links: [], questions: [{ prompt: 'How should the default work?', options: [
    { id: 'accept-default', label: 'Accept the default', kind: 'accept' },
    { id: 'defer', label: 'File a follow-up issue', kind: 'follow-up' },
    { id: 'alter', label: 'Change it', detail: 'Adjust the default.', kind: 'work' },
  ] }] };
const followUp = { item: 'DISPUTE-1', question: 0, option: 'defer' };
const file = { item: 'factory:duplicate', question: 0, option: 'file-issue' };

beforeEach(() => {
  box = createSandbox();
  forge = reviewPublisher(box);
  box.write(`${folder}/dispute-log.md`, '## DISPUTE-1: Change the default\nInclude the reasoning.\n');
});
afterEach(() => box.dispose());

function publish(blocked?: 'archive' | 'finalize') {
  const steps = { archive, finalize: archive, ...(blocked && { [blocked]: { ok: false, problems: 'retry needed' } }) };
  box.write('artifacts/step-results.json', JSON.stringify(steps));
  publishPackage(forge.tools, { dir: box.path('artifacts'), folder,
    ranking: { ...emptyRanking(), orange: [item], factory: [factory] } }, { round: 1, run: 'run', archonUrl: '' });
  return JSON.parse(/id="page-data">([^<]*)/.exec(box.read('artifacts/review-page.html'))?.[1] ?? '{}');
}

function start(text: string) {
  return startRound(forge.tools, { dir: box.path('artifacts'), folder, text });
}

function answer(action: 'feedback' | 'merge', answers: object[], extra = {}) {
  return JSON.stringify({ action, round: 1, head: box.head(), answers, screenshotComments: [], ...extra });
}

function requests() {
  return forge.seen.filter(call => ['pr.merge', 'workitem.create'].includes(call.op));
}

test('INTEG-2 refuses no-work feedback even if choices claim work, and accepts the same choices with comments', () => {
  publish();
  for (const choices of [[followUp], [file], [{ ...followUp, kind: 'work' }], [{ ...followUp, option: 'accept-default' }]]) {
    expect(start(answer('feedback', choices))).toMatchObject({ mode: 'stale', reason: expect.stringContaining('asks for no work') });
    expect(box.exists(saved)).toBe(false);
  }
  const comments = { commandComments: [{ ref: 'proof.txt', round: 1, comment: 'Check the second line.' }] };
  expect(start(answer('feedback', [followUp], comments)).mode).toBe('feedback');
  expect(requests().map(request => request.op)).toEqual(['workitem.create']);
});

test.each(['archive', 'finalize'] as const)('INTEG-2 allows no-work feedback on both boundaries when %s failed', async step => {
  const data = publish(step);
  const page = render({ ...data, orange: [item], red: [] });
  const input = page('main').byTag('input').find(element => element.value === 'accept-default');
  if (!input) throw new Error('Missing accept option');
  input.checked = true;
  page('#send-actions').find('send')?.onclick?.();
  await Bun.sleep(0);
  expect(page('#send-status').byTag('textarea')).toHaveLength(1);
  expect(start(answer('feedback', [followUp])).mode).toBe('feedback');
});

test('INTEG-2 the page refuses no-work sends and confirms both issue counts before sending Merge', async () => {
  const page = render(publish());
  const main = page('main');
  const option = main.byTag('input').find(element => element.value === 'defer');
  if (!option) throw new Error('Missing follow-up option');
  option.checked = true;
  const boxes = main.byTag('input').filter(input => input.type === 'checkbox');
  for (const boxInput of boxes) boxInput.checked = true;
  page('#send-actions').find('send')?.onclick?.();
  expect(page('#send-status').textContent).toContain('asks for no work');
  expect(page('#send-status').byTag('textarea')).toHaveLength(0);
  page('#send-actions').find('merge')?.onclick?.();
  const dialog = page('body').find('confirm');
  expect(dialog?.textContent).toContain('1 follow-up issue and 1 factory issue');
  expect(page('#send-status').byTag('textarea')).toHaveLength(0);
  dialog?.byTag('button').find(button => button.textContent === 'Merge')?.onclick?.();
  await Bun.sleep(0);
  const payload = page('#send-status').byTag('textarea')[0].value.split('\n')[0];
  expect(JSON.parse(payload)).toMatchObject({ action: 'merge', head: box.head(), round: 1, answers: [file, followUp] });
  expect(start(payload).mode).toBe('merged');
  expect(requests().map(request => request.op)).toEqual(['pr.merge', 'workitem.create', 'workitem.create']);
});

test.each(['conflict', 'approval', 'filing refused', 'external'])('INTEG-2 carries follow-ups through %s', scenario => {
  publish();
  if (scenario === 'conflict') forge.refused('refused: merge conflict');
  if (scenario === 'approval') forge.refused('refused: approval required');
  if (scenario === 'filing refused') forge.refuseIssues('permission denied');
  if (scenario === 'external') forge.merged();
  const result = start(answer('merge', [{ ...followUp, note: 'Include rollout notes.' }]));
  const expected = ({ conflict: 'refused', approval: 'stale' } as const)[scenario as 'conflict' | 'approval'] ?? 'merged';
  expect(result.mode).toBe(expected);
  if (scenario === 'approval') {
    forge.refused('');
    expect(start('merge').mode).toBe('merged');
  }
  expect(requests().filter(entry => entry.op === 'workitem.create')).toHaveLength(1);
  if (scenario === 'filing refused') {
    expect(result.reason).toContain(item.title);
    expect(box.read('artifacts/review/unfiled-issues.md')).toContain('Include rollout notes.');
  }
});

test.each([false, true])('INTEG-2 a factory note sends feedback with filing selected only when checked (%s)', checked => {
  const page = render({ ...publish(), orange: [] });
  const card = page('main').byTag('article')[0];
  card.byTag('input')[0].checked = checked;
  const note = card.byTag('textarea')[0];
  note.value = 'Investigate why the checks ran twice.';
  page('#send-actions').find('send')?.onclick?.();
  return Bun.sleep(0).then(() => {
    const payload = page('#send-status').byTag('textarea')[0].value.split('\n')[0];
    expect(JSON.parse(payload).answers).toEqual([{ ...file, option: checked ? 'file-issue' : 'note', note: note.value }]);
    expect(start(payload).mode).toBe('feedback');
    expect(requests()).toHaveLength(checked ? 1 : 0);
  });
});
