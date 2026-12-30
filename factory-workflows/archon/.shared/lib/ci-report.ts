// The CI report the wait-ci node writes for the tester's handoff.
import type { Comment, Thread } from './ci-comments.ts';
import type { Check, CiResult } from './ci.ts';

function conflictEffect(failedChecks: Check[], blockingReviews: CiResult['blockingReviews']): string {
  const causes = ['the pull request conflicts with its base'];
  if (failedChecks.length > 0) causes.push('a check failed');
  if (blockingReviews.length > 0) causes.push('a review blocks the pull request');
  const effect = `CI holds the round back because ${causes.join(' and ')}.`;
  return causes.length > 1 ? `${effect} See the report for details.` : effect;
}

export function roundCiEffect({ status, headMoved, hadChecks, mergeable, failedChecks, blockingReviews }: CiResult): string {
  switch (status) {
    case 'failed':
      if (mergeable === 'conflict') return conflictEffect(failedChecks, blockingReviews);
      return 'CI holds the round back because a check failed, a review blocks the pull request, or the pull request conflicts with its base. See the report for details.';
    case 'error':
      return 'CI holds the round back because its result could not be read.';
    case 'comments':
      return 'CI holds the round back because the pull request has comments to address.';
    case 'pending':
      return 'CI holds the round back because it had not finished when the wait ended.';
    case 'passed':
      if (headMoved) return 'CI holds the round back because its result does not cover the current head.';
      if (!hadChecks) return 'The pull request has no CI checks, so CI does not hold the round back. Record the absence of CI coverage in the handoff.';
      return 'CI passed and does not hold the round back.';
  }
}

const checkLine = (check: Check): string => `- **${check.name}** (${check.detail})`;
const plainCheckLine = (check: Check): string => `- ${check.name} (${check.detail})`;
const nest = (text: string): string => text.replace(/\r\n?|\n/g, '\n    ');
const commentLine = (comment: Comment, kind = ''): string => nest(`- **${comment.author}**${kind}: ${comment.body}`);

function threadLines(thread: Thread): string[] {
  const location = thread.outdated ? '(outdated)' : `line ${String(thread.line ?? '?')}`;
  const opening = nest(`- **${thread.author}** on \`${thread.file}\` ${location} (thread \`${thread.id}\`): ${thread.body}`);
  const replies = (thread.replies ?? []).map(reply => `  ${commentLine(reply)}`);
  return [opening, ...replies];
}

function sectionLines(title: string, items: string[]): string[] {
  return items.length > 0 ? ['', `### ${title}`, ...items] : [];
}

function feedbackLines(result: CiResult): string[] {
  const comments = result.comments;
  const reviews = (result.commentReviews ?? []).map(review => nest(
    `- **${review.login}** (review \`${review.id}\`): ${review.body}`
  ));
  const conversation = [
    ...(comments?.issueComments ?? []).map(comment => commentLine(comment)),
    ...(comments?.informationalBotComments ?? []).map(comment => commentLine(comment, ' (bot)')),
    ...(result.approvalNotes ?? []).map(({ login, body }) => commentLine({ author: login, body }, ' (approval)')),
  ];
  return [
    ...sectionLines('PR Comments', (comments?.unresolvedThreads ?? []).flatMap(threadLines)),
    ...sectionLines('Review Bodies', reviews),
    ...sectionLines('Deferred Threads', (comments?.deferredThreads ?? []).flatMap(threadLines)),
    ...sectionLines('Informational Conversation Comments', conversation),
    ...(conversation.length > 0 ? ['', 'To request work, use a review thread or submit a requested-changes or comment review.'] : []),
  ];
}

/** The report as Markdown, for the tester to read. */
export function renderReport(result: CiResult): string {
  const passing = result.passedChecks.filter(check => check.detail !== 'skipped');
  const skipped = result.passedChecks.filter(check => check.detail === 'skipped');
  const skipCount = skipped.length > 0 ? `, ${String(skipped.length)} skipped` : '';
  const lines = [`## CI Status: ${result.status}${skipCount}`, '', `**PR:** ${result.prUrl || 'unknown'}`];
  lines.push(`**Head:** ${result.headSha || 'unknown'}${result.headMoved ? ' (local HEAD or the PR head has since moved)' : ''}`);
  lines.push(`**Elapsed:** ~${String(result.elapsedMinutes)} minutes`);
  if (result.error) lines.push('', `**Error:** ${result.error}`);
  if (!result.hadChecks && result.status !== 'error') lines.push('', 'No CI checks appeared for this pull request during the wait, so it is treated as having no CI. A check that registers later is not covered.');
  const section = (title: string, items: string[]): void => {
    lines.push(...sectionLines(title, items));
  };
  section(
    'Failed Checks',
    result.failedChecks.map(check => {
      const log = result.failedLogs.find(entry => entry.name === check.name)?.log;
      return log ? `${checkLine(check)}\n  Logs:\n  \`\`\`\n${log}\n  \`\`\`` : checkLine(check);
    })
  );
  section('Merge Conflicts', result.conflictingFiles.map(file => `- \`${file}\``));
  section('Blocking Reviews', result.blockingReviews.map(review => `- **${review.login}**: ${review.body}`));
  lines.push(...feedbackLines(result));
  section('Passing Checks', passing.map(plainCheckLine));
  section('Skipped Checks', skipped.map(plainCheckLine));
  section('Still Running', result.pendingChecks.map(plainCheckLine));
  return `${lines.join('\n')}\n`;
}
