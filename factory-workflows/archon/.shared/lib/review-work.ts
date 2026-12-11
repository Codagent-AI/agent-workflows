import { existsSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { retainedChangeFolder } from './archive.ts';
import { type CheckResult, fail, pass } from './check.ts';
import { type Exec, output, runCommand } from './exec.ts';
import { OPS, remoteOf } from './forge.ts';
import type { Tools } from './pull-request.ts';
import { decisionCode, disputeCode, type ResponseEntry } from './review-closure.ts';
import type { ReviewAnswer } from './review-answer.ts';
import { publishedItems, readPages, sharedSources } from './review-pages.ts';
import { readJson, readText, recordStep, writeJson, writeText } from './run-files.ts';
import { answersPath, responsePath, selectedJourneys } from './review-round.ts';

function result(dir: string, step: string, check: CheckResult, remaining: string): CheckResult {
  recordStep(dir, step, { ...check, remaining });
  return check;
}

function mergeOne(exec: Exec, ref: string) {
  const checked = exec('git', ['merge', '--no-edit', '--no-ff', ref]);
  return checked.status === 0 ? pass() : fail(`${checked.stdout}\n${checked.stderr}`.trim());
}

export function mergeBase(tools: Tools, dir: string) {
  const page = readPages(dir).at(-1);
  const remote = remoteOf(tools.exec);
  if (!(page && remote.ok)) return { ...fail(remote.ok ? 'No review page' : remote.problem), conflict: false };
  const pr = tools.forge.call<{ pr: { base: string; head: string } }>(OPS.view, { selector: { kind: 'number', ref: page.ref } });
  if (!(pr.ok && pr.value)) return { ...fail(pr.ok ? 'No pull request' : pr.problem), conflict: false };
  const fetch = tools.exec('git', ['fetch', remote.value.name]);
  if (fetch.status !== 0) return { ...fail(fetch.stderr), conflict: false };
  const refs = [pr.value.pr.head, pr.value.pr.base].map(branch => `${remote.value.name}/${branch}`);
  const dirPath = join(dir, 'review/merge-targets.json');
  writeJson(dirPath, refs);
  return mergeTargets(tools.exec, dir, refs);
}

function mergeTargets(exec: Exec, dir: string, refs: string[]) {
  for (const ref of refs) {
    const check = mergeOne(exec, ref);
    if (!check.ok) {
      const conflict = output(exec, 'git', ['rev-parse', '--verify', 'MERGE_HEAD']) !== undefined;
      const recorded = result(dir, 'merge-base', check, `Merge ${ref} before completing review feedback.`);
      return { ...recorded, conflict };
    }
  }
  rmSync(join(dir, 'review/merge-conflicts.md'), { force: true });
  return { ...result(dir, 'merge-base', pass(), 'Merged current pull request and base branch tips.'), conflict: false };
}

export function abortMerge(exec: Exec, dir: string, reason: string) {
  const pending = output(exec, 'git', ['rev-parse', '--verify', 'MERGE_HEAD']) !== undefined;
  const aborted = pending ? exec('git', ['merge', '--abort']) : undefined;
  const message = [reason || 'The merge conflict remains unresolved.', aborted?.stderr].filter(Boolean).join('\n');
  writeText(join(dir, 'review/merge-conflicts.md'), message);
  return result(dir, 'merge-base', fail(message), 'Resolve the merge conflict before merging the pull request.');
}

export function finishMerge(exec: Exec, dir: string, blocked: boolean, reason: string) {
  const pending = output(exec, 'git', ['rev-parse', '--verify', 'MERGE_HEAD']) !== undefined;
  if (blocked || pending) return abortMerge(exec, dir, reason);
  const merged = mergeTargets(exec, dir, readJson<string[]>(join(dir, 'review/merge-targets.json'), []));
  return merged.conflict ? abortMerge(exec, dir, merged.problems) : { ok: merged.ok, problems: merged.problems };
}

const responseStates = ['fixed', 'declined', 'no-change', 'unchanged', 'settled', 'spec-change'];

function responseEntries(file: string): ResponseEntry[] | undefined {
  try {
    const parsed = readJson<unknown>(file, []);
    return Array.isArray(parsed) ? parsed as ResponseEntry[] : undefined;
  } catch {
    return undefined;
  }
}
function responseSources(dir: string, round: number, saved: Partial<ReviewAnswer>): Set<string> {
  const page = readPages(dir).find(entry => entry.round === round);
  const items = page ? publishedItems(dir, page) : [];
  const known = new Set(items.flatMap(item => item.source));
  const shared = page ? sharedSources(dir, page, items) : new Map<string, string[]>();
  const answered = (saved.answers ?? []).flatMap(({ item }) => shared.get(item) ?? [item])
    .filter(item => item === 'note' || known.has(item));
  return new Set([...answered, ...(saved.note?.trim() ? ['note'] : []),
    ...(saved.screenshotComments ?? []).map(shot => shot.file), ...(saved.commandComments ?? []).map(command => command.ref)]);
}

function logCodes(folder: string): Set<string> | undefined {
  const retained = resolve(retainedChangeFolder(folder));
  const git = ['-C', dirname(retained)];
  const root = output(runCommand, 'git', [...git, 'rev-parse', '--show-toplevel']);
  if (!root) return undefined;
  const logs = ['decision-log.md', 'dispute-log.md'].map(file =>
    output(runCommand, 'git', [...git, 'show', `HEAD:${relative(root, join(retained, file))}`]));
  if (logs.every(log => log === undefined)) return undefined;
  return new Set(logs.flatMap(log => [...(log ?? '').matchAll(/^## ([\w-]+): /gm)].map(([, code]) => code))
    .filter(code => decisionCode.test(code) || disputeCode.test(code)));
}

function sanitizeResponses(entries: ResponseEntry[], known: Set<string>, logs: Set<string>) {
  let rejected = false;
  const valid = entries.flatMap(entry => {
    if (!(known.has(entry?.item) && responseStates.includes(entry.status))) {
      rejected = true;
      return [];
    }
    if (entry.logged === undefined) return [entry];
    const logged = Array.isArray(entry.logged) ? entry.logged.filter(code => logs.has(code)) : [];
    if (!Array.isArray(entry.logged) || logged.length !== entry.logged.length) rejected = true;
    return [{ ...entry, logged }];
  });
  return { valid, rejected };
}

export function checkResponse(dir: string, round: number, blocked: boolean, context: { reason: string; folder?: string }) {
  if (blocked) result(dir, 'address-feedback', fail(context.reason), 'Address the saved review feedback.');
  const file = responsePath(dir, round - 1);
  const saved = readJson<Partial<ReviewAnswer>>(answersPath(dir, round - 1), {});
  if (!(existsSync(file) || blocked) && saved.action !== 'merge') {
    return result(dir, 'check-response', fail('Review response file is missing.'), 'Write the review response before publishing.');
  }
  const entries = responseEntries(file);
  if (!entries) {
    writeText(`${file}.rejected`, readText(file));
    writeJson(file, []);
    return result(dir, 'check-response', fail('Review response is not a JSON array.'), 'Rewrite the review response as an array.');
  }
  return validateResponse(dir, file, responseSources(dir, round - 1, saved), { entries, folder: context.folder });
}

function validateResponse(dir: string, file: string, known: Set<string>, input: { entries: ResponseEntry[]; folder?: string }) {
  const checksLogs = input.entries.some(entry => Array.isArray(entry?.logged) && entry.logged.length > 0);
  const logs = checksLogs && input.folder ? logCodes(input.folder) : undefined;
  const { valid, rejected } = sanitizeResponses(input.entries, known, logs ?? new Set<string>());
  if (!rejected) return pass();
  const missingLogs = checksLogs && !logs;
  if (missingLogs) writeText(`${file}.rejected`, readText(file));
  writeJson(file, valid);
  const problem = missingLogs
    ? 'Could not read the committed decision or dispute logs to validate review response log codes.'
    : 'Review response contains an unknown item or status.';
  return result(dir, 'check-response', fail(problem), 'Correct the rejected review response entries.');
}

export function recordRetest(dir: string, round: number, ready: boolean, reason: string) {
  const outcome = ready ? pass() : fail(reason || 'Acceptance retest did not pass.');
  const remaining = ready ? 'The selected acceptance journeys passed.' : 'Address the acceptance failure in a later round.';
  if (ready) {
    const file = join(dir, 'review/retested-commits.json');
    const covered = selectedJourneys(dir, round - 1).flatMap(entry => [entry.commit, ...entry.coveredCommits]);
    writeJson(file, [...new Set([...readJson<string[]>(file, []), ...covered])]);
    result(dir, 'acceptance', pass(), '');
  }
  recordStep(dir, 'retest', { ...outcome, remaining, round });
  return outcome;
}
