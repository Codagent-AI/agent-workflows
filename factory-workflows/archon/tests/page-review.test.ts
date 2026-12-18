import { readdirSync, renameSync } from 'node:fs';
import { applyPageReview } from '../.shared/lib/page-review.ts';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { emptyRanking, inventory, type Item, type Ranking } from '../.shared/lib/review-inventory.ts';
import type { EditData } from '../.shared/lib/page-edit-actions.ts';
import { checkRanking, placeRanking } from '../.shared/lib/review-package.ts';
import { factoryItem } from '../.shared/lib/review-factory.ts';
import { standardQuestion } from '../.shared/lib/review-questions.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { publishedItems, readPages } from '../.shared/lib/review-pages.ts';
import { createSandbox, reviewPublisher, scriptPath, type Sandbox, writeRecordedOutput } from './helpers.ts';

let box: Sandbox;
const folder = 'openspec/changes/demo';
const dir = () => box.path('artifacts');
const rankingFile = 'artifacts/review-attention.json';
const dataFile = 'artifacts/review-page-data.json';
const command = 'acceptance-commands/round-1/proof.txt';
const required = () => inventory({ exec: box.exec, dir: dir(), changeFolder: folder });
const read = <T>(file: string) => JSON.parse(box.read(file)) as T;
const put = (file: string, data: unknown) => box.write(file, JSON.stringify(data));
const finding = (type: string, title: string): Item => ({
  title, type, summary: `About ${title}`, details: 'Old details', evidence: '',
  links: [{ label: 'Product', target: 'file.txt#L1' }], questions: [standardQuestion(type)], source: [],
});

beforeEach(() => {
  box = createSandbox();
  box.addBareOrigin();
  box.write(`${folder}/decision-log.md`, '## DECIDE-1: First decision\nOpen\n\n## DECIDE-2: Second decision\nOpen\n\n## DECIDE-3: Third decision\nOpen\n');
  box.write(`${folder}/dispute-log.md`, '## DISPUTE-1: Open dispute\nOpen\n');
  box.write(`${folder}/checklist.md`, '| ID | Behavior | Status |\n|---|---|---|\n| CHECK-1 | Broken option | failed |\n');
  box.git('add', folder);
  box.commit('definition and logs');
  const head = box.commitFix();
  put('artifacts/pull-request.json', { base: 'main', head_revision: head });
  put('artifacts/step-results.json', { finalize: { ok: false, problems: 'CI missing' } });
  writeRecordedOutput(box, `artifacts/${command}`, 'printed\nprivate extra lines\n', 'run');
  writeRecordedOutput(box, 'artifacts/acceptance-commands/round-1/other.txt', 'printed\n', 'run');
  put('artifacts/acceptance-commands/round-1/manifest.json', ['proof.txt', 'other.txt'].map(name =>
    ({ title: name, shows: 'Tester sentence', excerpt: 'printed', output: name })));
  for (const name of ['sample.png', 'other.png']) box.write(`artifacts/acceptance-screenshots/round-1/${name}`, 'fake png');
  put('artifacts/acceptance-screenshots/round-1/manifest.json', ['sample.png', 'other.png'].map(name =>
    ({ file: name, title: name, shows: 'Tester screenshot', alt: name, revision: box.head() })));
});

afterEach(() => box.dispose());

function finish(op: string, data?: unknown, round = 1) {
  const run = Bun.spawnSync([process.execPath, scriptPath('finish')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: dir(), INPUTS_OP: op, INPUTS_CHANGE_FOLDER: folder,
    INPUTS_RESULT: JSON.stringify(data), INPUTS_ROUND: String(round), LOG_DIR: box.path('logs'), WORKFLOW_ID: 'review-test',
  } });
  expect(run.exitCode).toBe(0);
  return JSON.parse(run.stdout.toString()) as { ok: boolean; problems: string };
}

