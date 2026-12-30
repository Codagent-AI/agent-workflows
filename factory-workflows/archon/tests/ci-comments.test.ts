import { blank, waitForCi } from '../.shared/lib/ci.ts';
import { renderReport } from '../.shared/lib/ci-report.ts';
import { ciGate, finalizeProblems } from '../.shared/lib/finalize.ts';
import { expect, test } from 'bun:test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { classifyComments, fetchComments, REPLY_MARKER } from '../.shared/lib/ci-comments.ts';
import { type ReviewItem, saveHandledReviews } from '../.shared/lib/ci-reviews.ts';
import { commentsCommand } from '../.shared/scripts/wait-ci.ts';
import { bot, comment, createSandbox, failed, ok, prView, REPO, requestOf, rule, scriptPath, thread, user } from './helpers.ts';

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
  } finally {
    box.dispose();
  }
});

const submitted = (id: string, body: string, state = 'COMMENTED', reviewer: ReviewItem['author'] = author) => ({
  kind: 'review', id, author: reviewer, state, createdAt: null, body,
});

function installReviewForge(box: ReturnType<typeof createSandbox>, items: ReturnType<typeof submitted>[], overrides: Parameters<typeof box.forgeTools>[0] = []) {
  return box.forgeTools([
    ...overrides,
    rule(['forge', 'pr.view'], ok('pr.view', prView({ head_revision: box.head() }))),
    rule(['forge', 'pr.merge-state'], ok('pr.merge-state', { mergeable: 'clean' })),
    rule(['forge', 'checks.state'], ok('checks.state', { units: [checkUnit('build', 'green')] })),
    rule(['forge', 'pr.reviews'], ok('pr.reviews', { items })),
    rule(['forge', 'pr.threads'], ok('pr.threads', { threads: [] })),
    rule(['forge', 'workitem.comments'], ok('workitem.comments', { comments: [] })),
  ]);
}

function checkUnit(name: string, state: string) {
  return { unit: { kind: 'check', id: name, name }, state, nativeState: 'completed', nativeResult: state };
}

function runRoundCi(box: ReturnType<typeof createSandbox>) {
  return Bun.spawnSync([process.execPath, scriptPath('wait-ci')], {
    cwd: box.dir,
    env: { ...process.env, ARTIFACTS_DIR: box.path('artifacts'), ARCHON_CLI_COMMAND: JSON.stringify([join(box.binDir, 'archon')]),
      INPUTS_ROUND: '2', INPUTS_MAX_MINUTES: '1', INPUTS_INTERVAL_SECONDS: '30' },
  });
}

test('wait-ci returns the round effect, prepends it to the report, and keeps unhandled review details', () => {
  const box = createSandbox();
  try {
    const handled = { id: 'review-handled', login: 'pr-author', body: 'Previously handled finding' };
    const body = 'One new finding\n  More context';
    const dir = box.path('artifacts');
    saveHandledReviews(dir, [handled]);
    installReviewForge(box, [submitted(handled.id, handled.body), submitted('review-new', body)]);
    const result = runRoundCi(box);
    expect(result.stderr.toString()).toBe('');
    expect(result.exitCode).toBe(0);
    const output = JSON.parse(result.stdout.toString());
    expect(output).toMatchObject({ status: 'passed', had_checks: true, head_moved: false,
      report: join(dir, 'ci/round-2.md') });
    expect(output.effect).toContain('does not hold the round back');
    const report = box.read('artifacts/ci/round-2.md');
    expect(report).toStartWith(`${output.effect}\n\n## CI Status: passed\n`);
    const expected = { ...blank(''), status: 'passed' as const, headSha: box.head(), hadChecks: true,
      prUrl: prView({ head_revision: box.head() }).pr.url,
      passedChecks: [{ name: 'build', detail: 'green', state: 'green' as const, unit: checkUnit('build', 'green').unit }],
      commentReviews: [{ id: 'review-new', login: author.login, body }] };
    expect(report.slice(output.effect.length + 2)).toBe(renderReport(expected));
    expect(report).toContain('(review `review-new`): One new finding\n      More context');
    expect(report).not.toContain(handled.id);
    expect(report).not.toContain(handled.body);
  } finally {
    box.dispose();
  }
});

test.each([
  ['with no checks', [], ''],
  ['with a failed build', [{ ...checkUnit('fixture-build', 'red'), nativeResult: 'failure' }], ' and a check failed'],
] as const)('wait-ci confirms a conflict %s when conflicting files cannot be listed', (_scenario, units, otherCause) => {
  const box = createSandbox();
  try {
    const buildLog = 'fixture build exited with an error';
    installReviewForge(box, [], [
      rule(['forge', 'pr.view'], ok('pr.view', prView({ head_revision: box.head(), base_revision: 'a'.repeat(40) }))),
      rule(['forge', 'pr.merge-state'], ok('pr.merge-state', { mergeable: 'conflict' })),
      rule(['forge', 'checks.state'], ok('checks.state', { units })),
      rule(['forge', 'checks.logs'], ok('checks.logs', { log: { kind: 'text', text: buildLog } })),
    ]);
    const result = runRoundCi(box);
    expect(result.exitCode).toBe(0);
    const output = JSON.parse(result.stdout.toString());
    expect(output.status).toBe('failed');
    expect(output.had_checks).toBe(units.length > 0);
    expect(output.effect).toStartWith(`CI holds the round back because the pull request conflicts with its base${otherCause}.`);
    const report = box.read('artifacts/ci/round-2.md');
    expect(report).toStartWith(`${output.effect}\n\n## CI Status: failed\n`);
    expect(report).not.toContain('### Merge Conflicts');
    if (units.length > 0) {
      expect(report).toContain('**fixture-build** (failure)');
      expect(report).toContain(buildLog);
    }
  } finally {
    box.dispose();
  }
});

