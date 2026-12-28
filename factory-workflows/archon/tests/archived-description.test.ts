import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { retainedChangeFolder } from '../.shared/lib/archive.ts';
import type { Exec } from '../.shared/lib/exec.ts';
import { preparePageReview } from '../.shared/lib/page-review.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { emptyRanking } from '../.shared/lib/review-inventory.ts';
import { archivedPaths, descriptionLinks } from '../.shared/lib/review-links.ts';
import { readPages } from '../.shared/lib/review-pages.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { createSandbox, reviewPublisher, type Sandbox } from './helpers.ts';

const active = 'openspec/changes/demo';
const archived = 'openspec/changes/archive/2026-12-28-demo';
const proposal = (folder: string) => `${folder}/proposal.md`;
const ipv6Url = `https://[2001:db8::1]/${proposal(active)}`;
const base = 'https://github.com/owner/repo';
const summaryFile = 'artifacts/pr-body.md';
const summary = (folder: string, target = proposal(folder)) => `Folder: \`${folder}/\` [Proposal](${target})`;
const blob = (head: string, path: string) => `${base}/blob/${head}/${path}`;

const tree = (path: string) => `tree ${path}\0`;
const gitResult = (stdout: string, status = 0) => ({ status, stdout, stderr: '' });
const stubGit = (listing = gitResult(tree(archived)), committedPath = proposal(archived)): Exec => (_, args) => {
  if (args[0] === '--literal-pathspecs') return listing;
  return args[1] === '-t' && args[2] === `revision:${committedPath}` ? gitResult('blob') : gitResult('', 128);
};
const context = { base, head: 'revision', dir: '', folder: archived, exec: stubGit() };

test('CHECK-2 replaces plain folder and file paths and preserves sentence punctuation', () => {
  const text = `(${active}) ${active}/, see ${active}/notes/design.md. Folder: ${active}.`;
  const expected = `(${archived}) ${archived}/, see ${archived}/notes/design.md. Folder: ${archived}.`;
  expect(archivedPaths(text, context)).toBe(expected);
});

test.each(['', './', '/'])('CHECK-3 corrects link labels and targets with prefix %j', prefix => {
  const path = prefix + proposal(active);
  expect(archivedPaths(path, context)).toBe(prefix + proposal(archived));
  expect(descriptionLinks(`[${path}](${path})`, context))
    .toBe(`[${prefix}${proposal(archived)}](${blob(context.head, proposal(archived))})`);
});

test('CHECK-4 preserves full URLs and still corrects adjacent paths and link targets', () => {
  const url = `custom+scheme://example.org/(branch)/${active}/`;
  const link = `[See ${url}](${proposal(active)})`;
  const resolved = blob(context.head, proposal(archived));
  expect(descriptionLinks(`(${url})${link} ${active}`, context))
    .toBe(`(${url})[See ${url}](${resolved}) ${archived}`);
  for (const delimiters of ['<>', '[]', '||', '""', "''", '``']) {
    const protectedUrl = delimiters[0] + url + delimiters[1];
    expect(archivedPaths(`${protectedUrl}${active}`, context)).toBe(`${protectedUrl}${archived}`);
  }
});

test('CHECK-4 preserves an IPv6 URL beside a repository path', () => {
  expect(descriptionLinks(`${ipv6Url} ${active}/`, context)).toBe(`${ipv6Url} ${archived}/`);
});

test('CHECK-5 skips similar names, extensions and longer paths', () => {
  const prefixes = ['examples/', '../', 'a', '3', '_', '-', '.', '~', 'é'].map(prefix => prefix + active);
  const suffixes = ['-two/', 'X', '1', '_', '.md', 'é'].map(suffix => active + suffix);
  const text = [...prefixes, ...suffixes].join(' ');
  expect(archivedPaths(text, context)).toBe(text);
});

test('CHECK-6 repeated passes leave archived paths intact', () => {
  const text = `${active}/ and ${proposal(archived)}`;
  const corrected = `${archived}/ and ${proposal(archived)}`;
  expect(archivedPaths(text, context)).toBe(corrected);
  expect(archivedPaths(corrected, context)).toBe(corrected);
});

test.each([
  ['archive missing', gitResult(tree(active))],
  ['both folders present', gitResult(tree(active) + tree(archived))],
  ['git failed', gitResult(tree(archived), 128)],
  ['archive ambiguous', gitResult(tree(archived) + tree('openspec/changes/archive/2026-12-27-demo'))],
])('CHECK-8 keeps the input when %s', (_, listing) => {
  const text = summary(active);
  expect(archivedPaths(text, { ...context, folder: active, exec: stubGit(listing) })).toBe(text);
});

test('CHECK-12 selects the only matching committed archive from the active folder name', () => {
  const listing = gitResult(tree(archived) + tree(`${archived}-two`));
  const links = { ...context, folder: active, exec: stubGit(listing) };
  expect(descriptionLinks(summary(active), links)).toBe(summary(archived, blob(context.head, proposal(archived))));
});

test('CHECK-12 scopes the head lookup to the selected archive when its exact folder is known', () => {
  const exec: Exec = (command, args) => {
    if (args[0] === '--literal-pathspecs') expect(args.slice(-2)).toEqual([active, archived]);
    return stubGit()(command, args);
  };
  expect(descriptionLinks(summary(active), { ...context, exec }))
    .toBe(summary(archived, blob(context.head, proposal(archived))));
});

test.each(['', active])('CHECK-9 draft preserves active paths for folder %j', folder => {
  const exec = stubGit(gitResult(tree(active)), proposal(active));
  expect(descriptionLinks(summary(active), { ...context, folder, exec }))
    .toBe(summary(active, blob(context.head, proposal(active))));
});

