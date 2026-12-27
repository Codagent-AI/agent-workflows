// Final-head CI reports are reusable only when they are settled and cover the current head.
import { join } from 'node:path';
import { isRunReply, REPLY_MARKER } from './ci-comments.ts';
import { type CiResult, type WaitOptions, blank, waitForCi } from './ci.ts';
import { readHandledReviews, saveHandledReviews } from './ci-reviews.ts';
import { renderReport } from './ci-report.ts';
import type { Tools } from './pull-request.ts';
import { type CheckResult, fail, pass } from './check.ts';
import { type Forge, OPS, type PrRef } from './forge.ts';
import { lookupPr } from './pull-request.ts';
import { type Sleep, output } from './exec.ts';
import { readJson, writeJson, writeText, recordStep } from './run-files.ts';
export function ciGate(status: string, blocked: boolean, cycle: number): { done: boolean; fix: boolean; cycle: number } {
  return { done: blocked || ['passed', 'error'].includes(status) || cycle >= 3, fix: !blocked && ['failed', 'comments'].includes(status), cycle };
}
// CodeRabbit skips draft pull requests and registers its check about a minute after one is marked ready.
const FINALIZE_SETTLE_SECONDS = 180;
export interface FinalizeWait { tools: Tools; sleep: Sleep; dir: string; report: string; options?: WaitOptions; }
export function waitFinalize(input: FinalizeWait): CiResult {
  const found = lookupPr(input.tools);
  const upstream = output(input.tools.exec, 'git', ['rev-parse', '--abbrev-ref', '@{upstream}']);
  const ahead = output(input.tools.exec, 'git', ['rev-list', '--count', 'HEAD..@{upstream}']);
  const invalid = !found.ok || found.value.view?.pr.is_draft || !upstream || ahead !== '0';
  const invalidReason = found.ok ? 'CI wait requires a ready pull request and an upstream not ahead of this branch' : found.problem;
  const result = invalid ? blank(invalidReason) :
    waitForCi(input.tools, input.sleep, {
      maxMinutes: 15, intervalSeconds: 30, settleSeconds: FINALIZE_SETTLE_SECONDS,
      ...input.options,
      handledReviews: readHandledReviews(input.dir),
      commentReviewsAreFeedback: true,
    });
  writeText(join(input.dir, input.report), renderReport(result));
  writeJson(join(input.dir, `${input.report}.json`), result);
  writeJson(join(input.dir, 'ci/latest.json'), result);
  writeText(join(input.dir, 'ci/latest-report.txt'), join(input.dir, input.report));
  return result;
}
export function finalCi(input: FinalizeWait): CiResult {
  const last = readJson<CiResult | null>(join(input.dir, 'ci/latest.json'), null);
  const head = output(input.tools.exec, 'git', ['rev-parse', 'HEAD']);
  const found = lookupPr(input.tools);
  const sameHead = found.ok && found.value.view?.pr.head_revision === head;
  if (last && sameHead && last.headSha === head && !last.headMoved && !last.stale
    && last.pendingChecks.length === 0 && last.mergeable !== 'unknown'
    && !['pending', 'error'].includes(last.status)) return last;
  return waitFinalize({ ...input, report: 'ci/final.md' });
}
export function finalizeProblems(result: CiResult | null, head: string): string[] {
  if (!result) return ['final CI report is missing'];
  const problems: string[] = [];
  if (result.error) problems.push(result.error);
  if (result.headSha !== head || result.headMoved) problems.push('CI report does not cover the final head');
  problems.push(...result.failedChecks.map(check => `failed check: ${check.name}`));
  problems.push(...result.pendingChecks.map(check => `pending check: ${check.name}`));
  problems.push(...result.blockingReviews.map(review => `blocking review: ${review.login}`));
  problems.push(...(result.commentReviews ?? []).map(review => `comment review not handled: ${review.login}`));
  if (result.mergeable !== 'clean') problems.push(`merge state: ${result.mergeable}`);
  if (result.comments?.hasComments) problems.push('review comments remain actionable');
  if (result.status !== 'passed') problems.push(`final CI status: ${result.status}`);
  return problems;
}
export function recordFinalize(tools: Tools, dir: string): { ok: boolean; problems: string } {
  const result = readJson<CiResult | null>(join(dir, 'ci/latest.json'), null);
  const failures = readJson<Record<string, { ok: boolean; problems: string }>>(join(dir, 'finalize-results.json'), {});
  const problems = Object.values(failures).filter(item => !item.ok).map(item => item.problems);
  const head = output(tools.exec, 'git', ['rev-parse', 'HEAD']) ?? '';
  problems.push(...finalizeProblems(result, head));
  const final = { ok: problems.length === 0, problems: problems.join('\n') };
  const failedChecks = result?.headSha === head && !result.headMoved ? result.failedChecks.map(check => check.name) : undefined;
  recordStep(dir, 'finalize', { ...final, failedChecks, remaining: final.ok ? '' : 'Resolve the listed blockers before merging.' });
  return final;
}
export interface FinalizeCheck { ok: boolean; problems: string; terminal?: boolean; }
export function finalizationBlocked(dir: string): boolean {
  return Object.values(readJson<Record<string, FinalizeCheck>>(join(dir, 'finalize-results.json'), {})).some(result => result.terminal);
}
export function endCiCycle(dir: string, status: string, cycle: number): ReturnType<typeof ciGate> {
  return ciGate(status, finalizationBlocked(dir), cycle);
}
export function recordFinalizeCheck(dir: string, step: string, result: FinalizeCheck): void {
  const file = join(dir, 'finalize-results.json');
  const prior = readJson<Record<string, FinalizeCheck>>(file, {});
  if (prior[step]?.terminal) return;
  writeJson(file, { ...prior, [step]: result });
}


