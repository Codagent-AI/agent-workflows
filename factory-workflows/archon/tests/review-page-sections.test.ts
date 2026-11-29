import { expect, test } from 'bun:test';
import { collectReview } from '../.archon/workflows/codagent/.shared/lib/review-send.ts';
import { render } from './review-dom.ts';

const note = { item: 'CHECK-1', question: 0, option: 'note', note: 'Try this on a phone' };
const filing = { item: 'factory:round', question: 0, option: 'file-issue', note: 'More context' };
const issue = { type: 'Factory, Agent decision', source: [filing.item, 'DECIDE-1'], title: 'A wasted round',
  summary: 'The run repeated a round.', details: 'It delayed the result.', links: [] };
const item = { type: 'Risk', source: [note.item], title: 'Tested settings', summary: 'Needs a live check.', questions: [], links: [] };
const data = { title: 'Title', summary: 'Description data', head: 'head', run: 'run', round: 2, wait: true, merge: true, repository: 'owner/repo',
  screenshots: [], commands: [], keyEvidence: [], recap: [], size: [], red: [],
  orange: [{ ...item, type: 'Late commit', source: ['sha'] }], yellow: [item], factory: [issue],
  notTriedLive: [{ feature: 'Settings preview', tests: 'test_preview', source: ['CHECK-2'] }] };

test('INTEG-4 renders evidence-free Not tried live and keeps factory cards outside concern counts', () => {
  const page = render(data);
  const main = page('main');
  expect(main.children.map(child => child.id)).toEqual(['summary', 'not-tried-live', 'concerns', 'factory-problems']);
  expect(main.children[1].byTag('li').map(line => line.textContent)).toEqual(['Settings preview — test_preview']);
  expect(main.children[2].byTag('article')).toHaveLength(2);
  expect(main.children[3].byTag('article')).toHaveLength(1);
  const card = main.children[3];
  expect(card.find('tags')?.children.map(tag => tag.textContent)).toEqual(['Factory', 'Agent decision']);
  expect(card.find('item-more')?.byTag('summary')).toHaveLength(1);
  expect(card.byTag('input')[0].checked).toBeFalse();
  expect(main.children[2].byTag('textarea')).toHaveLength(2);
  expect(page('.meta-row').find('concerns-total')?.byTag('b')[0].textContent).toBe('2');
  const counted = page('.rail > ol').byTag('a').filter(anchor => ['#not-tried-live', '#factory-problems'].includes(anchor.href));
  expect(counted.map(anchor => anchor.href)).toEqual(['#not-tried-live', '#factory-problems']);
  expect(counted.every(anchor => anchor.textContent.endsWith('(1)'))).toBe(true);
  const empty = render({ ...data, notTriedLive: [], factory: [], orange: [], yellow: [] });
  expect(empty('main').children.map(child => child.id)).toEqual(['summary', 'concerns']);
});

test.each(['feedback', 'merge'])('INTEG-4 collects the %s payload and restores read-only choices', action => {
  const payload = collectReview({
    action: action as 'feedback' | 'merge', round: 2, head: 'head', rows: [], screenshots: [], comments: new Map(),
    extra: [note, { ...note, item: 'sha', note: '' }], filing: [filing],
  });
  expect(payload).toMatchObject({
    action, round: 2, head: 'head', answers: action === 'merge' ? [filing] : [note, { ...note, item: 'sha', note: '' }, filing],
  });
  const page = render(data, { ...payload, time: '2026-11-28T12:00:00Z' });
  expect(page('#send-actions').byTag('button')).toHaveLength(0);
  const main = page('main');
  expect(main.byTag('input').map(input => [input.checked, input.disabled])).toEqual([[true, true]]);
  expect(main.byTag('textarea').every(field => field.disabled)).toBe(true);
  expect(main.byTag('textarea').map(field => field.value)).toContain(filing.note);
  expect(main.byTag('textarea').map(field => field.value).includes(note.note)).toBe(action === 'feedback');
});

function reviewWait() {
  const sent: Record<string, unknown>[] = [];
  const fetch = async (url: string, options: RequestInit) => {
    if (url.endsWith('/attention')) return Response.json({ item: {
      run: { id: 'run', occurrence: 'pause' }, message: 'Review round 2: waiting',
    } });
    sent.push(JSON.parse(JSON.parse(String(options.body)).text));
    return Response.json({ message: 'sent' });
  };
  return { sent, fetch };
}

