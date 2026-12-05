import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createSandbox, reviewPublisher, type Sandbox } from './helpers.ts';
import { emptyRanking, inventory, type Item } from '../.archon/workflows/codagent/.shared/lib/review-inventory.ts';
import { itemPrints, printsPath } from '../.archon/workflows/codagent/.shared/lib/review-prints.ts';
import { publishPackage } from '../.archon/workflows/codagent/.shared/lib/publish-review.ts';
import { factoryItem, factoryShown } from '../.archon/workflows/codagent/.shared/lib/review-factory.ts';
import { publishedItems, readPages } from '../.archon/workflows/codagent/.shared/lib/review-pages.ts';
import { startRound } from '../.archon/workflows/codagent/.shared/lib/review-round.ts';
import { writeJson } from '../.archon/workflows/codagent/.shared/lib/run-files.ts';

let box: Sandbox;
let forge: ReturnType<typeof reviewPublisher>;
const folder = 'openspec/changes/demo';
const dir = () => box.path('artifacts');
const input = () => ({ exec: box.exec, dir: dir(), changeFolder: folder });
const failed = { ok: false, problems: 'problem', remaining: 'repair' };
const one: Item = { type: 'Factory, Agent decision', source: ['factory:wasted-round', 'DECIDE-1'], title: 'A wasted round', summary: 'The run repeated a round.', links: [] };
const two: Item = { ...one, type: 'Factory, Failure', source: ['factory:external', 'failure:acceptance'], title: 'An external cause' };
const note: Item = { ...one, type: 'Agent decision', source: ['DECIDE-2', 'DECIDE-3'], title: 'An open decision' };
const records = [
  { title: 'First', shows: 'A command ran', revision: 'abc', command: 'first', excerpt: 'output', output: 'first.txt' },
  { title: 'Duplicate', shows: 'A command ran', revision: 'abc', command: 'second', excerpt: 'output', output: 'first.txt' },
  { title: 'Bad excerpt', shows: 'A command ran', revision: 'abc', command: 'third', excerpt: 'missing', output: 'third.txt' },
];
const commandDir = 'artifacts/acceptance-commands/round-0';
const entry = (title: string) => `## DECIDE-1: ${title}\n\n## DECIDE-2: Second\n\n## DECIDE-3: Third\n`;

beforeEach(() => {
  box = createSandbox();
  forge = reviewPublisher(box);
  box.write(`${folder}/checklist.md`, '| ID | Behavior | Status |\n|---|---|---|\n| CHECK-1 | feature | verified |\n');
  box.write(`${folder}/decision-log.md`, entry('First'));
  box.write('artifacts/pull-request.json', JSON.stringify({ head_revision: box.head() }));
  box.write('artifacts/step-results.json', JSON.stringify({ acceptance: { ...failed, round: 3 }, description: failed }));
  box.write(`${commandDir}/manifest.json`, JSON.stringify(records));
  for (const name of ['first', 'third']) box.write(`${commandDir}/${name}.txt`, 'output\n');
});
afterEach(() => box.dispose());

function publish(round: number, factory: Item[], yellow = [note]) {
  const inv = inventory(input());
  writeJson(printsPath(dir(), round), itemPrints(dir(), inv.required.map(row => row.item)));
  writeJson(box.path('artifacts/review/required.json'), inv.required);
  const ranking = { ...emptyRanking(), factory, yellow };
  publishPackage(forge.tools, { dir: dir(), folder, ranking }, { round, wait: true, run: 'test', archonUrl: '' });
  const page = readPages(dir()).at(-1);
  if (!page) throw new Error('Missing page');
  return { page, items: publishedItems(dir(), page), data: JSON.parse(/id="page-data">([^<]+)/.exec(box.read(`artifacts/${page.file}`))?.[1] ?? '{}') };
}

