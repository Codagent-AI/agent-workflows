import { afterEach, beforeEach, expect, test } from 'bun:test';
import { applyEdits, type EditData, type EditState } from '../.shared/lib/page-edit-actions.ts';
import { emptyRanking, inventory, type Item, type Ranking, type RequiredItem } from '../.shared/lib/review-inventory.ts';
import { placeRanking } from '../.shared/lib/review-package.ts';
import { applyPageReview, preparePageReview } from '../.shared/lib/page-review.ts';
import { buildPageData } from '../.shared/lib/review-page-data.ts';
import { retest, standardQuestion } from '../.shared/lib/review-questions.ts';
import { createSandbox, scriptPath, type Sandbox, writeRecordedOutput } from './helpers.ts';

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
    { action: 'replace', id: decision.id, item: { title: '' } },
    { action: 'move', id: factory.id, tier: 'red', slug: 'untyped', item: { links: [{ label: 'File', target: 'file.txt#L1' }] } },
    { action: 'add', tier: 'orange', slug: 'missing-file', item: { title: 'No file', summary: 'No file to link.' } },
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
  expect(changes.split('\n')).toHaveLength(8);
  for (const edit of [6, 7, 8, 9, 10, 11, 12, 13]) expect(changes).toContain(`(edit ${edit})`);
  expect(changes).toContain('new findings need a committed file link');
  expect(page.orange.flatMap(item => item.source)).not.toContain('finding:missing-file');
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

test('INTEG-1 applies partial live corrections and skips an incomplete addition', () => {
  const before = putRanking();
  const ranking = read<Ranking>(rankingFile);
  ranking.notTriedLive[0].source = ['CHECK-1'];
  box.write(rankingFile, JSON.stringify(ranking));
  const [line] = before.notTriedLive;
  const item = { title: '', summary: '', type: null, details: '', questions: null, links: null, evidence: '' };
  const live = { action: 'live', tier: '', reason: '', slug: '', files: [] };
  const corrections = [
    { feature: '', tests: 'Corrected tests', item, expected: { feature: line.feature, tests: 'Corrected tests' } },
    { feature: 'Corrected feature', tests: '', item, expected: { feature: 'Corrected feature', tests: 'Corrected tests' } },
    { feature: '', tests: '', item, expected: { feature: 'Corrected feature', tests: 'Corrected tests' } },
  ];
  for (const { expected, ...fields } of corrections) {
    const edit = { ...live, id: line.id, ...fields };
    expect(applyPageReview(reviewInput(), JSON.stringify({ edits: [edit] })).ok).toBe(true);
    const saved = read<Ranking>(rankingFile);
    expect(saved.notTriedLive).toEqual([{ ...expected, source: ['CHECK-1'] }]);
    expect(saved.factory.flatMap(entry => entry.source)).not.toContain('factory:placed');
    expect(preparePageReview(reviewInput(), box.path('run.jsonl')).ok).toBe(true);
  }

  const addition = { ...live, id: '', feature: '', tests: 'New tests', item: { ...item, title: 'Unused title' } };
  expect(applyPageReview(reviewInput(), JSON.stringify({ edits: [addition] })).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.notTriedLive).toEqual([{ feature: 'Corrected feature', tests: 'Corrected tests', source: ['CHECK-1'] }]);
  expect(itemWith(saved.factory, 'factory:placed').details).toContain('invalid Not tried live line');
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
  expect(saved.factory.flatMap(entry => entry.source)).not.toContain('factory:placed');
});

const proof = 'acceptance-commands/round-1/proof.txt';

function finish(op: string, result?: unknown) {
  const run = Bun.spawnSync([process.execPath, scriptPath('finish')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: box.path('artifacts'), INPUTS_OP: op, INPUTS_CHANGE_FOLDER: folder,
    INPUTS_RESULT: JSON.stringify(result), INPUTS_ROUND: '2',
  } });
  expect(run.exitCode, run.stderr.toString()).toBe(0);
  expect(JSON.parse(run.stdout.toString())).toMatchObject({ ok: true });
}