test('the report orders review bodies after threads and handles older reports with missing lists', () => {
  const older = blank('');
  delete older.commentReviews;
  delete older.approvalNotes;
  const result = { ...older, status: 'passed' as const, comments: classifyComments([thread('open', [finding])], []) };
  expect(renderReport(result)).toContain('### PR Comments');
  expect(renderReport(result)).not.toContain('### Review Bodies');
  const report = renderReport({ ...result, commentReviews: [{ id: 'review', login: 'alice', body: 'One\r\n  two\rthree' }] });
  expect(report.indexOf('### Review Bodies')).toBeGreaterThan(report.indexOf('### PR Comments'));
  expect(report).toContain('**alice** (review `review`): One\n      two\n    three');
});

test.each(['pr.threads', 'workitem.comments'])('a %s read error preserves both review lists in the report', op => {
  const box = createSandbox();
  try {
    const items = [submitted('review', 'An actionable finding'), submitted('approval', 'An idea', 'APPROVED')];
    const api = installReviewForge(box, items, [rule(['forge', op], failed('forge_error', 'rate limited'))]);
    const result = waitForCi(api, () => {}, { maxMinutes: 0, intervalSeconds: 30 });
    expect(result.status).toBe('error');
    const report = renderReport(result);
    expect(report).toContain('### Review Bodies\n- **pr-author** (review `review`): An actionable finding');
    expect(report).toContain('### Informational Conversation Comments\n- **pr-author** (approval): An idea');
  } finally {
    box.dispose();
  }
});

test('approval notes are informational even for the finalize wait', () => {
  const box = createSandbox();
  try {
    const api = installReviewForge(box, [submitted('approval', 'An idea for later', 'APPROVED')]);
    const result = waitForCi(api, () => {}, { maxMinutes: 0, intervalSeconds: 30, commentReviewsAreFeedback: true });
    expect(result.status).toBe('passed');
    expect(renderReport(result)).toContain('### Informational Conversation Comments\n- **pr-author** (approval): An idea for later');
  } finally {
    box.dispose();
  }
});

test('a failed check takes precedence while its report still includes the comment review', () => {
  const box = createSandbox();
  try {
    const api = installReviewForge(box, [submitted('review', 'Fix the behavior')], [
      rule(['forge', 'checks.state'], ok('checks.state', { units: [checkUnit('build', 'red')] })),
      rule(['forge', 'checks.logs'], ok('checks.logs', { log: { kind: 'text', text: 'Build failed' } })),
    ]);
    const result = waitForCi(api, () => {}, { maxMinutes: 0, intervalSeconds: 30, commentReviewsAreFeedback: true });
    expect(result.status).toBe('failed');
    const report = renderReport(result);
    expect(report).toContain('Build failed');
    expect(report).toContain('(review `review`): Fix the behavior');
  } finally {
    box.dispose();
  }
});

test('a comment review waits through the minimum window and a late check can settle', () => {
  const box = createSandbox();
  try {
    const early = submitted('early', 'A human finding');
    const late = submitted('late', 'A late app finding', 'COMMENTED', bot('review-app'));
    let clock = 0;
    const install = () => {
      const units = [checkUnit('build', 'green')];
      if (clock >= 120_000) units.push(checkUnit('review app', clock >= 240_000 ? 'green' : 'pending'));
      return installReviewForge(box, clock >= 240_000 ? [early, late] : [early], [
        rule(['forge', 'checks.state'], ok('checks.state', { units })),
      ]);
    };
    const api = install();
    const result = waitForCi(api, ms => { clock += ms; install(); }, {
      now: () => clock, maxMinutes: 5, intervalSeconds: 60, settleSeconds: 180, commentReviewsAreFeedback: true,
    });
    expect(clock).toBe(240_000);
    expect(result.status).toBe('comments');
    expect(result.passedChecks.map(item => item.name)).toEqual(['build', 'review app']);
    expect(result.commentReviews?.map(item => item.id)).toEqual(['early', 'late']);
  } finally {
    box.dispose();
  }
});

test('a failed reviews read returns a CI error even with passing checks', () => {
  const box = createSandbox();
  try {
    const api = installReviewForge(box, [], [
      rule(['forge', 'pr.reviews'], failed('forge_error', 'reviews unavailable')),
    ]);
    const result = waitForCi(api, () => {}, { maxMinutes: 0, intervalSeconds: 30, commentReviewsAreFeedback: true });
    expect(result.status).toBe('error');
    expect(result.error).toContain('failed to fetch PR reviews');
    expect(result.error).toContain('reviews unavailable');
  } finally {
    box.dispose();
  }
});
