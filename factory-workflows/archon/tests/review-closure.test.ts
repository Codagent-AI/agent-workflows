import { mkdirSync } from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { emptyRanking, inventory, type Item, type Ranking } from '../.shared/lib/review-inventory.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { publishedItems, readPages } from '../.shared/lib/review-pages.ts';
import { standardQuestion } from '../.shared/lib/review-questions.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { createSandbox, reviewPublisher, scriptPath, type Sandbox } from './helpers.ts';

let box: Sandbox;
let forge: ReturnType<typeof reviewPublisher>;
const folder = 'openspec/changes/demo';
const dir = () => box.path('artifacts');
const choices = standardQuestion('Agent decision');
const custom = { ...choices, options: [{ id: 'keep-earlier', kind: 'accept', label: 'Keep earlier' }, ...choices.options] } as const;
const decision = (code: number, title: string, body = '') => `## DECIDE-${code}: ${title}\n${body}\n\n`;
const response = (item: string, status: string, logged?: string[]) => ({ item, status, note: 'Round response', logged });

function logs(decisions: string, disputes?: string) {
  box.write(`${folder}/decision-log.md`, decisions);
  if (disputes !== undefined) box.write(`${folder}/dispute-log.md`, disputes);
  box.git('add', folder);
  box.commit('update records');
}

function finish(op: string, round: number, payload?: unknown) {
  const run = Bun.spawnSync([process.execPath, scriptPath('finish')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: dir(), INPUTS_OP: op, INPUTS_CHANGE_FOLDER: folder,
    INPUTS_RESULT: JSON.stringify(payload), INPUTS_ROUND: String(round),
  } });
  expect(run.exitCode, run.stderr.toString()).toBe(0);
  return JSON.parse(run.stdout.toString()) as { ok: boolean; problems: string };
}

const current = () => inventory({ dir: dir(), exec: box.exec, changeFolder: folder });
const required = () => current().required.flatMap(row => row.item.source);
const checklist = (detail: string) => `| ID | Behavior | Status | Evidence |\n|---|---|---|---|\n| CHECK-1 | Export | failed | ${detail} |\n`;

beforeEach(() => {
  box = createSandbox();
  box.addBareOrigin();
  forge = reviewPublisher(box);
  box.write(`${folder}/checklist.md`, checklist('first failure'));
  box.write('artifacts/step-results.json', JSON.stringify({ archive: { ok: true }, finalize: { ok: true } }));
  box.write('artifacts/review/accepted-head.txt', box.head());
  box.write('artifacts/pull-request.json', JSON.stringify({ base: 'main', head_revision: box.head() }));
  logs([decision(1, 'Accepted'), decision(2, 'Custom accept'), decision(3, 'Work choice'), decision(4, 'Shared'),
    decision(5, 'Unknown option'), decision(10, 'Unanswered', 'Settled in review round 1'), decision(6, 'Note only'), decision(7, 'Blank note')].join(''),
  '## DISPUTE-1: Original title\n\n## DISPUTE-2: Work may need a spec change\n');
});
afterEach(() => box.dispose());

function roundOneRanking(): Ranking {
  const { required: rows } = current();
  const ranking = emptyRanking();
  const items = new Map(rows.map(row => [row.item.source[0], row.item]));
  const item = (source: string): Item => items.get(source) as Item;
  ranking.red = [{ ...item('CHECK-1'), questions: [choices] }];
  ranking.orange = [
    { ...item('DECIDE-3'), source: ['DECIDE-3', 'DECIDE-4'], questions: [choices] },
    ...['DISPUTE-1', 'DISPUTE-2'].map(source => ({ ...item(source), questions: [choices] })),
  ];
  ranking.yellow = [
    ...['DECIDE-1', 'DECIDE-5'].map(source => ({ ...item(source), questions: [choices] })),
    { ...item('DECIDE-2'), questions: [{ ...custom, options: [...custom.options] }] },
    item('DECIDE-6'), item('DECIDE-7'),
  ];
  return ranking;
}