function placedRanking() {
  const inv = required();
  const ranking = placeRanking({ ...emptyRanking(), leftOff: [{ source: 'DECIDE-3', reason: 'Design settles it' }],
    keyEvidence: [{ file: command }] }, inv.required, inv.context);
  ranking.factory = [factoryItem('factory:wrong-step', 'Misattributed step', 'The wrong step got credit.', '')];
  const question = standardQuestion('Risk');
  question.options.reverse();
  ranking.orange.push({ ...finding('Risk', 'Extra risk'), source: ['risk:extra'], questions: [question] });
  ranking.notTriedLive = [{ feature: 'Feature one', tests: 'tests one', source: [] }, { feature: 'Feature two', tests: 'tests two', source: [] }];
  put(rankingFile, ranking);
  return ranking;
}

const pageData = () => read<EditData & { changedFiles: string[]; records: { artifacts: string; runLog: string } }>(dataFile);

function present<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Expected a page item or record');
  return value;
}

function moveAndReplace(data: EditData) {
  const risk = present(data.orange.find(item => item.title === 'Extra risk'));
  const dispute = present(data.orange.find(item => item.source.includes('DISPUTE-1')));
  const factory = present(data.factory.find(item => item.source.includes('factory:wrong-step')));
  return [
    { action: 'move', id: risk.id, sources: risk.source, tier: 'yellow', item: { title: null } },
    { action: 'move', id: risk.id, sources: risk.source, tier: 'factory' },
    { action: 'replace', id: dispute.id, sources: dispute.source, item: { ...dispute, summary: 'Updated dispute', details: '' } },
    { action: 'move', id: factory.id, sources: factory.source, tier: 'red', slug: 'pr-cause', item: finding('Factory, Failure', 'PR caused it') },
  ];
}

function removeAndRestore(data: EditData) {
  const bySource = (code: string) => present([...data.red, ...data.orange, ...data.yellow].find(item => item.source.includes(code)));
  const edits = ['DECIDE-1', 'DECIDE-2', 'failure:finalize', 'DISPUTE-1'].map(code => ({
    action: 'remove', id: bySource(code).id, sources: bySource(code).source, reason: code === 'DECIDE-2' ? '' : 'Definition already settled it',
  }));
  return [...edits, { action: 'move', id: data.leftOff[0].id, sources: ['DECIDE-3'], tier: 'yellow' }];
}