function setupPlacement() {
  box.write(`${folder}/decision-log.md`, '## DECIDE-1: Open decision\nOpen\n\n## DECIDE-2: Settled decision\nClosed by response\n');
  box.write(`${folder}/checklist.md`, [
    '| ID | Behavior | How to verify | Evidence | Status |', '|---|---|---|---|---|',
    '| CHECK-1 | Broken feature | Inspect | | failed |',
    '| CHECK-2 | CI feature | INTEG-1 | INTEG-1 in CI | not verified |',
  ].join('\n'));
  box.write(`${folder}/test-plan.md`, '### INTEG-1: CI test\n');
  box.git('add', folder); box.commit('record coverage and decisions');
  box.write('artifacts/pull-request.json', JSON.stringify({ base: 'main', head_revision: box.head() }));
  box.write('artifacts/step-results.json', JSON.stringify({ finalize: { ok: true } }));
  box.write('artifacts/ci/latest.json', JSON.stringify({ status: 'passed', headSha: box.head(), hadChecks: true, passedChecks: [{ name: 'test' }] }));
  box.write('artifacts/review/pages.json', JSON.stringify([{ round: 1, status: 'feedback sent', head: box.head() }]));
  box.write('artifacts/review-response-round-1.json', JSON.stringify([{ item: 'finding:resolved', status: 'fixed', logged: ['DECIDE-2'] }]));
  writeRecordedOutput(box, `artifacts/${proof}`, 'passed\n');
  box.write('artifacts/acceptance-commands/round-1/manifest.json', JSON.stringify([
    { title: 'Proof', shows: 'A test passed', excerpt: 'passed', output: 'proof.txt' },
  ]));
}

const productLink = { label: 'Product', target: 'file.txt#L1' };
const concern: Item = { type: 'Risk', title: 'Authored concern', summary: 'Keep this item', source: ['risk:authored'], links: [productLink] };

function rankingForPlacement() {
  const { required, context } = inventory({ ...reviewInput(), changeFolder: folder });
  expect(context.dismissed).toContain('DECIDE-2');
  const records = disputes.map(source => itemWith(required.map(row => row.item), source));
  const question = standardQuestion('Risk');
  return { ...emptyRanking(), keyEvidence: [{ file: proof }], yellow: [{
    ...concern, evidence: 'An unrecorded sentence',
    questions: [{ ...question, options: [...question.options, retest] }],
  }], orange: [{ ...records[0], source: disputes, links: records.flatMap(item => item.links),
    questions: records.flatMap(item => item.questions ?? []) }], leftOff: [{ source: 'risk:authored', reason: 'Invalid omission' }] };
}

function pageAsPublished() {
  const { context } = inventory({ ...reviewInput(), changeFolder: folder });
  return buildPageData({ ...reviewInput(), ranking: read<Ranking>(rankingFile) }, context.links, { round: 2, summary: '' });
}

function applyLossyPageEdits() {
  finish('prepare-page-review');
  const prepared = read<EditData>('artifacts/review-page-data.json');
  const row = itemWith(prepared.red, 'CHECK-1');
  const line = itemWith(prepared.notTriedLive, 'CHECK-2');
  const dispute = itemWith(prepared.orange, disputes[0]);
  finish('apply-page-edits', { edits: [
    { action: 'remove', id: row.id, reason: 'Hide the broken feature' },
    { action: 'remove', id: line.id, reason: 'Hide the CI-only feature' },
    { action: 'replace', id: dispute.id, item: { summary: 'Corrected dispute', questions: dispute.questions?.slice(0, 1) } },
    { action: 'pick-evidence', files: ['missing.txt'] },
  ] });
  return { row, line };
}

