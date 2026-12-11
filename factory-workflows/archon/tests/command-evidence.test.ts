import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { emptyRanking } from '../.shared/lib/review-inventory.ts';
import { reviewMedia } from '../.shared/lib/review-media.ts';
import { buildPageData } from '../.shared/lib/review-page-data.ts';
import { createSandbox, type Sandbox, scriptPath, writeRecordedOutput } from './helpers.ts';

let box: Sandbox;
const dir = () => box.path('artifacts');
const folder = (round = 1) => `artifacts/acceptance-commands/round-${round}`;
const artifact = (name: string) => `${folder()}/${name}`;
const entry = (name: string, excerpt = 'observed') => ({ title: name, shows: 'Checked behavior', excerpt, output: `${name}.txt` });

beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

function manifest(entries: object[], round = 1) {
  box.write(`${folder(round)}/manifest.json`, JSON.stringify(entries));
}

function checkRound(round: number): string {
  const run = Bun.spawnSync([process.execPath, scriptPath('check-round-evidence')], { cwd: box.dir,
    env: { ...process.env, ARTIFACTS_DIR: dir(), INPUTS_ROUND: String(round) },
  });
  expect(run.exitCode).toBe(0);
  return JSON.parse(run.stdout.toString()).problems;
}

function recordOutput(name: string) {
  const recorder = join(import.meta.dir, '../.shared/scripts/record-command.sh');
  const run = Bun.spawnSync(['sh', recorder, box.dir, box.path(folder()), name], { stdin: Buffer.from("printf 'observed\\n'\n") });
  expect(run.exitCode).toBe(0);
}

test('INTEG-2 shares recorded metadata and rejects unrecorded and changed output through handoff and page data', () => {
  for (const name of ['good', 'changed', 'legacy']) recordOutput(name);
  for (const name of ['typed', 'truncated', 'bad-excerpt']) box.write(artifact(`${name}.txt`), 'observed\n');
  box.write(artifact('changed.txt'), 'observed\nedited\n');
  box.write(artifact('truncated.record'), box.read(artifact('good.record')).slice(0, -2));
  manifest([entry('good'), entry('typed'), entry('changed'), entry('truncated'), entry('bad-excerpt', 'missing'),
    { ...entry('legacy'), command: 'manifest command', revision: 'incorrect' }]);
  const media = reviewMedia(dir());
  const head = box.head();
  const metadata = ['good', 'legacy'].map(title => ({ title, shows: 'Checked behavior', excerpt: 'observed',
    file: `acceptance-commands/round-1/${title}.txt`, command: "printf 'observed\\n'\n", revision: head, round: 1,
  }));
  expect(media.commands).toEqual(metadata);
  const details = ['typed', 'changed', 'truncated', 'bad-excerpt'].map(name => ({ path: box.path(artifact(`${name}.txt`)),
    detail: name === 'changed' ? 'Error: output changed after it was recorded' : 'Error: output was not recorded',
  }));
  expect(media.problems).toEqual(details);
  expect(checkRound(1)).toBe(details.map(({ path, detail }) => `- ${path}: ${detail}`).join('\n'));
  const page = buildPageData({ dir: dir(), folder: '.', ranking: emptyRanking() },
    { dir: dir(), folder: '.', base: head, head, exec: box.exec }, { round: 1, summary: '' });
  expect(page.commands).toEqual(metadata.map(data => ({ ...data, output: data.file, kind: 'command' })));
  expect(page.factory).toHaveLength(1);
  expect(page.factory[0]?.source).toEqual(['factory:review-media']);
  expect(page.factory[0]).not.toHaveProperty('failLine');
  for (const { path, detail } of details) expect(page.factory[0]?.details).toContain(`${path.slice(dir().length + 1)}: ${detail}`);
});

test('validates the output then record then checksum before checking the excerpt', () => {
  for (const name of ['wrong-type', 'invalid-status', 'invalid-checksum', 'empty-command', 'edited']) {
    writeRecordedOutput(box, artifact(`${name}.txt`), 'observed\n');
  }
  box.write(artifact('edited.txt'), 'changed\n');
  box.write(artifact('not-txt.log'), 'observed\n');
  mkdirSync(box.path(artifact('directory.txt')));
  const record = (name: string) => artifact(`${name}.record`);
  const fields = box.read(record('wrong-type')).split('\n');
  box.write(record('invalid-status'), ['256', ...fields.slice(1)].join('\n'));
  box.write(record('invalid-checksum'), [...fields.slice(0, 2), 'x'.repeat(40), ...fields.slice(3)].join('\n'));
  box.write(record('empty-command'), [...fields.slice(0, 3), '0', ''].join('\n'));
  box.write(artifact('record-directory.txt'), 'observed\n');
  mkdirSync(box.path(record('record-directory')));
  const names = ['missing', 'directory', 'not-txt', 'record-directory', 'invalid-status', 'invalid-checksum', 'empty-command', 'edited'];
  manifest(names.map(name => ({ ...entry(name, 'invalid excerpt'), ...(name === 'not-txt' && { output: 'not-txt.log' }) })));
  const media = reviewMedia(dir());
  expect(media.commands).toEqual([]);
  expect(media.problems).toEqual(names.map((name, index) => ({
    path: box.path(artifact(name === 'not-txt' ? 'not-txt.log' : `${name}.txt`)),
    detail: expect.stringContaining(['ENOENT', 'regular .txt file', 'regular .txt file', ...Array(4).fill('not recorded'), 'changed after it was recorded'][index]),
  })));
});