test('INTEG-1 applies ordered edits, rechecks required sources and writes one fix card', () => {
  const initial = placedRanking();
  initial.red = initial.red.filter(item => !item.source.includes('failure:finalize'));
  initial.factory.push(factoryItem('factory:placed', 'Earlier pass', 'Prior corrections', 'Earlier placement note.'));
  put(rankingFile, initial);
  expect(finish('prepare-page-review').ok).toBe(true);
  const data = pageData();
  const fallback = present(data.red.find(item => item.source.includes('failure:finalize')));
  expect(data.leftOff[0].id).toBe('left-1');
  expect(data.changedFiles).toContain('file.txt');
  expect(data.records).toEqual({ artifacts: dir(), runLog: box.path('logs/review-test.jsonl') });
  expect(data.orange.flatMap(item => item.links)).toContainEqual(expect.objectContaining({ label: 'Product', target: 'file.txt#L1', resolved: true }));
  expect(box.calls('archon')).toEqual([]);
  const edits = [
    ...moveAndReplace(data), ...removeAndRestore(data),
    { action: 'move', id: present(data.red.find(item => item.source.includes('CHECK-1'))).id, sources: ['CHECK-1'], tier: 'yellow' },
    { action: 'add', tier: 'orange', slug: 'new-bug', item: finding('New finding', 'Missing guard') },
    { action: 'add', tier: 'factory', slug: 'extra', item: { ...finding('Factory', 'Waste'), questions: [] } },
    { action: 'replace', id: fallback.id, sources: fallback.source, item: { ...fallback, title: 'Finalize detail updated' } },
    { action: 'pick-evidence', files: ['missing.txt', command] },
    { action: 'live', id: 'live-1', sources: [], feature: 'Updated feature', tests: 'Updated tests' },
    { action: 'remove', id: 'live-2', sources: [], reason: 'Already tested' },
    { action: 'live', id: '', sources: [], feature: 'New feature', tests: 'New tests' },
    { action: 'remove', id: 'yellow-999', sources: ['DECIDE-2'], reason: 'Invalid id' },
    { action: 'remove', id: 'unknown', reason: 'Unknown item' },
  ];
  expect(finish('apply-page-edits', { edits })).toMatchObject({ ok: true });
  const saved = read<Ranking>(rankingFile);
  const inv = required();
  expect(checkRanking(saved, inv.required, inv.context, true).ok).toBe(true);
  expect(saved.yellow.map(item => item.source[0])).toEqual(expect.arrayContaining(['risk:extra', 'DECIDE-2', 'DECIDE-3']));
  expect(saved.yellow.find(item => item.source.includes('risk:extra'))).toMatchObject({ title: 'Extra risk', summary: 'About Extra risk', details: 'Old details', source: ['risk:extra'] });
  expect(saved.leftOff).toEqual([{ source: 'DECIDE-1', reason: 'Definition already settled it' }]);
  expect(saved.red).toEqual(expect.arrayContaining([
    expect.objectContaining({ source: ['CHECK-1'] }),
    expect.objectContaining({ source: ['failure:finalize'], title: 'Finalize detail updated' }),
    expect.objectContaining({ source: ['finding:pr-cause'], type: 'Failure' }),
  ]));
  expect(saved.orange.find(item => item.source.includes('DISPUTE-1'))).toMatchObject({ summary: 'Updated dispute', details: '' });
  expect(saved.keyEvidence).toEqual([{ file: command }]);
  expect(saved.notTriedLive.map(line => line.feature)).toEqual(['Updated feature', 'New feature']);
  expect(saved.factory.find(item => item.source.includes('factory:extra'))).toMatchObject({ type: 'Factory', questions: [] });
  const cards = saved.factory.filter(item => item.source.includes('factory:placed'));
  expect(cards).toHaveLength(1);
  for (const note of ['Earlier placement note', 'yellow to red', 'unknown item', 'open disputes', 'needs a reason', 'Skipped unknown files in pick-evidence: missing.txt']) expect(cards[0].details).toContain(note);
  expect(box.exists('artifacts/review/prints-round-1.json')).toBe(false);
  expect(read<object[]>('artifacts/review/findings.json')).toHaveLength(2);
});

test('INTEG-1 leaves an empty edit list untouched and accepts deliberately empty key evidence', () => {
  const ranking = placedRanking();
  ranking.factory.push(factoryItem('factory:placed', 'Earlier pass', 'Prior corrections', 'Earlier placement note.'));
  put(rankingFile, ranking);
  expect(finish('prepare-page-review').ok).toBe(true);
  const before = box.read(rankingFile);
  expect(finish('apply-page-edits', { edits: [] }).ok).toBe(true);
  expect(box.read(rankingFile)).toBe(before);
  expect(finish('apply-page-edits', { edits: [{ action: 'pick-evidence', files: [] }] }).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.keyEvidence).toEqual([]);
  expect(saved.factory.find(item => item.source.includes('factory:placed'))?.details).toBe('Earlier placement note.');
});

test.each(['prepare', 'apply'])('INTEG-2 reports %s errors, preserves the ranking and clears the problem on retry', step => {
  placedRanking();
  const before = box.read(rankingFile);
  if (step === 'prepare') {
    box.git('update-ref', '-d', 'refs/remotes/origin/main');
    expect(finish('prepare-page-review')).toMatchObject({ ok: false, problems: expect.stringContaining('pull request base') });
    box.git('fetch', 'origin');
  } else {
    box.write(dataFile, '{ malformed');
    expect(finish('apply-page-edits', { edits: [{ action: 'remove' }] }).ok).toBe(false);
  }
  expect(box.read(rankingFile)).toBe(before);
  const forge = reviewPublisher(box);
  const publish = (round: number) => {
    publishPackage(forge.tools, { dir: dir(), folder, ranking: read<Ranking>(rankingFile) }, { round, run: 'test', archonUrl: '' });
    return publishedItems(dir(), present(readPages(dir()).at(-1)));
  };
  const card = publish(1).find(item => item.source.includes('factory:page-review'));
  expect(box.read(rankingFile)).toBe(before);
  expect(card?.summary).toContain(step === 'prepare' ? 'was not reviewed' : 'edits were not applied');
  expect(finish('prepare-page-review').ok).toBe(true);
  expect(box.exists('artifacts/review/page-review-problems.json')).toBe(false);
  expect(publish(2).some(item => item.source.includes('factory:page-review'))).toBe(false);
});