function feedback(round: number, answers: object[]) {
  startRound(forge.tools, { dir: dir(), folder, text: JSON.stringify({ action: 'feedback', round, head: box.head(), screenshotComments: [], answers }) });
}
const answer = (text: string) => feedback(1, [{ item: 'DECIDE-2', option: 'note', question: 0, note: text }]);
const leave = (item: string) => ({ item, option: 'leave', question: 0, note: '' });
const checklist = (evidence: string) => `| ID | Behavior | Evidence | Status |\n|---|---|---|---|\n| CHECK-1 | Export | ${evidence} | failed |\n`;

test('INTEG-2 publishes bad evidence as factory items and places uncovered failures by tier', () => {
  const { data } = publish(1, [one, two]);
  expect(data.red).toEqual([]);
  expect(data.orange[0].source).toEqual(['failure:description']);
  expect(data.factory[1]).not.toHaveProperty('failLine');
  expect(data.factory[2].source).toEqual(['factory:review-media']);
  expect(data.factory[2].details).toContain('first.txt');
  expect(data.factory[2].details).toContain('third.txt');
  expect(data.commands.map((command: { title: string }) => command.title)).toEqual(['First']);
  expect(factoryShown(dir()).map(item => [item.round, item.code, item.sources])).toEqual([
    [1, 'factory:wasted-round', ['DECIDE-1']], [1, 'factory:external', ['failure:acceptance']],
    [1, 'factory:review-media', []],
  ]);
  expect(inventory(input()).required.some(row => row.item.source.includes('failure:review-media'))).toBe(false);
  expect(publish(1, []).data.red[0].failLine).toContain('3 rounds');
});

test.each([false, true])('INTEG-2 factory items and questionless notes rest by source until changed (%s)', changed => {
  publish(1, [one, two]);
  answer(changed ? 'Please revisit the decision' : '');
  if (changed) {
    box.write(`${folder}/decision-log.md`, entry('Changed decision'));
    box.write(`${commandDir}/manifest.json`, JSON.stringify([...records, { ...records[0], output: 'missing.txt' }]));
  }
  const inv = inventory(input());
  const required = inv.required.flatMap(row => row.item.source);
  expect(required.includes('DECIDE-1')).toBe(changed);
  expect(required.includes('DECIDE-2')).toBe(changed);
  expect(required.includes('DECIDE-3')).toBe(changed);
  expect(required).not.toContain('failure:acceptance');
  if (!changed) expect(inv.context.answered.find(item => item.source === 'DECIDE-2')?.answer).toBe('Accepted');
  const repeated = { ...one, summary: 'New wording about the same problem.' };
  const outcome = publish(2, [repeated, two], changed ? [note] : []);
  expect(outcome.data.factory.flatMap((item: Item) => item.source.filter(code => code.startsWith('factory:'))))
    .toEqual(changed ? ['factory:wasted-round', 'factory:review-media'] : []);
  expect(outcome.data.yellow.length).toBe(Number(changed));
  expect(publish(2, [repeated, two]).data.factory).toEqual(outcome.data.factory);
});

test.each([false, true])('an item answered with no work shows again once its checklist row or log entry changes, not its spacing (%s)', changed => {
  box.write('artifacts/step-results.json', '{}');
  box.write(`${folder}/checklist.md`, checklist('export.txt shows an error'));
  box.write(`${folder}/decision-log.md`, '## DECIDE-1: Timeout\nChose a short timeout.\n');
  const sources = () => inventory(input()).required.flatMap(row => row.item.source);
  publish(1, [], inventory(input()).required.map(row => row.item));
  feedback(1, [leave('CHECK-1'), leave('DECIDE-1')]);
  expect(sources()).toEqual([]);
  const decision = changed ? 'Chose a short timeout, and the same for retries.' : 'Chose a short timeout.';
  box.write(`${folder}/checklist.md`, checklist(changed ? 'export-2.txt shows a new error' : '  export.txt  shows an error  '));
  box.write(`${folder}/decision-log.md`, `## DECIDE-1: Timeout\n${decision}\n\n## DECIDE-2: Retries\nChose three retries.\n`);
  expect(sources()).toEqual(changed ? ['CHECK-1', 'DECIDE-1', 'DECIDE-2'] : ['DECIDE-2']);
});

