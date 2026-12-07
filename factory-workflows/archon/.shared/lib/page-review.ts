import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { type CheckResult, fail, pass } from './check.ts';
import { type Exec, output } from './exec.ts';
import { applyEdits, type EditData, type EditState } from './page-edit-actions.ts';
import { findingsPath, readFindings, withFindingBasis, withMovedFindingBasis, type Finding } from './review-findings.ts';
import { inventory, TIERS, type Ranking } from './review-inventory.ts';
import { checkRanking, placeRanking } from './review-package.ts';
import { buildPageData, pageReviewProblems } from './review-page-data.ts';
import { itemPrints, printsPath } from './review-prints.ts';
import { addPlacementCard, stripCommitSources, takePlacementCard } from './review-ranking-fixes.ts';
import { baseRevisions } from './review-revisions.ts';
import { settleRanking } from './settle-ranking.ts';
import { readJson, readText, writeJson } from './run-files.ts';

export interface ReviewInput { exec: Exec; dir: string; folder: string; round: number; review?: boolean; reason?: string }
const rankingPath = (dir: string) => join(dir, 'review-attention.json');
const dataPath = (dir: string) => join(dir, 'review-page-data.json');

function report(dir: string, step: string, error: unknown): CheckResult {
  const problem = String(error);
  try { writeJson(pageReviewProblems(dir), { step, problem }); }
  catch (recordError) { process.stderr.write(`Could not record page review problem: ${recordError}\n`); }
  return fail(problem);
}

export function preparePageReview(input: ReviewInput, runLog: string): CheckResult {
  const { exec, dir, folder } = input;
  try {
    rmSync(pageReviewProblems(dir), { force: true });
    const ranking = readJson<Ranking | null>(rankingPath(dir), null);
    if (!ranking) throw new Error('The placed ranking is missing');
    const bases = baseRevisions(exec, dir);
    const base = bases.at(-1);
    const head = output(exec, 'git', ['rev-parse', 'HEAD']);
    const files = base && head && output(exec, 'git', ['diff', '--name-only', '-z', `${base}...${head}`]);
    if (typeof files !== 'string') throw new Error('Could not list the files changed against the pull request base');
    const links = { exec, dir, folder, head: head ?? '', base: '', bases };
    const data = buildPageData({ dir, folder, ranking }, links, {
      round: input.round, reason: input.reason, summary: readText(join(dir, 'pr-body.md')), local: true,
    });
    const leftOff = (ranking.leftOff ?? []).map((entry, index) => ({ ...entry, id: `left-${index + 1}` }));
    writeJson(dataPath(dir), { ...data, leftOff, changedFiles: files.split('\0').filter(Boolean), records: { artifacts: dir, runLog } });
    return pass();
  } catch (error) { return report(dir, 'prepare', error); }
}

function updatedFinding(input: ReviewInput, state: EditState, stored: Finding[], { tier, item }: Omit<Finding, 'round'>): Finding {
  const editedContent = item.source.some(code => state.changedFindings.get(code) === 'content');
  const prior = stored.filter(row => row.item.source.some(code => state.changedFindings.get(code) === 'tier' && item.source.includes(code)));
  const links = state.context.links;
  const durable = !editedContent && links && prior.length > 0 ?
    withMovedFindingBasis(links, item, prior.flatMap(row => row.item.links)) : withFindingBasis(input.exec, item);
  item.basis = durable.basis;
  return { round: input.round, tier, item: durable };
}

function prepareWrites(input: ReviewInput, state: EditState, updated: Ranking): Map<string, unknown> {
  const { dir, round } = input;
  const files = new Map<string, unknown>([[rankingPath(dir), updated]]);
  if (state.changedFindings.size === 0) return files;
  const stored = readFindings(dir);
  const changed = (item: Finding['item']) => item.source.some(code => state.changedFindings.has(code));
  const edits = TIERS.flatMap(tier => updated[tier].filter(changed).map(item => ({ tier, item })));
  if (edits.length === 0) return files;
  const findings = edits.map(edit => updatedFinding(input, state, stored, edit));
  const sources = new Set(findings.flatMap(row => row.item.source.filter(code => code.startsWith('finding:'))));
  const retained = stored.filter(row => !row.item.source.some(code => sources.has(code)));
  const prints = printsPath(dir, round);
  files.set(findingsPath(dir), [...retained, ...findings]);
  files.set(prints, { ...readJson<Record<string, string>>(prints, {}), ...itemPrints(dir, edits.map(row => row.item)) });
  return files;
}

function restoreFiles(paths: string[], originals: Map<string, Buffer | undefined>) {
  for (const path of paths) {
    const original = originals.get(path);
    if (original) writeFileSync(path, original);
    else rmSync(path, { force: true });
  }
}

/** Stage every write before replacing a run file, and restore replaced files if a rename fails. */
function saveEdits(files: Map<string, unknown>, rename: typeof renameSync) {
  const suffix = `.${randomUUID()}.tmp`;
  const originals = new Map<string, Buffer | undefined>();
  const replaced: string[] = [];
  try {
    for (const [path, value] of files) {
      mkdirSync(dirname(path), { recursive: true });
      originals.set(path, existsSync(path) ? readFileSync(path) : undefined);
      writeFileSync(path + suffix, `${JSON.stringify(value, null, 2)}\n`);
    }
    for (const path of [...files.keys()].reverse()) {
      rename(path + suffix, path);
      replaced.push(path);
    }
  } catch (error) {
    restoreFiles(replaced, originals);
    throw error;
  } finally {
    for (const path of files.keys()) rmSync(path + suffix, { force: true });
  }
}

export function applyPageReview(input: ReviewInput, result: string, rename = renameSync): CheckResult {
  const { exec, dir, folder } = input;
  try {
    const { edits } = JSON.parse(result) as { edits: Parameters<typeof applyEdits>[1] };
    if (edits.length === 0) return pass();
    const ranking = readJson<Ranking | null>(rankingPath(dir), null);
    const data = readJson<EditData | null>(dataPath(dir), null);
    if (!(ranking && data)) throw new Error('The placed ranking or prepared page data is missing');
    const { required, context } = inventory({ exec, dir, changeFolder: folder });
    ranking.leftOff ??= [];
    const changes = takePlacementCard(ranking);
    const liveLines = new Map(data.notTriedLive.flatMap((line, index) => {
      const current = ranking.notTriedLive[index];
      return current && current.feature === line.feature && current.tests === line.tests ? [[line.id, current]] : [];
    }));
    const state: EditState = { ranking, data, required, context: { ...context, review: input.review }, changedFindings: new Map(), allowEmptyEvidence: false, liveLines };
    changes.push(...applyEdits(state, edits), ...stripCommitSources(ranking, context.commits));
    const options = { ...context, review: input.review, allowEmptyEvidence: state.allowEmptyEvidence };
    const checked = checkRanking(ranking, required, options);
    const placed = checked.ok ? ranking : placeRanking(ranking, required, options);
    changes.push(...takePlacementCard(placed));
    addPlacementCard(placed, changes);
    const updated = settleRanking(placed, required, options);
    saveEdits(prepareWrites(input, state, updated), rename);
    return pass();
  } catch (error) { return report(dir, 'apply', error); }
}