test('INTEG-1 names only dropped items and refused edits in the published page data', () => {
  setupPlacement();
  const mends = rankingForPlacement();
  finish('place-ranking', mends);
  const first = pageAsPublished();
  expect(itemWith(first.red, 'CHECK-1').title).toBe('Broken feature');
  expect(itemWith(first.yellow, 'DECIDE-1').title).toBe('Open decision');
  expect(itemWith(first.notTriedLive, 'CHECK-2').feature).toBe('CI feature');
  const authored = itemWith(first.orange, 'risk:authored');
  expect(authored.evidence).toBeFalsy();
  expect(authored.questions?.flatMap(question => question.options.map(option => option.id))).not.toContain('retest');
  expect(read<Ranking>(rankingFile).leftOff).toEqual([]);
  expect(first.factory).toEqual([]);
  expect(first.keyEvidence.map(pick => pick.file)).toEqual([proof]);

  finish('place-ranking', { ...mends, yellow: [...mends.yellow,
    { ...concern, title: 'Unlinked item', source: ['finding:unlinked'], links: [] },
    { ...concern, title: 'Settled and missing', source: ['DECIDE-2', 'finding:missing'] },
  ] });
  const { row, line } = applyLossyPageEdits();
  const page = pageAsPublished();
  expect(page.factory.map(item => item.source)).toEqual([['factory:placed']]);
  expect(page.factory[0].details?.split('\n')).toEqual([
    expect.stringContaining('Dropped Unlinked item because the item had no usable link'),
    expect.stringContaining('Dropped Settled and missing because source DECIDE-2 was already settled'),
    expect.stringContaining(`Skipped remove on ${row.id}: failures and open disputes must stay`),
    expect.stringContaining(`Skipped remove on ${line.id}: no other item or line covers a required source`),
  ]);
  expect(itemWith(page.red, 'CHECK-1').title).toBe(row.title);
  expect(itemWith(page.notTriedLive, 'CHECK-2')).toMatchObject({ feature: line.feature, tests: line.tests });
  expect(itemWith(page.orange, disputes[0])).toMatchObject({
    summary: 'Corrected dispute', questions: disputes.map(source => expect.objectContaining({ source })),
  });
  expect(page.keyEvidence).toEqual(first.keyEvidence);
});

function removeCoverage(row: RequiredItem, alternate: boolean, line: boolean) {
  const item = { ...row.item, id: 'orange-1' };
  const backup = { ...row.item, title: 'Other coverage', id: 'orange-2' };
  const live = { id: 'live-1', feature: 'CI feature', tests: 'CI test', source: row.item.source };
  const ranking = { ...emptyRanking(), orange: [...(line ? [] : [item]), ...(alternate ? [backup] : [])],
    notTriedLive: line ? [live] : [] };
  const data = { red: [], orange: ranking.orange, yellow: [], factory: [], leftOff: [], notTriedLive: ranking.notTriedLive };
  const state: EditState = { ranking, data, required: [row], context: { media: [], commands: [], commits: [], dismissed: [], journeys: [] },
    changedFindings: new Map(), allowEmptyEvidence: false, liveLines: new Map([[live.id, live]]), editedItems: new Map() };
  const id = line ? live.id : item.id;
  const notes = applyEdits(state, [{ action: 'remove', id, reason: 'Redundant', files: [], feature: '', tests: '', slug: '', tier: '' }]);
  return { notes, remaining: [...ranking.orange, ...ranking.notTriedLive].map(entry => entry.id), id };
}

test.each([
  [{ item: { ...concern, source: ['CHECK-3'] }, tier: 'red' }, false],
  [{ item: { ...concern, type: 'Late commit', source: ['a'.repeat(40)] }, tier: 'orange' }, false],
  [{ item: { ...concern, source: ['CHECK-3'] }, tier: 'list' }, true],
] satisfies [RequiredItem, boolean][])('removal protects the last coverage and permits redundant coverage (%j)', (required, line) => {
  const refused = removeCoverage(required, false, line);
  expect(refused.notes).toEqual([expect.stringContaining(`Skipped remove on ${refused.id}: no other item or line covers a required source`)]);
  expect(refused.remaining).toEqual([refused.id]);

  const removed = removeCoverage(required, true, line);
  expect(removed.notes).toEqual([]);
  expect(removed.remaining).toEqual(['orange-2']);
});
