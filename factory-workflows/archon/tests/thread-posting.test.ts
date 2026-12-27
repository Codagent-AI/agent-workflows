import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { renderReport } from '../.shared/lib/ci-report.ts';
import { readHandledReviews, type ReviewItem } from '../.shared/lib/ci-reviews.ts';
import { blank, type CiResult } from '../.shared/lib/ci.ts';
import { endCiCycle, finalCi, finalizeProblems, postThreadDecisions, postingCheck, recordFinalize, recordFinalizeCheck, waitFinalize } from '../.shared/lib/finalize.ts';
import { interpret, OPS, type Reply } from '../.shared/lib/forge.ts';
import type { Tools } from '../.shared/lib/pull-request.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { readJson, writeJson } from '../.shared/lib/run-files.ts';
import { prView, REPO } from './helpers.ts';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'thread-posting-unit-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

type Decision = Parameters<typeof postThreadDecisions>[0]['actions'][number];
const fixed = (id: string): Decision => ({ id, action: 'fixed', note: '' });
const decline = (id: string, note = ''): Decision => ({ id, action: 'declined', note });
const thread = (id: string) => ({ id, outdated: false, file: 'change.ts', line: 3, author: 'reviewer', body: 'Please check the file' });
const report = (): CiResult => ({
  ...blank(''), status: 'comments', headSha: 'local-head', mergeable: 'clean',
  comments: {
    hasComments: true,
    unresolvedThreads: [thread('one'), thread('two')],
    deferredThreads: [thread('three')],
    issueComments: [],
    informationalBotComments: [],
  },
});

function setup(prHead = 'local-head', write: () => Reply<unknown> = () => ({ ok: true, value: {} })) {
  const file = join(dir, 'ci/latest.json');
  writeJson(file, report());
  const writes: [string, object][] = [];
  const waits: number[] = [];
  const reads: string[] = [];
  const items: ReviewItem[] = [];
  const values: Record<string, unknown> = {
    [OPS.resolve]: { kind: 'resolved', repo: REPO },
    [OPS.view]: prView({ head_revision: prHead, is_draft: false }),
    [OPS.mergeState]: { mergeable: 'clean' },
    [OPS.checks]: { units: [{ unit: { kind: 'check', id: 'build', name: 'build' }, state: 'green', nativeResult: 'success' }] },
    [OPS.reviews]: { items },
    [OPS.threads]: { threads: [] },
    [OPS.comments]: { comments: [] },
  };
  const git: Record<string, string> = {
    'rev-parse HEAD': 'local-head', 'branch --show-current': 'feature',
    'remote get-url origin': 'git@github.com:owner/repo', 'rev-parse --abbrev-ref @{upstream}': 'origin/feature',
    'rev-list --count HEAD..@{upstream}': '0',
  };
  const tools: Tools = {
    exec: (_command, args) => ({ status: Object.hasOwn(git, args.join(' ')) ? 0 : 1, stdout: git[args.join(' ')] ?? '', stderr: '' }),
    forge: {
      call<T>(op: string, request: object): Reply<T> {
        if (op === OPS.reply || op === OPS.resolveThread) {
          writes.push([op, request]);
          return write() as Reply<T>;
        }
        reads.push(op);
        if (!Object.hasOwn(values, op)) throw new Error(`Unexpected forge read: ${op}`);
        return { ok: true, value: values[op] as T };
      },
    },
  };
  const sleep = (ms: number) => { waits.push(ms); };
  const moveHead = (head: string) => {
    git['rev-parse HEAD'] = head;
    values[OPS.view] = prView({ head_revision: head, is_draft: false });
  };
  return { tools, dir, file, sleep, writes, waits, reads, items, moveHead, values };
}