function publish(round: number, ranking = emptyRanking()) {
  finish('prepare-ranking', round);
  expect(finish('place-ranking', round, ranking).ok).toBe(true);
  expect(finish('prepare-page-review', round)).toMatchObject({ ok: true, problems: '' });
  expect(finish('apply-page-edits', round, { edits: [] }).ok).toBe(true);
  const placed = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  publishPackage(forge.tools, { dir: dir(), folder, ranking: placed }, { round, run: 'test', archonUrl: '' });
  const page = readPages(dir()).at(-1);
  if (!page) throw new Error('Missing published page');
  return publishedItems(dir(), page).flatMap(item => item.source);
}

const choice = (item: string, option: string, note = '') => ({ item, question: 0, option, note });

function submitFirstRound() {
  const answers = [
    choice('DECIDE-1', 'leave'), choice('DECIDE-2', 'keep-earlier'), { ...choice('DECIDE-3', 'fix'), kind: 'accept' },
    choice('DECIDE-6', 'note', 'Look at defaults.'), choice('DECIDE-5', 'unknown-id'), choice('DECIDE-7', 'note'), choice('CHECK-1', 'leave'),
    choice('DISPUTE-1', 'leave'), choice('DISPUTE-2', 'fix'),
  ];
  const text = JSON.stringify({ action: 'feedback', round: 1, head: box.head(), answers, screenshotComments: [] });
  expect(startRound(forge.tools, { dir: dir(), folder, text }).mode).toBe('feedback');
}

function updateBetweenRounds(status: string) {
  box.write(`${folder}/checklist.md`, checklist('new evidence'));
  const original = box.read(`${folder}/decision-log.md`).replace('Accepted\n', 'Renamed decision\n- **Settled in review round 1**\n');
  logs(original + decision(8, 'New problem') + decision(9, 'Written for the answer'),
    '## DISPUTE-1: Renamed dispute\n\n## DISPUTE-2: Work may need a spec change\n\n## DISPUTE-3: New spec dispute\n- **Status:** spec-change\n- **Spec edit:** Explain the default.\n');
  const completed = status === 'missing' ? [] : [response('DECIDE-3', status, ['DECIDE-9'])];
  box.write('artifacts/review-response-round-1.json', JSON.stringify([
    ...completed, response('DISPUTE-2', 'spec-change', status === 'missing' ? undefined : ['DISPUTE-3']),
    response('DECIDE-8', 'fixed', ['DECIDE-9']), response('DECIDE-5', 'fixed'), response('DECIDE-6', 'declined', ['DECIDE-99']),
  ]));
  expect(finish('check-response', 2)).toMatchObject({ ok: false, problems: expect.stringContaining('unknown item or status') });
  expect(JSON.parse(box.read('artifacts/review-response-round-1.json')).at(-1))
    .toMatchObject({ item: 'DECIDE-6', status: 'declined', logged: [] });
}

test.each(['fixed', 'declined', 'missing'])('INTEG-1 follows saved choices and checked responses through three pages (%s)', status => {
  publish(1, roundOneRanking());
  submitFirstRound();
  updateBetweenRounds(status);
  const second = publish(2).filter(source => !source.startsWith('factory:') && source !== 'failure:check-response');
  expect(second).toEqual(expect.arrayContaining(['CHECK-1', 'DECIDE-6', 'DECIDE-8', 'DECIDE-10', 'DISPUTE-3']));
  for (const source of ['DECIDE-1', 'DECIDE-2', 'DECIDE-5', 'DECIDE-7', 'DISPUTE-1']) expect(second).not.toContain(source);
  for (const source of ['DECIDE-3', 'DECIDE-4', 'DECIDE-9']) expect(second.includes(source)).toBe(status !== 'fixed');
  expect(second.includes('DISPUTE-2')).toBe(status === 'missing');
  expect(box.exists('artifacts/review/answered.json')).toBe(false);
  expect(startRound(forge.tools, { dir: dir(), folder, text: 'Review the change in the summary.' }).mode).toBe('feedback');
  expect(publish(3)).toEqual(expect.arrayContaining(second));
  expect(required()).toEqual(expect.arrayContaining(second));
}, 10_000);

