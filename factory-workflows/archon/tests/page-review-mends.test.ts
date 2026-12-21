import { afterEach, beforeEach, expect, test } from 'bun:test';
import type { EditData } from '../.shared/lib/page-edit-actions.ts';
import { emptyRanking, inventory, type Ranking } from '../.shared/lib/review-inventory.ts';
import { placeRanking } from '../.shared/lib/review-package.ts';
import { applyPageReview, preparePageReview } from '../.shared/lib/page-review.ts';
import { buildPageData } from '../.shared/lib/review-page-data.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

let box: Sandbox;
const folder = 'openspec/changes/demo';
const rankingFile = 'artifacts/review-attention.json';
const reviewInput = () => ({ exec: box.exec, dir: box.path('artifacts'), folder, round: 1 });
const read = <T>(path: string) => JSON.parse(box.read(path)) as T;
const disputes = ['DISPUTE-1', 'DISPUTE-2'];
beforeEach(() => {
  box = createSandbox();
  box.addBareOrigin();
  for (const name of ['decision', 'dispute']) {
    const body = name === 'decision' ? '## DECIDE-1: Decision\nOpen\n' : disputes.map(code =>
      `## ${code}: Separate request\nStatus: spec-change\n`).join('\n');
    box.write(`${folder}/${name}-log.md`, body);
  }
  box.write(`${folder}/checklist.md`, '| ID | Behavior | Status |\n|---|---|---|\n| CHECK-1 | Broken feature | failed |\n');
  box.git('add', folder); box.commit('define change');
  box.write('artifacts/pull-request.json', JSON.stringify({ base: 'main', head_revision: box.head() }));
});
afterEach(() => box.dispose());

function itemWith<T extends { source: string[] }>(items: T[], source: string): T {
  const found = items.find(item => item.source.includes(source));
  if (!found) throw new Error(`Page item not found: ${source}`);
  return found;
}

function putRanking() {
  const { required, context } = inventory({ ...reviewInput(), changeFolder: folder });
  const disputeItems = required.filter(row => disputes.includes(row.item.source[0])).map(row => row.item);
  const merged = { ...disputeItems[0], source: disputes, links: disputeItems.flatMap(item => item.links),
    questions: disputeItems.flatMap(item => item.questions ?? []) };
  const ranking = placeRanking({ ...emptyRanking(), orange: [merged] }, required, context);
  ranking.factory = [{ type: 'Factory', title: 'Existing factory item', summary: 'Factory details', source: ['factory:existing'], links: [] }];
  ranking.notTriedLive = [{ feature: 'Previous name', tests: 'Existing tests', source: [] }];
  box.write(rankingFile, JSON.stringify(ranking));
  expect(preparePageReview(reviewInput(), box.path('run.jsonl')).ok).toBe(true);
  return read<EditData>('artifacts/review-page-data.json');
}

test('INTEG-4 keeps repairable edit text and publishes restored questions, types, slugs and live line', () => {
  const before = putRanking();
  const dispute = itemWith(before.orange, disputes[0]);
  const decision = itemWith(before.yellow, 'DECIDE-1');
  const failure = itemWith(before.red, 'CHECK-1');
  const factory = itemWith(before.factory, 'factory:existing');
  const add = { action: 'add', tier: 'factory', item: { title: 'Repeated check', summary: 'The check was repeated.' } };
  const edits = [
    { action: 'replace', id: dispute.id, item: { summary: 'Corrected dispute', questions: dispute.questions?.slice(0, 1) } },
    { action: 'replace', id: decision.id, item: { type: [], title: 'Corrected decision' } },
    add, add,
    { action: 'replace', id: before.notTriedLive[0].id, feature: 'New name' },
    { action: 'replace', id: decision.id, item: { summary: '' } },
    { action: 'replace', id: factory.id, item: { questions: dispute.questions } },
    { action: 'remove', id: failure.id, reason: 'Ignore it' },
    { action: 'replace', id: 'red-999', item: { title: 'Unknown' } },
    { action: 'move', id: dispute.id, tier: 'factory' },
  ];
  expect(applyPageReview(reviewInput(), JSON.stringify({ edits }))).toEqual({ ok: true, problems: '' });
  const saved = read<Ranking>(rankingFile);
  const { context } = inventory({ ...reviewInput(), changeFolder: folder });
  if (!context.links) throw new Error('Missing page links');
  const page = buildPageData({ ...reviewInput(), ranking: saved }, context.links, { round: 1, local: true, summary: '' });
  expect(itemWith(page.orange, disputes[0])).toMatchObject({
    summary: 'Corrected dispute', questions: disputes.map(source => expect.objectContaining({ source })),
  });
  expect(itemWith(page.yellow, 'DECIDE-1')).toMatchObject({ type: 'Agent decision', title: 'Corrected decision', summary: decision.summary });
  expect(page.notTriedLive[0]).toMatchObject({ feature: 'New name', tests: 'Existing tests' });
  expect(itemWith(page.red, 'CHECK-1').title).toBe(failure.title);
  expect(itemWith(page.factory, 'factory:existing').questions).toEqual([]);
  expect(page.factory.flatMap(item => item.source)).toEqual(expect.arrayContaining(['factory:repeated-check', 'factory:repeated-check-2']));
  const changes = itemWith(page.factory, 'factory:placed').details ?? '';
  for (const reason of ['Adjusted questions', 'edit 6', 'edit 7', 'edit 8', 'edit 9', 'edit 10']) expect(changes).toContain(reason);
});

test('a live replacement preserves the feature and skips invalid replacement text', () => {
  const before = putRanking();
  const [line] = before.notTriedLive;
  const edits = [
    { action: 'replace', id: line.id, item: { summary: 'New tests' } },
    { action: 'replace', id: line.id, item: { title: '' } },
  ];
  expect(applyPageReview(reviewInput(), JSON.stringify({ edits })).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.notTriedLive).toEqual([{ feature: line.feature, tests: 'New tests', source: [] }]);
  expect(saved.factory.find(item => item.source.includes('factory:placed'))?.details).toContain('invalid Not tried live line');
});

test('a factory slug falls back for non-ASCII titles and fits the 60-character boundary', () => {
  putRanking();
  const longTitle = 'Repeated checks in an unusually long title with several words and more';
  const edits = ['日本語', longTitle].map(title => ({ action: 'add', tier: 'factory', item: { title, summary: 'Observed result.' } }));
  expect(applyPageReview(reviewInput(), JSON.stringify({ edits })).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.factory.find(item => item.title === '日本語')?.source).toEqual(['factory:item']);
  expect(saved.factory.find(item => item.title === longTitle)?.source)
    .toEqual(['factory:repeated-checks-in-an-unusually-long-title-with-several']);
});

test('INTEG-4 keeps a corrected summary when the edit also leaves a link label blank', () => {
  const page = putRanking();
  const dispute = itemWith(page.orange, disputes[0]);
  const edits = [{ action: 'replace', id: dispute.id, item: {
    summary: 'Corrected with a usable target', links: [{ label: '', target: 'file.txt#L1' }],
  } }];
  expect(applyPageReview(reviewInput(), JSON.stringify({ edits })).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  const item = itemWith(saved.orange, disputes[0]);
  expect(item.summary).toBe('Corrected with a usable target');
  expect(item.links).toContainEqual({ label: 'Source', target: 'file.txt#L1' });
  expect(saved.factory.at(-1)?.details).toContain('Filled a missing link label');
});