interface ThreadAction {
  id: string;
  action: 'fixed' | 'declined' | 'replied';
  note: string;
}

interface PostingResult extends CheckResult { skipped: string; }
interface HeadCheck extends CheckResult { ref?: PrRef; skipped: string; }

function landedHead(tools: Tools, sleep: Sleep, actions: ThreadAction[]): HeadCheck {
  const head = output(tools.exec, 'git', ['rev-parse', 'HEAD']);
  if (!head) return { ...fail('cannot read local HEAD'), skipped: '' };
  for (let attempt = 0; attempt <= 10; attempt++) {
    if (attempt > 0) sleep(3000);
    const found = lookupPr(tools);
    if (!found.ok) return { ...fail(found.problem), skipped: '' };
    const { view, branch, repo } = found.value;
    if (view?.pr.state !== 'open') return { ...fail(`no open pull request for branch '${branch}'`), skipped: '' };
    if (view.pr.head_revision === head) return { ...pass(), ref: { repo, number: view.pr.number }, skipped: '' };
  }
  const reason = `pull request head did not reach local HEAD ${head}`;
  const skipped = [reason, ...actions.map(action => `${action.id}: not posted`)].join('\n');
  return { ...pass(), skipped };
}

function replyText(note: string): string {
  const reply = note.trimEnd();
  return isRunReply(reply) ? reply.slice(0, -REPLY_MARKER.length).trimEnd() : reply;
}

function postThread(forge: Forge, ref: PrRef, { id: thread, action, note }: ThreadAction) {
  if (action === 'fixed') return forge.call(OPS.resolveThread, { ref, thread });
  const reply = note.trimEnd();
  const body = reply.endsWith(`\n${REPLY_MARKER}`) ? reply : `${replyText(reply)}\n${REPLY_MARKER}`;
  return forge.call(OPS.reply, { ref, thread, body });
}

function postingSkip({ id, action, note }: ThreadAction, known: Set<string>): string {
  if (!known.has(id)) return `${id}: not a review thread in the cycle report`;
  if (action !== 'fixed' && !replyText(note)) return `${id}: declined with no reply`;
  return '';
}

function postingFailure(id: string, problem: string, remaining: ThreadAction[]): CheckResult {
  const ids = remaining.map(action => action.id).join(', ');
  return fail(`thread ${id}: ${problem}${ids ? `\nDecisions not attempted: ${ids}` : ''}`);
}

function invalidateReport(file: string, latest: CiResult): void {
  if (latest.stale) return;
  latest.stale = true;
  writeJson(file, latest);
}

export function postThreadDecisions(input: { tools: Tools; sleep: Sleep; dir: string; actions: ThreadAction[] }): PostingResult {
  const { tools, sleep, dir, actions } = input;
  const { ref, ...checked } = landedHead(tools, sleep, actions);
  if (!ref) return checked;
  const file = join(dir, 'ci/latest.json');
  const latest = readJson<CiResult | null>(file, null);
  if (!latest) return { ...fail('the cycle CI report is missing'), skipped: '' };
  const decidedIds = new Set(actions.map(action => action.id));
  const reviews = (latest.commentReviews ?? []).filter(review => decidedIds.has(review.id));
  const reviewIds = new Set(reviews.map(review => review.id));
  const threadActions = actions.filter(action => !reviewIds.has(action.id));
  if (reviews.length > 0) {
    invalidateReport(file, latest);
    saveHandledReviews(dir, reviews);
  }
  const { unresolvedThreads = [], deferredThreads = [] } = latest.comments ?? {};
  const known = new Set([...unresolvedThreads, ...deferredThreads].map(thread => thread.id));
  const skipped: string[] = [];
  for (const [index, decision] of threadActions.entries()) {
    const skip = postingSkip(decision, known);
    if (skip) {
      skipped.push(skip);
      continue;
    }
    // A failed write can leave a change on the forge, so invalidate before attempting it.
    invalidateReport(file, latest);
    const result = postThread(tools.forge, ref, decision);
    if (!result.ok) {
      return { ...postingFailure(decision.id, result.problem, threadActions.slice(index + 1)), skipped: skipped.join('\n') };
    }
  }
  return { ...pass(), skipped: skipped.join('\n') };
}

export const postingCheck = (cycle: number): string => `post-thread-decisions-${cycle}`;
