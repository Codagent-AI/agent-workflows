import { emptyRanking, laterCommits } from '../.shared/lib/review-inventory.ts';
import { placeRanking } from '../.shared/lib/review-package.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { createSandbox, reviewPublisher, writeRecordedOutput } from './helpers.ts';
import { expect, test } from 'bun:test';
import { collectReview } from '../.shared/lib/review-send.ts';
import { markReviewed } from '../.shared/lib/review-revisions.ts';
import { render } from './review-dom.ts';

const note = { item: 'CHECK-1', question: 0, option: 'note', note: 'Try this on a phone' };
const filing = { item: 'factory:round', question: 0, option: 'file-issue', note: 'More context' };
const issue = { type: 'Factory, Agent decision', source: [filing.item, 'DECIDE-1'], answerItem: filing.item, title: 'A wasted round',
  summary: 'The run repeated a round.', details: 'It delayed the result.', links: [] };
const item = { type: 'Risk', source: [note.item], answerItem: note.item, title: 'Tested settings', summary: 'Needs a live check.', questions: [], links: [] };
const data = { title: 'Title', summary: 'Description data', head: 'head', run: 'run', round: 2, merge: true, repository: 'owner/repo',
  screenshots: [], commands: [], keyEvidence: [], recap: [], size: [], red: [],
  orange: [{ ...item, type: 'Late commit', source: ['sha'], answerItem: 'sha' }], yellow: [item], factory: [issue],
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
const question = { prompt: 'What should happen?', options: [{ id: 'fix', kind: 'work' as const, label: 'Fix' }, { id: 'leave', kind: 'accept' as const, label: 'Leave' }] };
const red = [
  { ...item, questions: [question] },
  { ...item, source: ['CHECK-3'], questions: [{ ...question, answerItem: 'CHECK-3' }] },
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

test.each([true, false])('INTEG-4 answered evidence opens the screenshot viewer with read-only comments (key evidence: %s)', key => {
  const shot = { kind: 'screenshot', file: 'shot.png', href: 'shot.png', title: 'Form capture', shows: 'Saved settings', round: 0 };
  const page = render({ ...data, screenshots: [shot], keyEvidence: key ? [shot] : [] }, {
    action: 'feedback', time: '2026-11-28T12:00:00Z', screenshotComments: [{ file: shot.file, round: 0, comment: 'Saved values look right.' }],
  });
  const main = page('main');
  expect(main.textContent).toContain('Saved values look right.');
  main.byTag('button')[0]?.onclick?.();
  const viewer = page('body').find('viewer');
  expect(viewer?.byTag('h3')[0].textContent).toBe(shot.title);
  expect(viewer?.byTag('textarea')[0]).toMatchObject({ disabled: true, value: 'Saved values look right.' });
});

test('INTEG-4 Not tried live follows key evidence and the full acceptance gallery', () => {
  const shot = { kind: 'screenshot', file: 'shot.png', href: 'shot.png', title: 'Form capture', shows: 'Saved settings', round: 0 };
  const command = { kind: 'command', file: 'run.txt', title: 'Command proof', shows: 'Passed check', round: 0, command: 'test', excerpt: 'passed' };
  const page = render({ ...data, screenshots: [shot], commands: [command], keyEvidence: [shot] });
  const main = page('main');
  expect(main.children.map(child => child.id)).toEqual(['summary', 'key-evidence', 'not-tried-live', 'concerns', 'factory-problems']);
  const gallery = main.children[1].children.find(child => child.id === 'acceptance-evidence');
  expect(gallery?.byTag('img')).toHaveLength(0);
  expect(gallery?.byTag('a')[0].href).toMatch(/^#evidence-/);
  expect(gallery?.byTag('pre').map(entry => entry.textContent)).toEqual([command.excerpt]);
});

test('a ranking with no valid pick has no key evidence section and keeps the full gallery', () => {
  const shot = { kind: 'screenshot', file: 'shot.png', href: 'shot.png', title: 'Form capture', shows: 'Saved settings', round: 1 };
  const command = { kind: 'command', file: 'run.txt', title: 'Command proof', shows: 'Passed check', round: 1, command: 'test', excerpt: 'passed' };
  const ranking = placeRanking({ ...emptyRanking(), keyEvidence: [{ file: 'missing.png' }] }, [], {
    media: [shot.file, command.file], commands: [command.file], journeys: [], commits: [], dismissed: [],
  });
  const main = render({ ...data, screenshots: [shot], commands: [command], keyEvidence: ranking.keyEvidence })('main');
  expect(main.children.map(child => child.id)).not.toContain('key-evidence');
  const gallery = main.children.find(child => child.id === 'acceptance-evidence');
  expect(gallery?.textContent).toContain('All acceptance evidence (1 screenshot, 1 command)');
  expect(gallery?.byTag('button').map(button => button.attributes.get('aria-label'))).toContain(`Enlarge ${shot.title}`);
  expect(gallery?.byTag('pre').map(pre => pre.textContent)).toEqual([command.excerpt]);
});

test('INTEG-5 opens a concerned command and moves the viewer to a picked screenshot', () => {
  const shot = { kind: 'screenshot', file: 'one.png', href: 'one.png', title: 'First', shows: 'First image', round: 1 };
  const picked = { ...shot, file: 'two.png', href: 'two.png', title: 'Picked', shows: 'Second image' };
  const entry = { kind: 'command', file: 'round-2/out.txt', title: 'Run output', shows: 'Data', round: 2, command: 'run', excerpt: 'observed' };
  const page = render({ ...data, screenshots: [shot, picked], commands: [entry], keyEvidence: [picked],
    yellow: [{ ...item, evidence: entry.file }] });
  const main = page('main');
  const row = main.find('cmd-row');
  if (!row) throw new Error('Expected collapsible command evidence');
  const anchor = main.find('item-more')?.byTag('a')[0];
  expect(anchor?.href).toBe(`#${row.id}`);
  expect(anchor?.attributes.has('target')).toBe(false);
  expect(row.open).toBe(false);
  anchor?.listeners.get('click')?.();
  expect(row.open).toBe(true);
  expect(row.scrolled).toBe(true);
  expect(main.byTag('pre').map(pre => pre.textContent)).toEqual(['observed']);
  main.find('thumb')?.onclick?.();
  page('body').find('viewer-bar')?.byTag('button').find(button => button.textContent === 'Next')?.onclick?.();
  expect(page('body').find('viewer-info')?.byTag('h3')[0].textContent).toBe('Picked');
});

test('INTEG-5 renders published tester evidence once from the actual page data', () => {
  const box = createSandbox();
  try {
    const file = 'acceptance-commands/round-1/full output.txt';
    writeRecordedOutput(box, `artifacts/${file}`, 'visible excerpt\nextra output\n');
    box.write('artifacts/acceptance-commands/round-1/manifest.json', JSON.stringify([{
      title: 'Tester title', outcome: 'I ran the check and saw the result.', links: [{ label: 'The result', href: 'https://example.org/result' }], excerpt: 'visible excerpt', output: 'full output.txt',
    }]));
    const ranking = { ...emptyRanking(), keyEvidence: [{ file, title: 'Old ranker title', shows: 'Old ranker evidence' }] };
    const forge = reviewPublisher(box);
    publishPackage(forge.tools, { dir: box.path('artifacts'), folder: '.', ranking });
    const html = box.read('artifacts/review-page.html');
    const pageData = JSON.parse(/id="page-data">([^<]*)/.exec(html)?.[1] ?? '{}');
    const main = render(pageData)('main');
    expect(main.byTag('pre').map(pre => pre.textContent)).toEqual(['visible excerpt']);
    const picked = main.find('cmd-row');
    expect(picked?.open).toBe(false);
    expect(picked?.byTag('summary')[0].textContent).toContain('I ran the check and saw the result.');
    const result = picked?.byTag('a').find(anchor => anchor.textContent === 'The result');
    expect([result?.href, result?.attributes.get('target')]).toEqual(['https://example.org/result', '_blank']);
    expect(main.textContent).not.toMatch(/extra output|Old ranker/);
    expect(main.byTag('a').find(anchor => anchor.textContent === 'Full output')?.href).toBe('acceptance-commands/round-1/full%20output.txt');
    const alias = main.find('all-shots')?.byTag('a')[0];
    expect(alias?.href).toBe(`#${picked?.id}`);
    alias?.listeners.get('click')?.();
    expect(picked?.open).toBe(true);
  } finally {
    box.dispose();
  }
});

test('INTEG-3 publishes recorded journey titles and removes Retest for a plan reference without a recording', () => {
  const box = createSandbox();
  try {
    const accepted = box.head();
    const first = box.commitFix('first journey change');
    const second = box.commitFix('second journey change');
    const artifact = { code: 'JOURNEY-1', title: 'Saved journey title', scenario: 'A user saves a setting.', repeat: 'Save and reload.' };
    const other = { ...artifact, code: 'JOURNEY-2', title: 'Saved second journey' };
    const reviewed = box.commitFix('fix covered by code review');
    const dir = box.path('artifacts');
    markReviewed(box.exec, dir, second, reviewed);
    box.write('artifacts/acceptance-journeys/round-1.json', JSON.stringify([artifact, other]));
    const questions = [{ prompt: 'Exercise the journey?', options: [
      { id: 'retest', label: 'Retest', kind: 'work' as const },
      { id: 'skip-retest', label: 'Continue without retesting', kind: 'accept' as const },
    ] }];
    const late = (commit: string, code: string) => ({ type: 'Late commit', title: commit, summary: 'The product changed.',
      links: [], source: [commit], questions, commits: [{ sha: commit, size: '1 file changed' }],
      journeys: [{ code, title: 'Ranker supplied title', commit }] });
    const forge = reviewPublisher(box);
    const cited = { ...late(first, artifact.code), journeys: [
      ...late(first, artifact.code).journeys, ...late(first, other.code).journeys,
    ] };
    const candidates = [cited, late(second, 'AT-2'), late(reviewed, other.code)];
    const unread = laterCommits({ exec: box.exec, dir, changeFolder: '.' }, accepted).flatMap(commit => commit.source);
    expect(unread).toEqual([first, second]);
    const ranking = { ...emptyRanking(), orange: candidates.filter(candidate => unread.includes(candidate.source[0])) };
    publishPackage(forge.tools, { dir: box.path('artifacts'), folder: '.', ranking });
    const html = box.read('artifacts/review-page.html');
    const page = render(JSON.parse(/id="page-data">([^<]*)/.exec(html)?.[1] ?? '{}'));
    expect(page('main').find('affected-journeys')?.textContent).toContain(artifact.title);
    expect(page('main').find('affected-journeys')?.byTag('a')[0].href).toContain(first);
    expect(page('main').byTag('input').filter(input => input.value === 'retest')).toHaveLength(1);
    const reruns = JSON.parse(box.read('artifacts/review/journeys-round-1.json'));
    expect(reruns).toEqual([
      expect.objectContaining({ ...artifact, commit: first }), expect.objectContaining({ ...other, commit: first }),
    ]);
    expect(page('main').textContent).toContain(other.title);
    expect(page('main').textContent).not.toContain(reviewed);
  } finally {
    box.dispose();
  }
});