test('CI report keeps multiline comment content under its rendered entry', () => {
  const start = thread('one');
  const message = 'First line\r\nSecond line\rThird line\nFourth line';
  const result = report();
  if (!result.comments) throw new Error('Missing test comments');
  result.comments.unresolvedThreads = [{ ...start, body: message, replies: [{ author: 'reviewer', body: message }] }];
  result.comments.issueComments = [{ author: 'contributor', body: message }];
  const lines = renderReport(result).split('\n');
  const location = lines.findIndex(line => line.includes('(thread `one`)'));
  expect(lines.slice(location, location + 8)).toEqual([
    '- **reviewer** on `change.ts` line 3 (thread `one`): First line',
    '    Second line', '    Third line', '    Fourth line',
    '  - **reviewer**: First line', '    Second line', '    Third line', '    Fourth line',
  ]);
  const conversation = lines.indexOf('- **contributor**: First line');
  expect(lines.slice(conversation, conversation + 4)).toEqual([
    '- **contributor**: First line', '    Second line', '    Third line', '    Fourth line',
  ]);
});

test.each([
  ['outcome_unknown', 1], ['verification_failed', 1], ['audit not persisted', 2],
] as const)('an uncertain first write (%s) invalidates CI before the call and forces a refresh', (outcome, status) => {
  const args = setup('local-head', () => {
    expect(readJson<CiResult>(args.file, blank('')).stale).toBe(true);
    const envelope = JSON.stringify({ ok: false, mutation: { outcome } });
    return interpret(OPS.reply, status, envelope, '');
  });
  const result = postThreadDecisions({ ...args, actions: [decline('one', 'Working as designed')] });
  expect(result.ok).toBe(false);
  expect(args.writes).toHaveLength(1);
  const refreshed = finalCi({ ...args, report: 'ci/final.md', options: { maxMinutes: 0, intervalSeconds: 30 } });
  expect(refreshed).toMatchObject({ status: 'passed', comments: { hasComments: false } });
  expect(refreshed.stale).toBeUndefined();
});

test('a failed write names the failed thread and all decisions left unattempted', () => {
  const args = setup('local-head', () => ({ ok: false, problem: 'refused: thread was deleted' }));
  const result = postThreadDecisions({ ...args, actions: [fixed('one'), fixed('two'), decline('three', 'Working as designed')] });
  expect(args.writes).toEqual([[OPS.resolveThread, { ref: { repo: REPO, number: 7 }, thread: 'one' }]]);
  expect(result).toMatchObject({
    ok: false, problems: 'thread one: refused: thread was deleted\nDecisions not attempted: two, three',
  });
  recordFinalizeCheck(dir, postingCheck(3), result);
  expect(recordFinalize(args.tools, dir)).toMatchObject({ ok: false, problems: expect.stringContaining(result.problems) });
});

test('a head that never lands names every unposted decision in the skip output', () => {
  const args = setup('remote-head');
  writeJson(args.file, { ...report(), commentReviews: [reviewNote] });
  const result = postThreadDecisions({ ...args, actions: [fixed(reviewNote.id), fixed('one'), decline('three', 'Working as designed')] });
  expect(result).toEqual({
    ok: true, problems: '',
    skipped: 'pull request head did not reach local HEAD local-head\nreview-1: not posted\none: not posted\nthree: not posted',
  });
  expect(args.waits).toEqual(Array(10).fill(3000));
  expect(args.writes).toEqual([]);
  expect(readHandledReviews(dir)).toEqual([]);
  expect(readJson<CiResult>(args.file, blank('')).stale).toBeUndefined();
});

test('unknown IDs and blank declines leave CI fresh and name their skips', () => {
  const args = setup();
  const result = postThreadDecisions({ ...args, actions: [fixed('absent'), decline('two')] });
  expect(result).toEqual({
    ok: true, problems: '', skipped: 'absent: not a review thread in the cycle report\ntwo: declined with no reply',
  });
  expect(args.writes).toEqual([]);
  expect(readJson<CiResult>(args.file, blank('')).stale).toBeUndefined();
});

const reviewNote = { id: 'review-1', login: 'reviewer', body: 'Check the return value\n    example' };
const submittedReview = (note = reviewNote): ReviewItem => ({
  id: note.id, kind: 'review', author: { login: note.login }, state: 'COMMENTED', body: note.body, createdAt: null,
});