test('INTEG-3 keeps accepted findings closed after link changes and dismisses a fixed finding', () => {
  const forge = reviewPublisher(box);
  const sources = ['left', 'changed', 'fixed', 'deleted'].map(name => `finding:${name}`);
  const paths = sources.map(source => `${source.split(':')[1]}.txt`);
  for (const path of paths) box.write(path, 'given line\noriginal line\n');
  box.git('add', ...paths);
  box.commit('add linked files');
  put('artifacts/pull-request.json', { base: 'main', head_revision: box.head() });
  placedRanking();
  expect(required().required.some(row => row.item.source.some(source => source.startsWith('finding:')))).toBe(false);
  expect(finish('prepare-page-review').ok).toBe(true);
  const edits = paths.map((path, index) => ({ action: 'add', tier: 'orange', slug: sources[index].split(':')[1],
    item: { ...finding('New finding', path), links: [{ label: path, target: `${path}#L2` }] } }));
  expect(finish('apply-page-edits', { edits }).ok).toBe(true);
  const head = box.head();
  publishPackage(forge.tools, { dir: dir(), folder, ranking: read<Ranking>(rankingFile) },
    { round: 1, run: 'test', archonUrl: '' });
  const answers = sources.map(item => ({ item, option: item === 'finding:fixed' ? 'fix' : 'leave', question: 0, note: '' }));
  put('artifacts/review-answers-round-1.json', { action: 'feedback', round: 1, head, answers, screenshotComments: [] });
  put('artifacts/review-response-round-1.json', [{ item: 'finding:fixed', status: 'fixed', note: '' }]);
  box.write('changed.txt', 'given line\nupdated line\n');
  box.git('add', 'changed.txt');
  box.git('rm', 'deleted.txt');
  box.commit('change and remove linked evidence');
  const second = required();
  const rows = second.required.filter(row => row.item.source.some(source => source.startsWith('finding:')));
  expect(rows).toEqual([]);
  const ranking = placeRanking(emptyRanking(), second.required, second.context);
  expect(checkRanking(ranking, second.required, second.context, true).ok).toBe(true);
});

