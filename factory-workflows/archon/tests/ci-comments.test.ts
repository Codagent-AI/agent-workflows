import { blank } from '../.shared/lib/ci.ts';
import { renderReport } from '../.shared/lib/ci-report.ts';
import { ciGate, finalizeProblems } from '../.shared/lib/finalize.ts';
import { expect, test } from 'bun:test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { classifyComments, fetchComments, REPLY_MARKER } from '../.shared/lib/ci-comments.ts';
import { commentsCommand } from '../.shared/scripts/wait-ci.ts';
import { bot, comment, createSandbox, ok, REPO, requestOf, rule, thread, user } from './helpers.ts';

const author = user('pr-author');
const finding = comment(bot('review-bot', '42'), 'Unused export');
const ack = comment(bot('review-bot[bot]', '42'), 'Acknowledged.');

test.each([undefined, null])('conversation comments with type %p are informational', type => {
  const result = classifyComments([], [comment({ ...author, type }, 'Context')]);
  expect(result.issueComments).toEqual([{ author: 'pr-author', body: 'Context' }]);
  expect(result.hasComments).toBe(false);
});

test('a deleted account is treated as a human with unknown login', () => {
  const result = classifyComments([], [comment(null, 'Please fix')]);
  expect(result.issueComments).toEqual([{ author: 'unknown', body: 'Please fix' }]);
  expect(result.hasComments).toBe(false);
});

test('the finding bot acknowledgment leaves a human objection actionable', () => {
  const result = classifyComments([thread('thread', [finding, comment(author, 'Still a problem'), ack])], []);
  expect(result.unresolvedThreads.map(item => item.id)).toEqual(['thread']);
  expect(result.deferredThreads).toEqual([]);
});

test('the finding bot acknowledgment alone leaves its finding actionable', () => {
  const result = classifyComments([thread('thread', [finding, ack])], []);
  expect(result.unresolvedThreads).toHaveLength(1);
  expect(result.deferredThreads).toEqual([]);
});

test('a different bot can defer a thread until a human answers', () => {
  const replies = [finding, comment(bot('other-bot'), 'Out of scope'), ack];
  const deferred = classifyComments([thread('thread', replies)], []);
  expect(deferred.deferredThreads).toHaveLength(1);
  expect(deferred.hasComments).toBe(false);

  const reopened = classifyComments([thread('thread', [...replies, comment(author, 'Please still fix this')])], []);
  expect(reopened.unresolvedThreads).toHaveLength(1);
  expect(reopened.hasComments).toBe(true);
});

test('no actionable feedback remains when the only comments are informational or marked', () => {
  const marked = comment(bot('review-bot[bot]', '42'), `Declined\n${REPLY_MARKER}\n`);
  const result = classifyComments([thread('thread', [finding, marked, ack])], [finding, marked]);
  expect(result.hasComments).toBe(false);
  expect(result.deferredThreads).toHaveLength(1);
  expect(result.issueComments).toEqual([]);
  expect(result.informationalBotComments.map(entry => entry.body)).toEqual(['Unused export', marked.body]);
});

test('a reply with an inline marker is deferred and excluded from conversation feedback', () => {
  const reply = comment(author, `Earlier reply ${REPLY_MARKER}  \n`);
  const result = classifyComments([thread('inline', [finding, reply, ack])], [reply]);

  expect(result.hasComments).toBe(false);
  expect(result.deferredThreads.map(item => item.id)).toEqual(['inline']);
  expect(result.issueComments.map(entry => entry.body)).toEqual([reply.body]);
});

test('a thread without a file preserves its ID and missing location', () => {
  const result = classifyComments([thread('thread', [finding], { path: null, line: null })], []);
  expect(result.unresolvedThreads[0]).toMatchObject({ id: 'thread', file: '', line: null });
});

test('INTEG-1 handoff command uses only the configured CLI argv and the PR request file', () => {
  const box = createSandbox(false);
  try {
    const prefix = "a spaced 'argument'";
    box.fake('archon', [rule([prefix, 'forge', 'workitem.comments'], ok('workitem.comments', { comments: ['fresh'] }))]);
    const dir = box.path("run's artifact folder/ci");
    mkdirSync(dir, { recursive: true });
    const cli = [join(box.binDir, 'archon'), prefix];
    expect(commentsCommand(dir, cli)).toBe('');
    const ref = { repo: REPO, number: 7 };
    const command = commentsCommand(dir, cli, ref);
    const result = box.exec('/bin/sh', ['-c', command]);
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).result.value.comments).toEqual(['fresh']);
    const [call] = box.calls('archon');
    expect(call.args).toEqual([prefix, 'forge', 'workitem.comments', '--data-file', `${dir}/comments-request.json`]);
    expect(requestOf(call)).toEqual({ subject: { kind: 'pr', ref } });
    expect(box.calls('gh')).toEqual([]);
  } finally {
    box.dispose();
  }
});

test.each([false, true])('INTEG-7 only an unresolved thread triggers a fix among the forge comments (%s)', threaded => {
  const box = createSandbox();
  try {
    const comments = [comment(author, 'Please rename the field'), comment(user('reviewer'), '@greptileai'),
      comment({ ...user('unknown-kind'), type: undefined }, 'An unknown-kind comment')];
    const threads = threaded ? [thread('open', [finding, comment(author, 'I have replied')])] : [];
    const api = box.forgeTools([
      rule(['forge', 'pr.threads'], ok('pr.threads', { threads })),
      rule(['forge', 'workitem.comments'], ok('workitem.comments', { comments })),
    ]);
    const fetched = fetchComments(api.forge, { repo: REPO, number: 7 });
    if (typeof fetched === 'string') throw new Error(fetched);
    const report = { ...blank(''), status: 'passed' as const, headSha: box.head(), mergeable: 'clean' as const, comments: fetched };
    expect(ciGate(fetched.hasComments ? 'comments' : 'passed', false, 1).fix).toBe(threaded);
    expect(finalizeProblems(report, box.head())).toEqual(threaded ? ['review comments remain actionable'] : []);
    const info = renderReport(report).split('### Informational Conversation Comments')[1];
    for (const entry of comments) expect(info).toContain(entry.body);
    expect(info).toContain('use a review thread or submit a requested-changes review');
  } finally {
    box.dispose();
  }
});
