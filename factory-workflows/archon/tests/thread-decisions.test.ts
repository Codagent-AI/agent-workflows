import { afterEach, beforeEach, expect, test } from 'bun:test';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

import { blank } from '../.archon/workflows/codagent/.shared/lib/ci.ts';
import { REPLY_MARKER } from '../.archon/workflows/codagent/.shared/lib/ci-comments.ts';
import { finalCi, postThreadDecisions } from '../.archon/workflows/codagent/.shared/lib/finalize.ts';
import { createSandbox, emptyCommentReads, failed, ok, prView, recordingSleep, REPO, reply, requestOf, rule, scriptPath, type FakeRule, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

type Action = Parameters<typeof postThreadDecisions>[0]['actions'][number];
const action = (id: string, how: Action['action'], note = ''): Action => ({ id, action: how, note });
const ref = { repo: REPO, number: 7 };
const reportFile = 'artifacts/ci/latest.json';
const viewAt = (head: string) => ok('pr.view', prView({ head_revision: head, is_draft: false }));
const viewRule = (...responses: ReturnType<typeof ok>[]) => rule(['forge', 'pr.view'], ...responses);
const resolveRule = (response = ok('pr.thread.resolve', {})) => rule(['forge', 'pr.thread.resolve'], response);
const replyRule = (response = ok('pr.thread.reply', {})) => rule(['forge', 'pr.thread.reply'], response);

function install(rules: FakeRule[] = []) {
  const tools = box.forgeTools([
    ...rules,
    viewRule(viewAt(box.head())),
    resolveRule(),
    replyRule(),
    ...emptyCommentReads(),
    rule(['forge', 'pr.reviews'], ok('pr.reviews', { items: [] })),
    rule(['forge', 'pr.merge-state'], ok('pr.merge-state', { mergeable: 'clean' })),
    rule(['forge', 'checks.state'], ok('checks.state', { units: [] })),
  ]);
  box.git('push', '-q', '--set-upstream', 'origin', 'feature');
  const thread = (id: string) => ({ id, outdated: false, file: 'a.ts', line: 3, author: 'reviewer', body: id });
  box.write(reportFile, JSON.stringify({
    ...blank(''), status: 'passed', headSha: box.head(), mergeable: 'clean',
    comments: {
      hasComments: true,
      unresolvedThreads: ['fixed', 'declined', 'no-decision'].map(thread),
      deferredThreads: [thread('deferred')],
      issueComments: [{ id: 'conversation', author: 'reviewer', body: 'A conversation comment' }],
      informationalBotComments: [],
    },
  }));
  const { sleep, waits: sleeps } = recordingSleep();
  return { tools, dir: box.path('artifacts'), sleep, sleeps };
}

function finish(op: string, result: string, previous = 0) {
  const ran = spawnSync(process.execPath, [scriptPath('finish')], { cwd: box.dir, encoding: 'utf8', env: {
    ...process.env, INPUTS_OP: op, INPUTS_RESULT: result, INPUTS_PREVIOUS: String(previous),
    ARCHON_CLI_COMMAND: JSON.stringify([join(box.binDir, 'archon')]), ARTIFACTS_DIR: box.path('artifacts'),
  } });
  expect(ran.status).toBe(0);
  return JSON.parse(ran.stdout);
}
const runPost = (actions: Action[], previous = 0) =>
  finish('post-thread-decisions', JSON.stringify({ blocked: false, reason: '', actions }), previous);
const mutations = () => box.calls('archon')
  .filter(call => call.args[1].startsWith('pr.thread.'))
  .map(call => [call.args[1], requestOf(call)]);

test('INTEG-3 finish posts one decision per known thread and refreshes a stale final CI report', () => {
  const input = install();
  const marked = `Already marked\n${REPLY_MARKER}`;
  expect(runPost([
    action('fixed', 'fixed'), action('declined', 'declined', 'Cannot reproduce'),
    action('deferred', 'replied', marked), action('unknown', 'fixed'), action('conversation', 'declined', 'No'),
  ])).toMatchObject({ ok: true, skipped: expect.stringMatching(/unknown[\s\S]*conversation/) });
  expect(mutations()).toEqual([
    ['pr.thread.resolve', { ref, thread: 'fixed' }],
    ['pr.thread.reply', { ref, thread: 'declined', body: `Cannot reproduce\n${REPLY_MARKER}` }],
    ['pr.thread.reply', { ref, thread: 'deferred', body: marked }],
  ]);
  expect(JSON.parse(box.read(reportFile)).stale).toBe(true);
  const refreshed = finalCi({ ...input, report: 'ci/final.md', options: { maxMinutes: 0, intervalSeconds: 30 } });
  expect(refreshed.status).toBe('passed');
  expect(refreshed.stale).toBeUndefined();
  expect(box.calls('archon').some(call => call.args[1] === 'pr.threads')).toBe(true);
  expect(finish('record-finalize', '').ok).toBe(true);
});

test('a supplied inline marker moves to its own line without duplication', () => {
  install();
  const note = 'This is outside the change scope.';
  expect(runPost([action('declined', 'declined', `${note} ${REPLY_MARKER}`)])).toMatchObject({ ok: true });
  expect(mutations()).toEqual([['pr.thread.reply', { ref, thread: 'declined', body: `${note}\n${REPLY_MARKER}` }]]);
});

test.each(['', '   \n  ', REPLY_MARKER, ` \n ${REPLY_MARKER} \n`])('INTEG-3 a blank or marker-only decline makes no mutation and names the skipped thread', note => {
  install();
  expect(runPost([action('declined', 'declined', note)])).toEqual({
    ok: true, problems: '', skipped: 'declined: declined with no reply',
  });
  expect(mutations()).toEqual([]);
  expect(JSON.parse(box.read(reportFile)).stale).toBeUndefined();
});

test.each([true, false])('INTEG-3 waits for the pushed head to land (%p)', lands => {
  const old = viewAt('previous-head');
  const views = lands ? [old, viewAt(box.head())] : [old];
  const input = install([viewRule(...views)]);
  const result = postThreadDecisions({ ...input, actions: [action('fixed', 'fixed')] });
  expect(result.ok).toBe(true);
  expect(input.sleeps).toEqual(Array(lands ? 1 : 10).fill(3000));
  expect(mutations()).toHaveLength(lands ? 1 : 0);
  if (lands) expect(result.skipped).toBe('');
  else expect(result.skipped).toContain('pull request head did not reach local HEAD');
});

test.each([
  [failed('authorization', 'cannot read the PR'), 'cannot read the PR'],
  [ok('pr.view', null), 'no open pull request'],
] as const)('INTEG-3 failed or missing PR view stops before mutating', (response, message) => {
  install([viewRule(response)]);
  expect(runPost([action('fixed', 'fixed')])).toMatchObject({ ok: false, problems: expect.stringContaining(message) });
  expect(mutations()).toEqual([]);
});

test.each([
  ['pr.thread.resolve', 'refused'],
  ['pr.thread.reply', 'verification_failed'],
  ['pr.thread.reply', 'outcome_unknown'],
  ['pr.thread.reply', 'audit could not be persisted'],
  ['pr.thread.reply', 'no JSON envelope'],
] as const)('INTEG-3 %s failure %s is retained across cycles', (op, problem) => {
  const otherFailures: Record<string, ReturnType<typeof reply>> = {
    'audit could not be persisted': { ...ok(op, {}), status: 2 },
    'no JSON envelope': reply('not JSON', 1, 'unexpected response'),
  };
  const response = otherFailures[problem] ?? failed('forge_error', 'write failed', { outcome: problem });
  install([rule(['forge', op], response, ok(op, {}))]);
  const id = op === 'pr.thread.resolve' ? 'fixed' : 'declined';
  const actions = [action(id, id === 'fixed' ? 'fixed' : 'declined', 'No')];
  const first = runPost(actions);
  expect(first.ok).toBe(false);
  expect(first.problems).toContain(`thread ${id}: forge ${op}`);
  expect(first.problems).toContain(problem);
  expect(runPost(actions, 1).ok).toBe(true);
  expect(JSON.parse(box.read('artifacts/finalize-results.json'))['post-thread-decisions-1']).toMatchObject({
    ok: false, problems: first.problems,
  });
  expect(finish('record-finalize', '')).toMatchObject({ ok: false, problems: expect.stringContaining(first.problems) });
});

test('INTEG-3 a success followed by a failed mutation still invalidates CI', () => {
  install([replyRule(failed('forge_error', 'lost connection', { outcome: 'outcome_unknown' }))]);
  expect(runPost([action('fixed', 'fixed'), action('declined', 'declined', 'No')]).ok).toBe(false);
  expect(JSON.parse(box.read(reportFile)).stale).toBe(true);
});

test('finish records thrown posting errors under the cycle key', () => {
  install();
  const result = finish('post-thread-decisions', 'invalid JSON', 3);
  expect(result).toMatchObject({ ok: false, skipped: '', problems: expect.any(String) });
  expect(JSON.parse(box.read('artifacts/finalize-results.json'))['post-thread-decisions-4']).toMatchObject({
    ok: false, problems: result.problems,
  });
  expect(mutations()).toEqual([]);
});