test('page edits skip script-owned factory cards and findings without file links', () => {
  const ranking = placedRanking();
  const codes = ['factory:placed', 'factory:review-media', 'factory:page-review', 'factory:archive-links'];
  ranking.factory.push(factoryItem('factory:placed', 'Script adjustment', 'Reason', 'Previously moved.'));
  put('artifacts/archive/state.json', { link_problem: 'Existing archive problem' });
  put(rankingFile, ranking);
  // Prepare clears its stale problem, so supply the generated review problem to the data builder separately.
  box.write(`artifacts/${command}`, 'different excerpt');
  expect(finish('prepare-page-review').ok).toBe(true);
  const data = pageData();
  data.factory.push({ ...factoryItem('factory:page-review', 'Review problem', 'Failed review', 'Details'), id: 'factory-99' });
  put(dataFile, data);
  const cards = codes.map(code => present(data.factory.find(item => item.source.includes(code))));
  const wrong = present(data.factory.find(item => item.source.includes('factory:wrong-step')));
  const edits = [
    ...cards.map(card => ({ action: 'remove', id: card.id, sources: card.source, reason: 'Ignore the script' })),
    { action: 'unknown', id: wrong.id, sources: wrong.source },
    { action: 'add', tier: 'orange', slug: 'no-file', item: { ...finding('New finding', 'No link'), links: [] } },
    { action: 'move', id: wrong.id, sources: wrong.source, tier: 'red', slug: 'no-item', item: { title: null } },
  ];
  expect(finish('apply-page-edits', { edits }).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  const results = saved.factory.find(item => item.source.includes('factory:placed'))?.details;
  for (const card of cards) expect(results).toContain(`Skipped remove on ${card.id}: script factory items cannot be edited`);
  expect(results).toContain('invalid edit action');
  expect(results).toMatch(/missing links|file link/);
  expect(results).toContain('item needs a title, summary and valid type');
  expect(box.exists('artifacts/review/findings.json')).toBe(false);
});

test('a shared page-data builder failure still fails publication', () => {
  const ranking = placedRanking();
  box.write('artifacts/review/factory-shown.json', '{bad');
  expect(finish('prepare-page-review').ok).toBe(false);
  const forge = reviewPublisher(box);
  expect(() => publishPackage(forge.tools, { dir: dir(), folder, ranking })).toThrow();
  expect(box.exists('artifacts/review-page.html')).toBe(false);
});

test('archive link problems become a script-owned factory card on the page', () => {
  const ranking = placedRanking();
  put('artifacts/archive/state.json', { link_problem: 'Cannot write specs/widget/spec.md' });
  const forge = reviewPublisher(box);
  publishPackage(forge.tools, { dir: dir(), folder, ranking });
  const items = publishedItems(dir(), present(readPages(dir()).at(-1)));
  expect(items.find(item => item.source.includes('factory:archive-links'))?.details).toContain('specs/widget/spec.md');
});

test('ordered live edits preserve identity when two lines describe the same feature', () => {
  const ranking = placedRanking();
  ranking.notTriedLive = ['First case', 'Second case'].map(tests => ({ feature: 'Same feature', tests, source: [] }));
  put(rankingFile, ranking);
  expect(finish('prepare-page-review').ok).toBe(true);
  const edits = [
    { action: 'live', id: 'live-2', sources: [], feature: 'Corrected feature', tests: 'Updated case' },
    { action: 'live', id: 'live-2', sources: [], feature: 'Corrected feature', tests: 'Most recent case' },
    { action: 'live', id: 'live-2', sources: [], feature: '', tests: 'Invalid replacement' },
    { action: 'remove', id: 'live-1', sources: [], reason: 'Now covered' },
  ];
  expect(finish('apply-page-edits', { edits }).ok).toBe(true);
  expect(read<Ranking>(rankingFile).notTriedLive).toEqual([{ feature: 'Corrected feature', tests: 'Most recent case', source: [] }]);
});

test('INTEG-1 skips invalid ranked and factory edits without replacing their original items', () => {
  const ranking = placedRanking();
  expect(finish('prepare-page-review').ok).toBe(true);
  const data = pageData();
  const risk = present(data.orange.find(item => item.source.includes('risk:extra')));
  const decision = present(data.yellow.find(item => item.source.includes('DECIDE-1')));
  const factory = present(data.factory.find(item => item.source.includes('factory:wrong-step')));
  const broken = [{ label: 'Run record', target: 'review/private.json' }];
  const invalidFactory = [
    { ...factory, links: broken },
    { ...factory, questions: [standardQuestion('Failure')] },
    { ...factory, type: 'Failure' },
  ];
  const edits = [
    { action: 'replace', id: risk.id, sources: risk.source, item: { ...risk, links: [] } },
    { action: 'move', id: risk.id, sources: risk.source, tier: 'red', item: { ...risk, links: broken } },
    { action: 'replace', id: decision.id, sources: decision.source, item: { ...decision, links: broken } },
    ...invalidFactory.map(item => ({ action: 'replace', id: factory.id, sources: factory.source, item })),
    ...invalidFactory.map((item, index) => ({ action: 'add', tier: 'factory', slug: `invalid-${index}`, item })),
  ];
  expect(finish('apply-page-edits', { edits }).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.orange.find(item => item.source.includes('risk:extra'))).toEqual(ranking.orange.find(item => item.source.includes('risk:extra')));
  expect(saved.yellow.find(item => item.source.includes('DECIDE-1'))).toEqual(ranking.yellow.find(item => item.source.includes('DECIDE-1')));
  expect(saved.factory.filter(item => !item.source.includes('factory:placed')).map(item => item.source[0])).toEqual(['factory:wrong-step', 'factory:invalid-0']);
  const card = present(saved.factory.find(item => item.source.includes('factory:placed')));
  expect(card.details).toContain('item has no usable link or source record');
  expect(card.details).toContain('Removed broken or superseded links from First decision');
  expect(card.details).toContain('use one factory code, Factory first and no questions or journeys');
});

test('INTEG-1 retains valid picks when every requested file is unknown', () => {
  placedRanking();
  expect(finish('prepare-page-review').ok).toBe(true);
  expect(finish('apply-page-edits', { edits: [{ action: 'pick-evidence', files: ['unknown-a.txt', 'unknown-b.txt'] }] }).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.keyEvidence).toEqual([{ file: command }]);
  expect(saved.factory.find(item => item.source.includes('factory:placed'))?.details).toContain('Skipped pick-evidence: unknown files unknown-a.txt, unknown-b.txt');
});

test('INTEG-1 retains source and journey through a replacement followed by a text-preserving move', () => {
  const commit = box.commitFix('changed again');
  const journey = { code: 'JOURNEY-1', title: 'Open settings', commit };
  put('artifacts/acceptance-journeys/round-1.json', [{ ...journey, scenario: 'Open settings', repeat: 'Open Settings' }]);
  const ranking = placedRanking();
  const risk = present(ranking.orange.find(item => item.source.includes('risk:extra')));
  risk.journeys = [journey];
  risk.questions = [{ prompt: 'Test again?', options: [{ id: 'leave', kind: 'accept' as const, label: 'Leave' }, { id: 'retest', kind: 'work' as const, label: 'Retest' }] }];
  put(rankingFile, ranking);
  expect(finish('prepare-page-review').ok).toBe(true);
  const prepared = present(pageData().orange.find(item => item.title === 'Extra risk'));
  const edits = [
    { action: 'replace', id: prepared.id, sources: prepared.source, item: { ...prepared, title: 'Updated title', summary: 'Updated summary', journeys: [] } },
    { action: 'move', id: prepared.id, sources: prepared.source, tier: 'yellow', item: { title: null } },
  ];
  expect(finish('apply-page-edits', { edits }).ok).toBe(true);
  expect(read<Ranking>(rankingFile).yellow.find(item => item.source.includes('risk:extra'))).toMatchObject({
    title: 'Updated title', summary: 'Updated summary', details: 'Old details', source: ['risk:extra'], journeys: [journey],
  });
});

test('INTEG-2 rolls back earlier writes and removes staged files when the final rename fails', () => {
  placedRanking();
  expect(finish('prepare-page-review').ok).toBe(true);
  const priorFindings = '[  ]\n';
  const findings = 'artifacts/review/findings.json';
  const prints = 'artifacts/review/prints-round-1.json';
  box.write(findings, priorFindings);
  const before = box.read(rankingFile);
  const edits = [{ action: 'add', slug: 'before-failure', tier: 'orange', item: finding('New finding', 'A new defect') }];
  const renamed: string[] = [];
  const result = applyPageReview({ exec: box.exec, dir: dir(), folder, round: 1 }, JSON.stringify({ edits }), (from, to) => {
    renamed.push(String(to));
    if (to === box.path(rankingFile)) throw new Error('forced final rename failure');
    renameSync(from, to);
  });
  expect(renamed).toEqual([box.path(findings), box.path(rankingFile)]);
  expect(result).toMatchObject({ ok: false, problems: expect.stringContaining('forced final rename failure') });
  expect(box.read(rankingFile)).toBe(before);
  expect(box.read(findings)).toBe(priorFindings);
  expect(box.exists(prints)).toBe(false);
  expect([...readdirSync(dir()), ...readdirSync(box.path('artifacts/review'))].filter(name => name.endsWith('.tmp'))).toEqual([]);
  const forge = reviewPublisher(box);
  publishPackage(forge.tools, { dir: dir(), folder, ranking: read<Ranking>(rankingFile) });
  expect(publishedItems(dir(), present(readPages(dir()).at(-1))).find(item => item.source.includes('factory:page-review'))?.details)
    .toContain('forced final rename failure');
});

test('INTEG-1 prepares feedback recap commits as resolved and unresolved targets', () => {
  const ranking = placedRanking();
  const commit = box.head();
  const unknown = 'a'.repeat(40);
  const issue = 'https://github.com/owner/repo/issues/31';
  put('artifacts/review-response-round-1.json', [
    { item: 'DECIDE-1', status: 'fixed', commit, note: 'A recorded fix' },
    { item: 'DECIDE-2', status: 'fixed', commit: unknown, note: 'An unavailable fix' },
    { item: 'DECIDE-3', status: 'fixed', href: issue, label: 'Issue #31', note: 'A filed issue' },
  ]);
  expect(finish('prepare-page-review', undefined, 2).ok).toBe(true);
  expect(read<{ recap: object[] }>(dataFile).recap).toEqual([
    { note: 'A recorded fix', label: 'fix', target: `commit:${commit}`, resolved: true },
    { note: 'An unavailable fix', label: 'Review fix', target: `commit:${unknown}`, resolved: false },
    { note: 'A filed issue', label: 'Issue #31', target: issue, resolved: false },
  ]);
  const forge = reviewPublisher(box);
  publishPackage(forge.tools, { dir: dir(), folder, ranking }, { round: 2, run: 'test', archonUrl: '' });
  expect(box.read('artifacts/review-page.html')).toContain(`/commit/${commit}`);
  expect(box.read('artifacts/review-page.html')).not.toContain(`/commit/${unknown}`);
});

test.each(['replace', 'move'])('accepted %s persists the updated finding and basis', action => {
  placedRanking();
  expect(finish('prepare-page-review').ok).toBe(true);
  expect(finish('apply-page-edits', { edits: [
    { action: 'add', tier: 'orange', slug: 'retained', item: finding('New finding', 'Old claim') },
  ] }).ok).toBe(true);
  const file = 'artifacts/review/findings.json';
  const first = read<{ item: Item }[]>(file)[0].item;
  box.write('new.txt', 'Updated evidence\n');
  box.git('add', 'new.txt');
  box.commit('new evidence');
  expect(finish('prepare-page-review', undefined, 2).ok).toBe(true);
  const candidate = present(pageData().orange.find(entry => entry.source.includes('finding:retained')));
  expect(finish('apply-page-edits', { edits: [{
    action, tier: 'red', id: candidate.id, sources: candidate.source,
    item: { ...finding('New finding', 'Updated claim'), links: [{ label: 'New evidence', target: 'new.txt#L1' }] },
  }] }, 2).ok).toBe(true);

  const records = read<{ round: number; tier: 'orange' | 'red'; item: Item }[]>(file);
  expect(records).toHaveLength(1);
  const { round, tier, item } = records[0];
  expect(round).toBe(2);
  expect(tier).toBe(action === 'move' ? 'red' : 'orange');
  expect(item).toMatchObject({ title: 'Updated claim', source: ['finding:retained'], links: [{ target: 'new.txt#L1' }] });
  expect(item.basis).toBeTruthy();
  expect(item.basis).not.toBe(first.basis);
  expect(read<Ranking>(rankingFile)[tier].find(entry => entry.source.includes('finding:retained'))?.basis).toBe(item.basis);
  expect(box.exists('artifacts/review/prints-round-2.json')).toBe(false);
  expect(required().required.find(expected => expected.item.source.includes('finding:retained'))).toMatchObject({ tier, item: { title: 'Updated claim' } });
});

test('INTEG-3 a tier-only move keeps the deleted target and an accepted finding stays closed after restoration', () => {
  const source = 'finding:missing-file';
  const target = 'restorable.txt#L1';
  const findingFile = 'artifacts/review/findings.json';
  const item = { ...finding('New finding', 'Missing file'), source: [source], links: [{ label: 'Evidence', target }] };
  box.write('restorable.txt', 'Original\n');
  box.git('add', 'restorable.txt');
  box.commit('add evidence');
  put(findingFile, [{ round: 1, tier: 'orange', item }]);
  box.git('rm', 'restorable.txt');
  box.commit('remove evidence');
  const { required: rows, context } = required();
  put(rankingFile, placeRanking(emptyRanking(), rows, context));
  expect(finish('prepare-page-review', undefined, 2).ok).toBe(true);
  const candidate = present(pageData().orange.find(entry => entry.source.includes(source)));
  expect(candidate.links).toEqual([]);
  expect(finish('apply-page-edits', { edits: [{ action: 'move', tier: 'red', id: candidate.id, sources: [source] }] }, 2).ok).toBe(true);
  const ranking = read<Ranking>(rankingFile);
  expect(ranking.red.find(entry => entry.source.includes(source))?.links).toEqual([]);
  expect(read<{ tier: string; item: Item }[]>(findingFile)[0]).toMatchObject({ tier: 'red', item: { links: [{ target }] } });

  const forge = reviewPublisher(box);
  publishPackage(forge.tools, { dir: dir(), folder, ranking }, { round: 2, run: 'test', archonUrl: '' });
  put('artifacts/review-answers-round-2.json', { action: 'feedback', round: 2, head: box.head(),
    answers: [{ item: source, option: 'leave', question: 0, note: '' }] });
  expect(required().required.some(row => row.item.source.includes(source))).toBe(false);
  box.write('restorable.txt', 'Restored\n');
  box.git('add', 'restorable.txt');
  box.commit('restore evidence');
  expect(required().required.some(row => row.item.source.includes(source))).toBe(false);
});

test('placement failure terminates the node before a saved ranking can be published', () => {
  placedRanking();
  const before = box.read(rankingFile);
  box.write(`${folder}/checklist.md`, 'Broken checklist');
  const run = Bun.spawnSync([process.execPath, scriptPath('finish')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: dir(), INPUTS_OP: 'place-ranking', INPUTS_CHANGE_FOLDER: folder,
    INPUTS_RESULT: JSON.stringify(emptyRanking()),
  } });
  expect(run.exitCode).toBe(1);
  expect(run.stderr.toString()).toContain('checklist with Status column is missing');
  expect(run.stdout.toString()).toBe('');
  expect(box.read(rankingFile)).toBe(before);
  expect(box.exists(dataFile)).toBe(false);
});

