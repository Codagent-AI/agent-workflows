import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { type Exec, output } from './exec.ts';
import { remoteOf } from './forge.ts';
import { gitNetwork } from './git-network.ts';
import type { SavedAnswer } from './review-answer.ts';
import { publishedItems, publishedOption, readPages, sharedSources } from './review-pages.ts';
import { readJson, readText, writeJson } from './run-files.ts';

export function commitParents(exec: Exec, sha: string): string[] {
  return gitOutput(exec, ['show', '-s', '--format=%P', sha]).split(' ').filter(Boolean);
}

function gitOutput(exec: Exec, args: string[]): string {
  const result = output(exec, 'git', args);
  if (result === undefined) throw new Error(`Could not read git revisions: git ${args.join(' ')}`);
  return result;
}

function baseRef(exec: Exec, dir: string) {
  const { base } = readJson<{ base?: string }>(join(dir, 'pull-request.json'), {});
  const remote = remoteOf(exec);
  return base && remote.ok ? { remote: remote.value.name, base, ref: `refs/remotes/${remote.value.name}/${base}` } : undefined;
}

export function refreshBase(exec: Exec, dir: string, sleep?: import('./exec.ts').Sleep) {
  const branch = baseRef(exec, dir);
  if (!branch) return;
  const result = gitNetwork(exec, ['fetch', branch.remote, `+refs/heads/${branch.base}:${branch.ref}`], sleep);
  writeJson(join(dir, 'review/base-refresh.json'), { ref: branch.ref, ...result });
  if (!result.ok) process.stderr.write('Could not refresh the pull request base. The saved base may be stale. See review/base-refresh.json.\n');
}

export function baseRevisions(exec: Exec, dir: string): string[] {
  const [, target] = readJson<string[]>(join(dir, 'review/merge-targets.json'), []);
  const { base_revision } = readJson<{ base_revision?: string }>(join(dir, 'pull-request.json'), {});
  const refs = [target, base_revision, baseRef(exec, dir)?.ref];
  return [...new Set(refs.flatMap(ref => {
    const sha = ref && output(exec, 'git', ['rev-parse', '--verify', `${ref}^{commit}`]);
    return sha ? [sha] : [];
  }))];
}

function mergedLocalBase(exec: Exec, dir: string, parents: string[][]): string[] {
  const { base } = readJson<{ base?: string }>(join(dir, 'pull-request.json'), {});
  const local = base && output(exec, 'git', ['rev-parse', '--verify', `refs/heads/${base}^{commit}`]);
  return local && parents.some(([, ...merged]) => merged.includes(local)) ? [local] : [];
}

export function reviewRevisions(exec: Exec, dir: string, start: string, end: string): string[] {
  const revisions = gitOutput(exec, ['rev-list', '--first-parent', '--reverse', `${start}..${end}`]).split('\n').filter(Boolean);
  const parents = revisions.map(sha => commitParents(exec, sha));
  const base = [...baseRevisions(exec, dir), ...mergedLocalBase(exec, dir, parents)];
  const excluded = base.length > 0 ? ['--not', ...base] : [];
  const baseCommits = new Set(gitOutput(exec, ['rev-list', `${start}..${end}`, ...excluded]).split('\n'));
  const commits = new Set<string>();
  for (const [index, sha] of revisions.entries()) {
    const [first, ...merged] = parents[index];
    for (const parent of merged) {
      const imported = gitOutput(exec, ['rev-list', '--reverse', `${first}..${parent}`, '--not', ...base, start]);
      for (const commit of imported.split('\n').filter(Boolean)) commits.add(commit);
    }
    if (baseCommits.has(sha)) commits.add(sha);
  }
  return [...commits];
}

export function feedbackScope(exec: Exec, dir: string, start: string, end: string) {
  const files = new Set<string>();
  const revisions: string[] = [];
  for (const sha of reviewRevisions(exec, dir, start, end)) {
    const flags = commitParents(exec, sha).length > 1 ? ['--remerge-diff'] : [];
    const changed = gitOutput(exec, ['show', ...flags, '--format=', '--name-only', sha, '--', '.', ':(exclude)openspec/']);
    if (!changed) continue;
    revisions.push(sha);
    for (const file of changed.split('\n')) files.add(file);
  }
  return { files: [...files].join('\n'), revisions: revisions.join('\n') };
}

