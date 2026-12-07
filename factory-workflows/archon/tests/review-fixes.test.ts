import { expect, test } from 'bun:test';
import { createSandbox, reviewPublisher } from './helpers.ts';
import { factoryIssue, factoryItem, factoryShown, mediaProblemDetails, visibleFactory } from '../.archon/workflows/codagent/.shared/lib/review-factory.ts';
import { emptyRanking, type Item, type RequiredItem } from '../.archon/workflows/codagent/.shared/lib/review-inventory.ts';
import { checkRanking, placeRanking } from '../.archon/workflows/codagent/.shared/lib/review-package.ts';
import { embeddedJson, type PageEntry, sentBlock } from '../.archon/workflows/codagent/.shared/lib/review-pages.ts';
import { startRound } from '../.archon/workflows/codagent/.shared/lib/review-round.ts';
import { standardQuestion } from '../.archon/workflows/codagent/.shared/lib/review-questions.ts';

const decision: Item = { type: 'Agent decision', title: 'A decision', summary: 'Review the decision.',
  links: [{ label: 'Decision', target: 'log:D-1' }], source: ['D-1'] };
const required: RequiredItem[] = [{ item: decision, tier: 'yellow' }];
const misplaced = (code: string, sources: string[]) => ({
  ...factoryItem(code, 'Factory observation', 'A repeated review.', ''),
  type: 'Factory, Agent decision', source: [code, ...sources],
});

test.each(['factory:review-media', 'factory:placed'])('ranker cannot reserve required sources with script-owned code %s', code => {
  const ranking = { ...emptyRanking(), factory: [misplaced(code, ['D-1'])] };
  expect(checkRanking(ranking, required).problems).toContain(`Script-owned factory code for Factory observation: ${code}`);
  const placed = placeRanking(ranking, required);
  expect(placed.yellow.map(item => item.source)).toEqual([['D-1']]);
  expect(placed.factory.map(item => item.source)).toEqual([['factory:placed']]);
});

test('fallback deduplicates repeated stand-in sources and keeps the observation', () => {
  const ranking = { ...emptyRanking(), factory: [misplaced('factory:repeat', ['D-1', 'D-1'])] };
  expect(checkRanking(ranking, required).problems).toContain('duplicate factory source D-1');
  const placed = placeRanking(ranking, required);
  expect(placed.factory[0].source).toEqual(['factory:repeat', 'D-1']);
  expect(placed.yellow).toEqual([]);
});

test('fallback restores late-commit facts when summary trimming splits the shortstat', () => {
  const sha = 'a'.repeat(40);
  const item: Item = { type: 'Late commit', title: 'Late change', summary: 'Review the change.', details: '3 files changed.\nTests: bun test',
    links: [{ label: 'Commit', target: `commit:${sha}` }], source: [sha], questions: [standardQuestion('Late commit')] };
  const needed: RequiredItem[] = [{ item, tier: 'orange' }];
  const summary = `${'a'.repeat(383)} 3 files changed. Tests: x`;
  const ranking = { ...emptyRanking(), orange: [{ ...item, summary, details: '' }] };
  expect(checkRanking(ranking, needed).ok).toBe(true);
  const placed = placeRanking(ranking, needed);
  expect(placed.orange[0].summary.length).toBeLessThanOrEqual(400);
  expect(placed.orange[0].details).toContain('3 files changed.\nTests: bun test');
});

const page: PageEntry = { round: 1, file: 'review-page-round-1.html', head: 'head', message: '', state: '', time: '',
  status: 'current', ref: { repo: { host: 'github.com', path: 'owner/repo' }, number: 7 }, run: 'run', archonUrl: '' };
const choice = { item: 'factory:review-media', option: 'file-issue', question: 0, note: 'Please investigate' };

test('media diagnostics and factory issues hide absolute artifact paths, including from saved pages', () => {
  const dir = '/Users/runner/workspace/artifacts';
  const artifact = 'acceptance-commands/round-0/output.txt';
  const problem = { path: `${dir}/${artifact}`, detail: `ENOENT: lstat '${dir}/${artifact}'` };
  expect(mediaProblemDetails(dir, [problem])).toBe(`${artifact}: ENOENT: lstat '${artifact}'`);
  const legacy = factoryItem(choice.item, 'Missing output', 'A file was not found.', `${problem.path}: ${problem.detail}`);
  const issue = factoryIssue(page, choice, legacy, dir);
  expect(issue.body).not.toContain(dir);
  expect(issue.body).toContain(artifact);
  expect(issue.body).toContain(choice.note);
});

test('an unchanged legacy media diagnostic stays off later pages after path redaction', () => {
  const box = createSandbox();
  try {
    const dir = box.path('artifacts');
    const relative = 'acceptance-commands/round-0/output.txt';
    const absolute = `${dir}/${relative}`;
    const problem = { path: absolute, detail: `ENOENT: lstat '${absolute}'` };
    const item = factoryItem(choice.item, 'Missing output', 'A file was not found.', mediaProblemDetails(dir, [problem]));
    box.write('artifacts/review/factory-shown.json', JSON.stringify([
      { round: 1, code: choice.item, print: `${problem.path}: ${problem.detail}`, sources: [] },
    ]));
    expect(visibleFactory([item], factoryShown(dir), { round: 2, resting: new Set() })).toEqual([]);
  } finally {
    box.dispose();
  }
});