test('excerpts require exact contiguous whole lines and enforce the 20-line boundary', () => {
  const lines = Array.from({ length: 25 }, (_, index) => `proof ${index + 1}`);
  const excerpts = ['reworded', 'proof', `${lines[0]}\n${lines[2]}`, lines.join('\n'), lines.slice(2, 22).join('\n')];
  const entries = excerpts.map((excerpt, index) => entry(`case-${index}`, excerpt));
  for (const { output } of entries) writeRecordedOutput(box, artifact(output), lines.join('\n'));
  manifest(entries);
  const media = reviewMedia(dir());
  expect(media.commands.map(({ excerpt }) => excerpt)).toEqual(excerpts.slice(-1));
  expect(media.problems.map(({ path }) => path)).toEqual(entries.slice(0, -1).map(({ output }) => box.path(artifact(output))));
  expect(media.problems.every(({ detail }) => detail.includes('excerpt'))).toBe(true);
});

test('the round check reports only the selected round, including a retest with a bad excerpt', () => {
  manifest([entry('missing')]);
  expect(checkRound(2)).toBe('none');
  const retest = 'artifacts/acceptance-commands/round-3/sample.txt';
  writeRecordedOutput(box, retest, 'observed\n');
  manifest([entry('sample', 'reworded')], 3);
  box.write('artifacts/acceptance-screenshots/round-3/manifest.json', '{}');
  box.write('artifacts/acceptance-journeys/round-3.json', '{}');
  const reports = reviewMedia(dir()).problems.filter(({ path }) => !path.includes('/round-1/'));
  expect(reports.map(({ path }) => path)).toContain(box.path(retest));
  expect(reports).toHaveLength(3);
  expect(checkRound(3)).toBe(reports.map(({ path, detail }) => `- ${path}: ${detail}`).join('\n'));
});

test('command evidence is optional for empty and screenshot-only rounds', () => {
  expect(checkRound(1)).toBe('none');
  const shots = 'artifacts/acceptance-screenshots/round-2';
  box.write(`${shots}/view.png`, 'image bytes');
  box.write(`${shots}/manifest.json`, JSON.stringify([{ file: 'view.png', title: 'View', shows: 'Result', revision: box.head(), alt: 'View' }]));
  expect(checkRound(2)).toBe('none');
  expect(reviewMedia(dir())).toMatchObject({ shots: [expect.objectContaining({ title: 'View' })], commands: [], problems: [] });
});

test('drops malformed outcomes and local links individually while preserving evidence', () => {
  const names = ['new', 'bad-outcome', 'missing-description'];
  for (const name of names) writeRecordedOutput(box, artifact(`${name}.txt`), 'observed\n');
  const hrefs = ['https://example.org/ticket', 'http://example.org/result', 'javascript:alert(1)', 'file:///tmp/a',
    'http://localhost', 'http://test.localhost', 'http://0.0.0.0', 'http://127.0.0.2', 'http://[::1]', 'http://[::ffff:127.0.0.1]'];
  const links = [...hrefs.map((href, index) => ({ label: String(index), href })), { href: hrefs[0], label: '' }];
  manifest([
    { ...entry('new'), shows: undefined, outcome: 'I filed a ticket and it appeared.',
      links: [{ ...links[0], href: ` ${hrefs[0]} ` }, ...links.slice(1)] },
    { ...entry('bad-outcome'), shows: undefined, outcome: 'x'.repeat(401) },
    { ...entry('missing-description'), shows: undefined },
  ]);
  const media = reviewMedia(dir());
  expect(media.commands.map(({ title }) => title)).toEqual(names.slice(0, 2));
  expect(media.commands[0]).toMatchObject({ outcome: 'I filed a ticket and it appeared.', links: links.slice(0, 2) });
  expect(media.commands[1]).not.toHaveProperty('outcome');
  expect(media.problems).toHaveLength(11);
  expect(checkRound(1)).toBe(media.problems.map(({ path, detail }) => `- ${path}: ${detail}`).join('\n'));
  const head = box.head();
  const page = buildPageData({ dir: dir(), folder: '.', ranking: emptyRanking() },
    { dir: dir(), folder: '.', base: head, head, exec: box.exec }, { round: 1, summary: '' });
  expect(page.factory[0]?.source).toContain('factory:review-media');
  expect(page.commands[0]?.links).toEqual(links.slice(0, 2));
});