test('CHECK-10 links to missing files in the original folder or elsewhere keep their labels', () => {
  const exec = stubGit(gitResult(tree(active) + tree(archived)));
  const text = `[Archive only](${proposal(active)}) [Unrelated](gone.md)`;
  expect(descriptionLinks(text, { ...context, exec })).toBe('Archive only Unrelated');
});

test('CHECK-13 keeps replaced inline code in backticks', () => {
  expect(descriptionLinks(`\`${active}\``, context)).toBe(`\`${archived}\``);
});

describe('published descriptions', () => {
  let box: Sandbox;
  beforeEach(() => {
    box = createSandbox();
    box.git('update-ref', 'refs/remotes/origin/main', box.head());
    box.write(summaryFile, summary(active));
    box.write('artifacts/pull-request.json', JSON.stringify({ base: 'main' }));
    const passed = { ok: true, problems: '', remaining: '' };
    box.write('artifacts/step-results.json', JSON.stringify({ archive: passed, finalize: passed }));
  });
  afterEach(() => box.dispose());

  function commitArchive() {
    box.write(proposal(archived), 'Proposal');
    box.git('add', 'openspec');
    return box.commit('Archive change');
  }

  function publish(forge: ReturnType<typeof reviewPublisher>, reviewPage: boolean) {
    return publishPackage(forge.tools, { dir: box.path('artifacts'), folder: archived, ranking: emptyRanking() },
      { round: 1, run: 'run', archonUrl: '', reviewPage });
  }

  test('INTEG-1 CHECK-1 publishes the archived summary with the page on and off', () => {
    const head = commitArchive();
    const saved = `${summary(active)}\n\n${ipv6Url}`;
    box.write(summaryFile, saved);
    const expected = `${summary(archived, blob(head, proposal(archived)))}\n\n${ipv6Url}`;
    const forge = reviewPublisher(box);
    expect(publish(forge, false)).toMatchObject({ succeeded: true, page: '' });
    expect(forge.body).toContain(expected);
    expect(box.read(summaryFile)).toBe(saved);
    expect(publish(forge, true)).toMatchObject({ succeeded: true, page: 'review-page-round-1.html' });
    expect(forge.body).toContain(expected);
    const html = box.read('artifacts/review-page-round-1.html');
    const data = JSON.parse(/id="page-data">([^<]*)<\/script>/.exec(html)?.[1] ?? 'null');
    expect(data).toMatchObject({ summary: expected });
    expect(box.read(summaryFile)).toBe(saved);
  });

  test('INTEG-2 CHECK-7 follows the committed head across a worktree-only move and its commit', () => {
    box.write(proposal(active), 'Proposal');
    box.git('add', 'openspec');
    const oldHead = box.commit('Add active change');
    mkdirSync(dirname(box.path(archived)), { recursive: true });
    renameSync(box.path(active), box.path(archived));
    const derive = (revision: string) => descriptionLinks(box.read(summaryFile),
      { ...context, head: revision, folder: retainedChangeFolder(active), exec: box.exec });
    expect(retainedChangeFolder(active)).toBe(archived);
    expect(derive(oldHead)).toBe(summary(active, blob(oldHead, proposal(active))));
    box.git('add', 'openspec');
    const head = box.commit('Commit archive move');
    expect(derive(head)).toBe(summary(archived, blob(head, proposal(archived))));
  });

  test('INTEG-3 CHECK-11 gives the page reviewer corrected repository paths', () => {
    reviewPublisher(box);
    commitArchive();
    box.write('artifacts/review-attention.json', JSON.stringify(emptyRanking()));
    const result = preparePageReview({ dir: box.path('artifacts'), exec: box.exec, folder: archived, round: 1 }, box.path('run.jsonl'));
    expect(result).toMatchObject({ ok: true });
    expect(JSON.parse(box.read('artifacts/review-page-data.json'))).toMatchObject({ summary: summary(archived) });
  });

  test.each(['absent', 'present', 'present on a legacy page'])('INTEG-4 CHECK-12 republishes archived paths after merge with untracked active folder %s', untracked => {
    const head = commitArchive();
    const forge = reviewPublisher(box);
    publish(forge, true);
    if (untracked !== 'absent') box.write(proposal(active), 'Untracked copy');
    if (untracked === 'present on a legacy page') {
      const pages = readPages(box.path('artifacts'));
      delete pages[0].changeFolder;
      box.write('artifacts/review/pages.json', JSON.stringify(pages));
    }
    box.write(summaryFile, `Updated: ${summary(active)}`);
    forge.merged();
    expect(startRound(forge.tools, { dir: box.path('artifacts'), folder: active, text: 'Review note' })).toMatchObject({ mode: 'merged' });
    expect(forge.body).toContain(`Updated: ${summary(archived, blob(head, proposal(archived)))}`);
  });

  test('INTEG-4 CHECK-12 keeps the published archive when the reviewed head also has a historical copy', () => {
    const historical = 'openspec/changes/archive/2026-12-27-demo';
    box.write(proposal(historical), 'Historical proposal');
    const head = commitArchive();
    rmSync(box.path(historical), { recursive: true });
    const forge = reviewPublisher(box);
    const expected = summary(archived, blob(head, proposal(archived)));
    expect(publish(forge, true)).toMatchObject({ succeeded: true });
    expect(forge.body).toContain(expected);
    box.write(summaryFile, `Updated: ${summary(active)}`);
    forge.merged();
    expect(startRound(forge.tools, { dir: box.path('artifacts'), folder: active, text: 'Review note' })).toMatchObject({ mode: 'merged' });
    expect(forge.body).toContain(`Updated: ${expected}`);
  });
});
