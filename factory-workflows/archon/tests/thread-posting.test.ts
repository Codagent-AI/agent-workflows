import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { renderReport } from '../.archon/workflows/codagent/.shared/lib/ci-report.ts';
import { blank, type CiResult } from '../.archon/workflows/codagent/.shared/lib/ci.ts';
import { finalCi, postThreadDecisions, postingCheck, recordFinalize, recordFinalizeCheck } from '../.archon/workflows/codagent/.shared/lib/finalize.ts';
import { interpret, OPS, type Reply } from '../.archon/workflows/codagent/.shared/lib/forge.ts';
import type { Tools } from '../.archon/workflows/codagent/.shared/lib/pull-request.ts';
import { readJson, writeJson } from '../.archon/workflows/codagent/.shared/lib/run-files.ts';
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
  const values: Record<string, unknown> = {
    [OPS.resolve]: { kind: 'resolved', repo: REPO },
    [OPS.view]: prView({ head_revision: prHead, is_draft: false }),
    [OPS.mergeState]: { mergeable: 'clean' },
    [OPS.checks]: { units: [] },
    [OPS.reviews]: { items: [] },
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
        if (!Object.hasOwn(values, op)) throw new Error(`Unexpected forge read: ${op}`);
        return { ok: true, value: values[op] as T };
      },
    },
  };
  const sleep = (ms: number) => { waits.push(ms); };
  return { tools, dir, file, sleep, writes, waits };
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
  const conversation = lines.indexOf('- **contributor** (issue comment): First line');
  expect(lines.slice(conversation, conversation + 4)).toEqual([
    '- **contributor** (issue comment): First line', '    Second line', '    Third line', '    Fourth line',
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
  const result = postThreadDecisions({ ...args, actions: [fixed('one'), decline('three', 'Working as designed')] });
  expect(result).toEqual({
    ok: true, problems: '',
    skipped: 'pull request head did not reach local HEAD local-head\none: not posted\nthree: not posted',
  });
  expect(args.waits).toEqual(Array(10).fill(3000));
  expect(args.writes).toEqual([]);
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