test.each([false, true])('a description failure answered with no work stays off the next page when it fails the same way again (%s)', earlier => {
  box.write('artifacts/step-results.json', '{}');
  const failures = (round: number) => publish(round, [], []).data.orange.map((item: Item) => item.source[0]);
  publish(1, [], []);
  feedback(1, []);
  if (earlier) box.write('artifacts/step-results.json', JSON.stringify({ description: { ...failed, problems: 'an earlier refusal' } }));
  forge.denyDescription();
  expect(failures(2)).toEqual(['failure:description']);
  feedback(2, [leave('failure:description')]);
  expect(failures(3)).toEqual([]);
});

test('INTEG-2 excludes missing, overlong and duplicate acceptance evidence', () => {
  const lines = Array.from({ length: 25 }, (_, index) => `line ${index + 1}`).join('\n');
  const path = 'artifacts/acceptance-screenshots/round-0';
  const shot = { file: 'shot.png', title: 'Visible', shows: 'The form', alt: 'Form', revision: 'abc' };
  const journey = { code: 'JOURNEY-1', title: 'Save', scenario: 'Save the document', repeat: 'Press Save' };
  box.write(`${commandDir}/long.txt`, lines);
  box.write(`${commandDir}/manifest.json`, JSON.stringify([
    { ...records[0], excerpt: lines, output: 'long.txt' }, { ...records[0], output: 'missing.txt' },
  ]));
  box.write(`${path}/shot.png`, 'image');
  box.write(`${path}/manifest.json`, JSON.stringify([shot, { ...shot, title: 'Duplicate' }, { ...shot, file: 'missing.png' }]));
  box.write('artifacts/acceptance-journeys/round-0.json', JSON.stringify([journey, { ...journey, title: 'Duplicate' }]));
  const { data } = publish(1, []);
  expect(data.commands).toEqual([]);
  expect(data.screenshots.map((screenshot: { title: string }) => screenshot.title)).toEqual(['Visible']);
  expect(data.acceptanceRecaps[0]).toBe('Exercised Save.');
  for (const bad of ['long.txt', 'missing.txt', 'missing.png', 'shot.png', journey.code]) {
    expect(data.factory[0].details).toContain(bad);
  }
});

test('INTEG-2 repeated ranker and placement items rest until a new source or diagnostic appears', () => {
  const standalone = factoryItem('factory:loop', 'Repeated check', 'The run checked twice.', '');
  const placed = factoryItem('factory:placed', 'Ranking repaired', 'The script placed items.', 'Source missing');
  const codes = (round: number, items: Item[]) => publish(round, items, []).items
    .flatMap(item => item.source.filter(source => source.startsWith('factory:')));
  expect(codes(1, [standalone, placed])).toContain(standalone.source[0]);
  answer('');
  expect(codes(2, [standalone, placed])).toEqual([]);
  const newSource = { ...standalone, type: 'Factory, Agent decision', source: [...standalone.source, 'DECIDE-1'] };
  expect(codes(3, [newSource, { ...placed, details: 'Tier too low' }])).toEqual(['factory:loop', 'factory:placed']);
});

test('INTEG-4 shows a page review problem again only when its details change', () => {
  const file = 'artifacts/review/page-review-problems.json';
  const record = (problem: string) => box.write(file, JSON.stringify({ step: 'prepare', problem }));
  const card = (round: number) => publish(round, [], []).items.find(item => item.source.includes('factory:page-review'));
  record('Base diff could not be read');
  expect(card(1)?.details).toBe('Base diff could not be read');
  expect(card(2)).toBeUndefined();
  record('Run records could not be read');
  expect(card(2)?.details).toBe('Run records could not be read');
});