test('INTEG-5 a null-field Late commit correction reaches publication with git facts', () => {
  const late = box.commitFix('Touch the product again');
  const ranking = placedRanking();
  const original = present(ranking.orange.find(item => item.source.includes(late)));
  expect(finish('prepare-page-review').ok).toBe(true);
  const prepared = present(pageData().orange.find(item => item.source.includes(late)));
  const fields = { type: null, title: null, summary: 'Corrected summary.', details: null, links: null, questions: null, evidence: null };
  const edits = [{ action: 'replace', id: prepared.id, item: fields }];
  expect(finish('apply-page-edits', { edits }).ok).toBe(true);
  const forge = reviewPublisher(box);
  publishPackage(forge.tools, { dir: dir(), folder, ranking: read<Ranking>(rankingFile) });
  const page = present(readPages(dir()).at(-1));
  expect(publishedItems(dir(), page).find(item => item.source.includes(late))).toMatchObject({
    summary: 'Corrected summary.', title: original.title, type: 'Late commit',
    commits: [{ sha: late, size: expect.stringContaining('1 file changed'), href: expect.stringContaining(late) }],
  });
});

test('a page edit cannot remove Failure from a combined item in either type position', () => {
  const ranking = placedRanking();
  ranking.orange.push({ ...finding('Risk, Failure', 'Product failure'), source: ['risk:product-failure'] });
  put(rankingFile, ranking);
  expect(finish('prepare-page-review').ok).toBe(true);
  const item = present(pageData().orange.find(entry => entry.title === 'Product failure'));
  expect(finish('apply-page-edits', { edits: [{ action: 'remove', id: item.id, reason: 'Reviewed' }] }).ok).toBe(true);
  const saved = read<Ranking>(rankingFile);
  expect(saved.orange.some(entry => entry.source.includes('risk:product-failure'))).toBe(true);
  expect(saved.factory.find(entry => entry.source.includes('factory:placed'))?.details).toContain('failures and open disputes must stay');
});
