import { expect, test } from 'bun:test';
import { createSandbox, reviewPublisher } from './helpers.ts';
import { factoryIssue, factoryItem, factoryShown, mediaProblemDetails, visibleFactory } from '../.shared/lib/review-factory.ts';
import { emptyRanking, type Item, type RequiredItem } from '../.shared/lib/review-inventory.ts';
import { checkRanking, placeRanking, type RankingContext } from '../.shared/lib/review-package.ts';
import { embeddedJson, type PageEntry, sentBlock } from '../.shared/lib/review-pages.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { disputeQuestion, standardQuestion } from '../.shared/lib/review-questions.ts';
import { settleRanking } from '../.shared/lib/settle-ranking.ts';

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

const rankingContext: RankingContext = { media: [], commands: [], journeys: [], commits: [], dismissed: [] };

test('fallback keeps the remaining dispute’s own positional spec edit', () => {
  const disputes: Item[] = ['Allow A', 'Allow B'].map((edit, index) => ({ type: 'Dispute', specChange: true,
    title: edit, summary: 'A spec edit is open.', links: [{ label: 'Dispute', target: `log:DISPUTE-${index + 1}` }],
    source: [`DISPUTE-${index + 1}`], questions: [{ ...disputeQuestion(edit), prompt: `Should we ${edit}?` }] }));
  const needed: RequiredItem[] = disputes.map(item => ({ item, tier: 'orange' }));
  const grouped = { ...disputes[1], source: disputes.flatMap(item => item.source), questions: disputes.flatMap(item => item.questions ?? []) };
  const placed = placeRanking({ ...emptyRanking(), red: [disputes[0]], orange: [grouped] }, needed);
  const settled = settleRanking(placed, needed, rankingContext);
  expect(settled.orange[0].source).toEqual(['DISPUTE-2']);
  expect(settled.orange[0].questions).toEqual([{ ...disputeQuestion('Allow B'), prompt: 'Should we Allow B?', source: 'DISPUTE-2' }]);
});

test.each([false, true])('fallback removes detached commit facts and choices (authored question: %s)', authored => {
  const sha = 'a'.repeat(40);
  const commit: Item = { type: 'Late commit', title: 'Commit', summary: 'The commit needs review.', source: [sha],
    links: [{ label: 'Commit', target: `commit:${sha}` }], commits: [{ sha, size: '1 file changed' }] };
  const needed: RequiredItem[] = [...required, { item: commit, tier: 'orange' }];
  const mixed = { ...decision, source: [sha, ...decision.source], links: commit.links,
    questions: authored ? [standardQuestion('Late commit')] : [] };
  const placed = placeRanking({ ...emptyRanking(), red: [commit], orange: [mixed] }, needed);
  const settled = settleRanking(placed, needed, rankingContext);
  expect(settled.orange[0]).toMatchObject({ source: decision.source, type: decision.type, links: decision.links,
    questions: [standardQuestion(decision.type)] });
  expect(settled.orange[0].commits).toBeUndefined();
  expect(settled.red[0].commits).toEqual(commit.commits);
});

test('fallback drops types that belong only to removed checklist and dispute sources', () => {
  const risk = { ...decision, type: 'Risk', source: ['CHECK-1'] };
  const dispute = { ...decision, type: 'Dispute', source: ['DISPUTE-1'] };
  const needed: RequiredItem[] = [...required, ...[risk, dispute].map(item => ({ item, tier: 'red' as const }))];
  const orange = [{ ...decision, type: 'Agent decision, Risk, Dispute', source: ['CHECK-1', 'DISPUTE-1', 'D-1'] }];
  const placed = placeRanking({ ...emptyRanking(), red: [risk, dispute], orange }, needed);
  expect(placed.orange[0]).toMatchObject({ source: decision.source, type: decision.type });
});

test('fallback keeps a new concern when its only type belonged to a removed source', () => {
  const source = ['REVIEW-2'];
  const link = { label: 'Unlogged finding', target: 'file.ts#L4' };
  const mixed = { ...decision, title: 'An unlogged concern', source: [...decision.source, ...source], links: [...decision.links, link] };
  const placed = placeRanking({ ...emptyRanking(), red: [decision], orange: [mixed] }, required);
  expect(placed.orange[0]).toMatchObject({ title: mixed.title, source, type: 'New finding', links: [link] });
});

test('fallback keeps a factory observation and only its eligible stand-in sources', () => {
  const dispute: Item = { ...decision, type: 'Dispute', source: ['DISPUTE-1'], links: [{ label: 'Dispute', target: 'log:DISPUTE-1' }] };
  const finding: Item = { ...decision, type: 'New finding, Agent decision', source: ['finding:promoted', ...decision.source] };
  const needed: RequiredItem[] = [...required, { item: finding, tier: 'red' }, { item: dispute, tier: 'yellow' }];
  const observation = { ...misplaced('factory:repeat', ['D-1']), details: 'The run repeated a round with no new work.' };
  const second = { ...misplaced('factory:mixed', ['D-1', 'DISPUTE-1']), type: 'Factory, Agent decision, Dispute' };
  const placed = placeRanking({ ...emptyRanking(), factory: [observation, second] }, needed);
  expect(placed.red[0].source).toEqual(finding.source);
  expect(placed.factory.slice(0, 2)).toEqual([
    { ...observation, type: 'Factory', source: ['factory:repeat'] },
    { ...second, type: 'Factory, Dispute', source: ['factory:mixed', 'DISPUTE-1'], links: dispute.links },
  ]);
  expect(placed.factory).toHaveLength(2);
});