function reviewCycle(write?: () => Reply<unknown>) {
  const args = setup('local-head', write);
  args.items.push(submittedReview());
  return { ...args, report: 'ci/finalize-3.md', options: { maxMinutes: 0, intervalSeconds: 30 } };
}

const runningBuild = { unit: { kind: 'check', id: 'build', name: 'build' }, state: 'pending', nativeState: 'in_progress', nativeResult: null };

test('final CI refreshes a saved comments report with an unknown merge state', () => {
  const cycle = reviewCycle();
  writeJson(cycle.file, { ...report(), mergeable: 'unknown', commentReviews: [reviewNote] });
  expect(finalCi(cycle)).toMatchObject({ mergeable: 'clean', status: 'comments' });
  expect(cycle.reads).toContain(OPS.checks);
});

test('final CI rereads a running build masked by an undecided comment review', () => {
  const cycle = reviewCycle();
  const completed = cycle.values[OPS.checks];
  cycle.values[OPS.checks] = { units: [runningBuild] };
  const first = waitFinalize(cycle);
  expect(first.status).toBe('comments');
  expect(first.pendingChecks.map(check => check.name)).toEqual(['build']);
  expect(first.commentReviews).toEqual([reviewNote]);

  cycle.values[OPS.checks] = completed;
  const final = finalCi(cycle);
  expect(cycle.reads.filter(op => op === OPS.reviews)).toHaveLength(2);
  expect(final.status).toBe('comments');
  expect(final.passedChecks.map(check => check.name)).toEqual(['build']);
  expect(final.pendingChecks).toEqual([]);
  expect(finalizeProblems(final, 'local-head')).toEqual([
    'comment review not handled: reviewer', 'final CI status: comments',
  ]);
});

test('INTEG-1 a comment body triggers a fix, then a review decision refreshes the final report with no commit', () => {
  const cycle = reviewCycle();
  const first = waitFinalize(cycle);
  expect(first.status).toBe('comments');
  expect(endCiCycle(dir, first.status, 3)).toEqual({ done: true, fix: true, cycle: 3 });
  expect(renderReport(first)).toContain('(review `review-1`): Check the return value');

  const posted = postThreadDecisions({ ...cycle, actions: [decline(reviewNote.id, 'Checked the return value')] });
  expect(posted).toMatchObject({ ok: true, skipped: '' });
  expect(cycle.writes).toEqual([]);
  expect(readJson<CiResult>(cycle.file, blank('')).stale).toBe(true);
  expect(finalCi(cycle).status).toBe('passed');
  expect(cycle.reads.filter(op => op === OPS.reviews)).toHaveLength(2);
  expect(recordFinalize(cycle.tools, dir)).toEqual({ ok: true, problems: '' });
});

test('INTEG-1 a review without a decision remains actionable and fails finalize with the author', () => {
  const cycle = reviewCycle();
  expect(waitFinalize(cycle).status).toBe('comments');
  expect(postThreadDecisions({ ...cycle, actions: [] }).ok).toBe(true);
  expect(readHandledReviews(dir)).toEqual([]);
  expect(waitFinalize(cycle).commentReviews).toEqual([reviewNote]);
  expect(finalCi(cycle).status).toBe('comments');
  expect(recordFinalize(cycle.tools, dir)).toMatchObject({
    ok: false, problems: expect.stringContaining('comment review not handled: reviewer'),
  });
});

test('INTEG-1 a review edited only in indentation counts again', () => {
  const cycle = reviewCycle();
  waitFinalize(cycle);
  const edited = { ...reviewNote, body: 'Check the return value\n  example' };
  cycle.items[0] = submittedReview(edited);
  expect(postThreadDecisions({ ...cycle, actions: [fixed(reviewNote.id)] }).ok).toBe(true);
  const final = finalCi(cycle);
  expect(final.status).toBe('comments');
  expect(final.commentReviews).toEqual([edited]);
});