const reviewedPath = (dir: string) => join(dir, 'review/reviewed-commits.json');
export const reviewedCommits = (dir: string) => readJson<string[]>(reviewedPath(dir), []);
/** Records the commits a review covered, so they are not Late commit items. */
export function markReviewed(exec: Exec, dir: string, start: string, end: string): void {
  writeJson(reviewedPath(dir), [...new Set([...reviewedCommits(dir), ...reviewRevisions(exec, dir, start, end)])]);
}

const isCommit = (code: string) => /^[0-9a-f]{40}$/.test(code);
const answersFile = (dir: string, round: number) => join(dir, `review-answers-round-${round}.json`);

/** Each saved answer's option with the sources its question answers for on the page it came from. */
function answeredItems(dir: string, file: string): { option: string; sources: string[] }[] {
  const saved = file ? readJson<Partial<SavedAnswer>>(file, {}) : {};
  const page = readPages(dir).find(entry => entry.round === saved.round);
  if (!(page && saved.answers?.length)) return [];
  const items = publishedItems(dir, page);
  const shared = sharedSources(dir, page, items);
  return saved.answers.flatMap(choice => {
    const option = publishedOption(items, choice);
    return option ? [{ option: option.id, sources: shared.get(choice.item) ?? [choice.item] }] : [];
  });
}

/** The commits the saved answers sent to a review round: the commit sources of each item answered that way. */
export function reviewRoundCommits(dir: string, file: string): string[] {
  return [...new Set(answeredItems(dir, file).filter(entry => entry.option === 'review-round').flatMap(entry => entry.sources).filter(isCommit))];
}

/** A feedback review starts at the reviewed page's head, or earlier so it covers the commits the reviewer sent to a review round. */
export function reviewRoundStart(exec: Exec, dir: string, answers: string, start: string): string {
  const commits = reviewRoundCommits(dir, answers);
  const isAncestor = (older: string, newer: string) => output(exec, 'git', ['merge-base', '--is-ancestor', older, newer]) !== undefined;
  const parents = commits.flatMap(sha => output(exec, 'git', ['rev-parse', '--verify', `${sha}^`]) ?? []);
  return parents.reduce((earliest, parent) => (isAncestor(parent, earliest) ? parent : earliest), start);
}

function answerRounds(dir: string): number[] {
  return readdirSync(dir).flatMap(file => /^review-answers-round-(\d+)\.json$/.exec(file)?.[1] ?? []).map(Number).sort((a, b) => a - b);
}

/** Commits sent to a review round, each with its item's sources. A later answer that picks another option for the item takes it back; a note, a merge or a blank answer does not. */
function sentCommits(dir: string): Map<string, string[]> {
  const sent = new Map<string, string[]>();
  // Within a round other options go first, so a review round chosen in any of the item's questions wins.
  const last = (entry: { option: string }) => Number(entry.option === 'review-round');
  for (const round of answerRounds(dir)) {
    const answered = answeredItems(dir, answersFile(dir, round)).filter(entry => entry.option).sort((a, b) => last(a) - last(b));
    for (const { option, sources } of answered) {
      for (const sha of sources.filter(isCommit)) option === 'review-round' ? sent.set(sha, sources) : sent.delete(sha);
    }
  }
  return sent;
}

/** The sources of each item sent to a review round whose commits no review has read yet. Answers alone don't close them. */
export function pendingReviewRound(dir: string): string[] {
  const reviewed = new Set(reviewedCommits(dir));
  return [...new Set([...sentCommits(dir)].filter(([sha]) => !reviewed.has(sha)).flatMap(([, sources]) => sources))];
}

export function acceptanceChanges(exec: Exec, dir: string, round: number) {
  if (round <= 1) return { own_changes: '', scope_reason: 'First acceptance round.' };
  const tested = readText(join(dir, 'acceptance-tested-revision.txt')).trim();
  if (!output(exec, 'git', ['rev-parse', '--verify', `${tested}^{commit}`])) {
    return { own_changes: '', scope_reason: 'The tested revision is missing or unreadable.' };
  }
  refreshBase(exec, dir);
  const revisions = reviewRevisions(exec, dir, tested, 'HEAD');
  const changes = revisions.map(sha => gitOutput(exec, ['show', '-s', '--format=%H %s', sha]));
  return { own_changes: changes.join('\n'), scope_reason: changes.length > 0 ? '' : 'No branch revisions since the tested revision.' };
}