test('fallback keeps git size separate from a trimmed late-commit summary', () => {
  const sha = 'a'.repeat(40);
  const item: Item = { type: 'Late commit', title: 'Late change', summary: 'Review the change.', commits: [{ sha, size: '3 files changed' }],
    links: [{ label: 'Commit', target: `commit:${sha}` }], source: [sha], questions: [standardQuestion('Late commit')] };
  const needed: RequiredItem[] = [{ item, tier: 'orange' }];
  const summary = `${'a'.repeat(383)} 3 files changed. Tests: x`;
  const ranking = { ...emptyRanking(), orange: [{ ...item, summary, details: '' }] };
  expect(checkRanking(ranking, needed).ok).toBe(true);
  const placed = placeRanking(ranking, needed);
  expect(placed.orange[0].summary.length).toBeLessThanOrEqual(400);
  expect(placed.orange[0].commits).toEqual(item.commits);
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

test.each([
  ['github.com', 'Codagent-AI/agent-workflows', true],
  ['github.com', 'Codagent-AI/other', false],
  ['git.example.test', 'Codagent-AI/agent-workflows', false],
])('a factory issue links the pull request only from its own repository (%s/%s)', (host, path, linked) => {
  const from = { ...page, ref: { repo: { host, path }, number: 7 } };
  const { body } = factoryIssue(from, choice, factoryItem(choice.item, 'Missing output', 'A file was not found.', ''), '/artifacts');
  expect(body.includes(`https://${host}/${path}/pull/7`)).toBe(linked);
  expect(body.includes(path)).toBe(linked);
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

test('placement describes dropped factory observations and quietly drops settled items and invalid omissions', () => {
  const question = { ...factoryItem('factory:question', 'Question card', 'Factory issue.', ''),
    questions: [standardQuestion('Risk')] };
  const ineligible = { ...factoryItem('factory:source', 'Source card', 'Factory issue.', ''),
    source: ['factory:source', 'CHECK-9'] };
  const dismissed = { ...decision, title: 'Settled concern', source: ['D-7'], links: [] };
  const ranking = { ...emptyRanking(), red: [dismissed], factory: [question, ineligible],
    leftOff: [{ source: 'D-1', reason: '' }, { source: 'CHECK-9', reason: 'Skip' }] };
  const placed = placeRanking(ranking, required, { ...rankingContext, dismissed: ['D-7'] });
  const notes = placed.factory.at(-1)?.details;
  expect(notes?.split('\n')).toEqual([
    expect.stringContaining('Dropped Question card because Invalid factory item'),
    expect.stringContaining('Dropped Source card because Invalid factory source CHECK-9'),
  ]);
  expect(placed.leftOff).toEqual([]);
  expect(placed.red).toEqual([]);
});

test('placement reports drops only when a source or a factory problem is absent', () => {
  const covered = { ...decision, title: 'Duplicate' };
  const restored = { ...decision, title: '', source: ['D-2'] };
  const needed: RequiredItem[] = [...required, { tier: 'yellow', item: { ...restored, title: 'Restored decision' } }];
  const settled = { ...decision, title: 'Settled only', source: ['D-7'] };
  const partiallySettled = { ...settled, title: 'Missing finding', source: ['D-7', 'finding:missing'] };
  const noSource = { ...decision, title: 'No source', source: [] };
  const noCode = { ...misplaced('factory:discarded', []), title: 'No factory code', source: ['D-1'] };
  const duplicateStandIn = { ...misplaced('factory:repeat', ['D-1']), title: 'Duplicated stand-in source' };
  const live = { ...covered, title: '', source: ['CHECK-1'] };
  const ranking = { ...emptyRanking(), yellow: [decision, covered, restored, settled, partiallySettled, noSource, live],
    factory: [noCode, duplicateStandIn], notTriedLive: [{ feature: 'Live feature', tests: 'CI test', source: ['CHECK-1'] }] };
  const placed = placeRanking(ranking, needed, { ...rankingContext, dismissed: ['D-7'], checklist: ['CHECK-1'] });
  expect(placed.yellow.map(item => item.title)).toEqual(['A decision', 'Restored decision']);
  expect(placed.notTriedLive).toEqual(ranking.notTriedLive);
  expect(placed.factory.map(item => item.source)).toEqual([['factory:placed']]);
  expect(placed.factory[0].details?.split('\n')).toEqual([
    expect.stringContaining('Dropped Missing finding because source D-7 was already settled'),
    expect.stringContaining('Dropped No source because'),
    expect.stringContaining('Dropped No factory code because'),
    expect.stringContaining('Dropped Duplicated stand-in source because source D-1 is already covered'),
  ]);
});