test('INTEG-1 beginning the next review round keeps the handled record', () => {
  const cycle = reviewCycle();
  waitFinalize(cycle);
  expect(postThreadDecisions({ ...cycle, actions: [fixed(reviewNote.id)] }).ok).toBe(true);
  expect(finalCi(cycle).status).toBe('passed');
  writeJson(join(dir, 'review/pages.json'), [{
    round: 1, head: 'local-head', file: 'review-page-round-1.html', status: 'feedback sent',
    ref: { repo: REPO, number: 7 },
  }]);
  writeJson(join(dir, 'review-answers-round-1.json'), { action: 'feedback', note: 'Recheck', time: '2026-01-01' });
  expect(startRound(cycle.tools, { dir, folder: 'openspec/changes/fixture', text: '' }))
    .toMatchObject({ mode: 'feedback', round: 2 });
  expect(readJson(cycle.file, null)).toBeNull();
  expect(waitFinalize({ ...cycle, report: 'ci/finalize-1.md' })).toMatchObject({ status: 'passed', commentReviews: [] });
});

test('INTEG-1 a refused thread resolve fails posting after the review is saved', () => {
  const cycle = reviewCycle(() => {
    expect(readHandledReviews(dir).map(entry => entry.id)).toEqual([reviewNote.id]);
    return { ok: false, problem: 'refused: missing permission' };
  });
  cycle.values[OPS.threads] = { threads: [{ id: 'thread', resolved: false, comments: [] }] };
  waitFinalize(cycle);
  expect(postThreadDecisions({ ...cycle, actions: [fixed('thread'), fixed(reviewNote.id)] })).toMatchObject({
    ok: false, problems: 'thread thread: refused: missing permission', skipped: '',
  });
  expect(cycle.writes.map(([op]) => op)).toEqual([OPS.resolveThread]);
  expect(readHandledReviews(dir).map(entry => entry.id)).toEqual([reviewNote.id]);
});

test('a landed fix saves only decisions for listed reviews, regardless of action value', () => {
  const cycle = reviewCycle();
  cycle.items.push(submittedReview({ ...reviewNote, id: 'review-2' }));
  waitFinalize(cycle);
  cycle.moveHead('landed-fix');
  const result = postThreadDecisions({ ...cycle, actions: [
    { id: reviewNote.id, action: 'replied', note: 'Investigated' }, fixed('unknown'),
  ] });
  expect(result).toMatchObject({ ok: true, skipped: 'unknown: not a review thread in the cycle report' });
  expect(cycle.writes).toEqual([]);
  expect(readHandledReviews(dir).map(entry => entry.id)).toEqual([reviewNote.id]);
  expect(waitFinalize(cycle).commentReviews?.map(entry => entry.id)).toEqual(['review-2']);
});

test('a new review at the final check adds its author to the final problems', () => {
  const cycle = reviewCycle();
  waitFinalize(cycle);
  postThreadDecisions({ ...cycle, actions: [fixed(reviewNote.id)] });
  cycle.items.push(submittedReview({ ...reviewNote, id: 'late-review', login: 'late-reviewer' }));
  const final = finalCi(cycle);
  expect(final.commentReviews?.map(review => review.id)).toEqual(['late-review']);
  expect(finalizeProblems(final, 'local-head')).toEqual([
    'comment review not handled: late-reviewer', 'final CI status: comments',
  ]);
});

test('unanswered threads still count in the next wait after an empty decline or no decision', () => {
  const cycle = reviewCycle();
  cycle.values[OPS.threads] = { threads: ['one', 'two'].map(id => ({ id, resolved: false, comments: [] })) };
  waitFinalize(cycle);
  expect(postThreadDecisions({ ...cycle, actions: [decline('one'), fixed(reviewNote.id)] })).toMatchObject({
    ok: true, skipped: 'one: declined with no reply',
  });
  expect(cycle.writes).toEqual([]);
  expect(waitFinalize(cycle).comments?.unresolvedThreads.map(item => item.id)).toEqual(['one', 'two']);
});