const readNextTick = () => new Promise(resolve => setTimeout(resolve, 0));
const question = { prompt: 'What should happen?', options: [{ id: 'fix', label: 'Fix' }, { id: 'leave', label: 'Leave' }] };
const red = [
  { ...item, questions: [question] },
  { ...item, source: ['CHECK-3'], questions: [question] },
];

test('INTEG-4 blocked feedback marks unanswered concerns and sends full feedback after answers', async () => {
  const wait = reviewWait();
  const page = render({ ...data, red }, null, wait.fetch);
  const main = page('main');
  const send = page('#send-actions').find('send');
  send?.onclick?.();
  const questions = main.byTag('fieldset');
  expect(main.find('q-missing')).toBeDefined();
  expect(questions[0].scrolled).toBe(true);
  expect(page('#send-status').byTag('a').map(link => link.href)).toEqual(['#red-1', '#red-2']);
  expect(wait.sent).toEqual([]);
  for (const field of questions) field.byTag('input')[0].checked = true;
  const factory = main.children.find(child => child.id === 'factory-problems');
  if (!factory) throw new Error('Missing factory section');
  factory.byTag('input')[0].checked = true;
  factory.byTag('textarea')[0].value = filing.note;
  const yellowNote = main.byTag('article').find(article => article.id === 'yellow-1')?.byTag('textarea')[0];
  if (!yellowNote) throw new Error('Missing questionless note');
  yellowNote.value = note.note;
  send?.onclick?.();
  await readNextTick();
  expect(wait.sent).toHaveLength(1);
  expect(wait.sent[0]).toMatchObject({ action: 'feedback', round: 2, head: data.head,
    answers: expect.arrayContaining([filing, note, { ...note, item: 'sha', note: '' }]),
  });
});

test.each([false, true])('INTEG-4 merge sends only filing choices with conditional confirmation (%s)', async confirm => {
  const wait = reviewWait();
  const page = render({ ...data, red: confirm ? red : [], orange: [] }, null, wait.fetch);
  const factory = page('main').children.find(child => child.id === 'factory-problems');
  if (!factory) throw new Error('Missing factory section');
  factory.byTag('input')[0].checked = true;
  factory.byTag('textarea')[0].value = filing.note;
  page('#send-actions').find('merge')?.onclick?.();
  if (confirm) {
    const dialog = page('body').byTag('dialog')[0];
    expect(dialog.open).toBe(true);
    expect(dialog.byTag('p')[0].textContent).toContain('2 high');
    expect(dialog.byTag('p')[0].textContent).toContain('1 factory issue');
    dialog.byTag('button')[0].onclick?.();
    expect(wait.sent).toEqual([]);
    page('#send-actions').find('merge')?.onclick?.();
    page('body').byTag('dialog').at(-1)?.byTag('button')[1].onclick?.();
  }
  await readNextTick();
  expect(wait.sent).toEqual([{ action: 'merge', round: 2, head: data.head, answers: [filing] }]);
});

test.each([true, false])('INTEG-4 answered evidence keeps screenshot links and comments without buttons (key evidence: %s)', key => {
  const shot = { kind: 'screenshot', file: 'shot.png', href: 'shot.png', title: 'Form capture', shows: 'Saved settings', round: 0 };
  const page = render({ ...data, screenshots: [shot], keyEvidence: key ? [shot] : [] }, {
    action: 'feedback', time: '2026-11-28T12:00:00Z', screenshotComments: [{ file: shot.file, round: 0, comment: 'Saved values look right.' }],
  });
  const main = page('main');
  expect(main.byTag('a').some(anchor => anchor.href === shot.href)).toBe(true);
  expect(main.textContent).toContain('Saved values look right.');
  expect(main.byTag('button')).toHaveLength(0);
});

test('INTEG-4 Not tried live follows key evidence and the full acceptance gallery', () => {
  const shot = { kind: 'screenshot', file: 'shot.png', href: 'shot.png', title: 'Form capture', shows: 'Saved settings', round: 0 };
  const command = { kind: 'command', file: 'run.txt', title: 'Command proof', shows: 'Passed check', round: 0, command: 'test', excerpt: 'passed' };
  const page = render({ ...data, screenshots: [shot], commands: [command], keyEvidence: [shot] });
  const main = page('main');
  expect(main.children.map(child => child.id)).toEqual(['summary', 'key-evidence', 'not-tried-live', 'concerns', 'factory-problems']);
  const gallery = main.children[1].children.find(child => child.id === 'acceptance-evidence');
  expect(gallery?.byTag('img')).toHaveLength(1);
  expect(gallery?.byTag('pre').map(entry => entry.textContent)).toEqual([command.excerpt]);
});