test.each(['', 'permission denied'])('externally merged PR handles late feedback factory filing (%s)', refusal => {
  const box = createSandbox();
  try {
    const forge = reviewPublisher(box);
    const dir = box.path('artifacts');
    const item = factoryItem(choice.item, 'Missing output', 'A file was not found.', 'output.txt');
    box.write('artifacts/review/pages.json', JSON.stringify([page]));
    box.write(`artifacts/${page.file}`, `<script type="application/json" id="page-data">${embeddedJson({ factory: [item] })}</script>${sentBlock(null)}`);
    forge.merged();
    forge.refuseIssues(refusal);
    const answers = [choice, { item: 'D-1', question: 0, option: 'follow-up' }];
    const text = JSON.stringify({ action: 'feedback', round: page.round, head: page.head, answers, screenshotComments: [] });
    const input = { dir, folder: 'openspec/changes/demo', text };
    const result = startRound(forge.tools, input);
    expect(result.mode).toBe('merged');
    expect(JSON.parse(box.read('artifacts/review-answers-round-1.json'))).toMatchObject({ action: 'feedback', answers });
    if (refusal) {
      expect(result.reason).toContain(item.title);
      expect(box.read('artifacts/review/unfiled-issues.md')).toContain(item.title);
    } else expect(result.reason).toBe('');
    startRound(forge.tools, input);
    const mutations = forge.seen.filter(call => ['workitem.create', 'pr.merge'].includes(call.op));
    expect(mutations.map(call => call.op)).toEqual(['workitem.create']);
    expect(mutations[0].request).toMatchObject({ title: item.title, repo: { path: 'Codagent-AI/agent-workflows' } });
  } finally {
    box.dispose();
  }
});

test.each(['plain', 'structured'])('external merge completes the saved Merge after an unrelated %s reply', reply => {
  const box = createSandbox();
  try {
    const forge = reviewPublisher(box);
    forge.heads(page.head);
    forge.refused('refused: approval required');
    const item = factoryItem(choice.item, 'Missing output', 'A file was not found.', 'output.txt');
    box.write('artifacts/review/pages.json', JSON.stringify([page]));
    box.write(`artifacts/${page.file}`, `<script type="application/json" id="page-data">${embeddedJson({ factory: [item] })}</script>${sentBlock(null)}`);
    box.write('artifacts/step-results.json', JSON.stringify({ archive: { ok: true }, finalize: { ok: true } }));
    const answers = reply === 'structured' ? [choice] : [];
    const envelope = { round: page.round, head: page.head };
    const input = { dir: box.path('artifacts'), folder: 'openspec/changes/demo' };
    const start = (answerText: string) => startRound(forge.tools, { ...input, text: answerText });
    const savedAnswer = () => JSON.parse(box.read('artifacts/review-answers-round-1.json'));
    const savedPage = () => JSON.parse(box.read('artifacts/review/pages.json'))[0];
    expect(start(JSON.stringify({ ...envelope, action: 'merge', answers })).mode).toBe('stale');
    expect(savedPage().status).toBe('Merge refused');
    forge.merged();
    const text = reply === 'plain' ? 'Merged it by hand' : JSON.stringify({
      ...envelope, action: 'feedback', answers: [], screenshotComments: [],
    });
    expect(start(text)).toMatchObject({ mode: 'merged', reason: '' });
    expect(savedPage().status).toBe('merged');
    expect(savedAnswer().action).toBe('merge');
    expect(forge.body).toContain(' · merged');
    const issueCalls = () => forge.seen.filter(call => call.op === 'workitem.create');
    expect(issueCalls()).toHaveLength(answers.length);
    if (answers.length > 0) expect(savedAnswer().answers[0]).toMatchObject({ ...choice, issue: expect.stringContaining('/issues/') });
    start(text);
    expect(issueCalls()).toHaveLength(answers.length);
    expect(forge.seen.filter(call => call.op === 'pr.merge')).toHaveLength(1);
  } finally {
    box.dispose();
  }
});

test('a merge outside the page marks the page merged after a plain reply', () => {
  const box = createSandbox();
  try {
    const forge = reviewPublisher(box);
    box.write('artifacts/review/pages.json', JSON.stringify([page]));
    box.write(`artifacts/${page.file}`, `<script type="application/json" id="page-data">${embeddedJson({})}</script>${sentBlock(null)}`);
    forge.merged();
    const result = startRound(forge.tools, { dir: box.path('artifacts'), folder: 'openspec/changes/demo', text: 'Merged it on GitHub' });
    expect(result).toMatchObject({ mode: 'merged', reason: '' });
    expect(JSON.parse(box.read('artifacts/review/pages.json'))[0].status).toBe('merged');
    expect(forge.body).toContain('round 1 (run run) — merged');
    expect(forge.seen.filter(call => ['workitem.create', 'pr.merge'].includes(call.op))).toEqual([]);
  } finally {
    box.dispose();
  }
});