test.each([true, false])('INTEG-4 routes a spec edit to the proper work folder and drop closes without code changes (archived: %s)', archived => {
  const currentFolder = archived ? 'openspec/changes/archive/2026-01-01-demo' : folder;
  if (archived) {
    mkdirSync(box.path('openspec/changes/archive'), { recursive: true });
    box.git('mv', folder, currentFolder);
  }
  box.write(`${currentFolder}/dispute-log.md`, [
    '## DISPUTE-1: Timeouts', '- **Status:** spec-change', '- **Spec edit:** Permit a `30-second timeout`.',
    '', '## DISPUTE-2: Export', '- Status: spec-change', '- Spec edit: Add a column.',
  ].join('\n'));
  box.git('add', 'openspec');
  const head = box.commit('record the disputes');
  box.write('artifacts/step-results.json', JSON.stringify({ archive: { ok: archived }, finalize: { ok: true } }));
  const inv = inventory({ dir: dir(), exec: box.exec, changeFolder: currentFolder });
  const disputes = inv.required.map(row => row.item).filter(item => item.specChange);
  expect(disputes[0].questions?.[0].options[0]).toMatchObject({ id: 'spec-edit', kind: 'work', label: 'Permit a 30-second timeout' });
  const ranking = { ...emptyRanking(), orange: disputes };
  publishPackage(forge.tools, { dir: dir(), folder: currentFolder, ranking }, { round: 1, run: 'test', archonUrl: '' });
  const answer = JSON.stringify({ action: 'feedback', round: 1, head, answers: [
    choice('DISPUTE-1', 'spec-edit'), choice('DISPUTE-2', 'drop'),
  ], screenshotComments: [] });
  const round = startRound(forge.tools, { dir: dir(), folder: currentFolder, text: answer });
  expect(round).toMatchObject({ work: true, archive_needed: !archived, change_folder: currentFolder });
  expect(JSON.parse(box.read('artifacts/review-answers-round-1.json')).answers).toMatchObject([
    { item: 'DISPUTE-1', option: 'spec-edit', label: 'Permit a 30-second timeout' },
    { item: 'DISPUTE-2', option: 'drop' },
  ]);
  expect(box.head()).toBe(head);
  expect(inventory({ dir: dir(), exec: box.exec, changeFolder: currentFolder }).required.flatMap(row => row.item.source)).not.toContain('DISPUTE-2');
  box.write('artifacts/review-response-round-1.json', JSON.stringify([{ item: 'DISPUTE-1', status: 'fixed', note: 'Allowed a 30-second timeout.' }]));
  publishPackage(forge.tools, { dir: dir(), folder: currentFolder, ranking: emptyRanking() }, { round: 2, run: 'test', archonUrl: '' });
  expect(box.read('artifacts/review-page-round-2.html')).toContain('Allowed a 30-second timeout.');
});

test.each(['plain', 'page'])('INTEG-5 checked %s note and rejected page ID reach the next page', kind => {
  publish(1, roundOneRanking());
  const note = 'Look at the default first.';
  const answers = [choice('DECIDE-3', 'fix'), choice('DECIDE-1', 'fix')];
  const saved = kind === 'plain' ? { note, answers } : { answers: [...answers, choice('note', '', note)] };
  box.write('artifacts/review-answers-round-1.json', JSON.stringify(saved));
  const file = 'artifacts/review-response-round-1.json';
  const supplied = [
    response('orange-1', 'fixed', ['DISPUTE-1']),
    response('Look at the default', 'fixed'),
    response('DECIDE-3', 'fixed'),
    response('DECIDE-1', 'declined', ['DISPUTE-99']),
  ];
  box.write(file, JSON.stringify(supplied));
  const check = finish('check-response', 2);
  expect(check.ok).toBe(false);
  expect(check.problems).toContain('entry 1 (item "orange-1", status "fixed")');
  expect(check.problems).toContain('DISPUTE-99');
  expect(JSON.parse(box.read(`${file}.rejected`))).toEqual(supplied);
  expect(JSON.parse(box.read(file)).map((entry: { item: string }) => entry.item)).toEqual(['note', 'DECIDE-3', 'DECIDE-1']);
  const second = publish(2);
  expect(second).not.toContain('DECIDE-3');
  expect(second).toEqual(expect.arrayContaining(['DECIDE-1', 'DISPUTE-1', 'failure:check-response']));
}, 10_000);
