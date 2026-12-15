import { join, relative } from 'node:path';
import type { Item, RequiredItem } from './review-inventory.ts';
import { forgeBase } from './review-links.ts';
import type { PageEntry, PageItem } from './review-pages.ts';
import type { ManifestProblem } from './review-media.ts';
import type { Choice } from './review-answer.ts';
import { readJson, writeJson } from './run-files.ts';

export const factoryCode = (source: string) => /^factory:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source);
export const scriptFactory = (code: string) => ['factory:review-media', 'factory:placed', 'factory:page-review', 'factory:archive-links'].includes(code);
export const factoryType = (item: Item) => item.type.split(',').some(type => type.trim() === 'Factory');
const standInType = (row: RequiredItem) => ['Agent decision', 'Dispute'].includes(row.item.type) ||
  row.item.source[0] === 'failure:acceptance';

export function representedFactoryType(code: string, required: RequiredItem[], resting: Record<string, string>): string | undefined {
  const row = required.find(expected => expected.item.source.includes(code));
  return row && !standInType(row) ? undefined : row?.item.type ?? resting[code];
}

export function factoryProblems(item: Item, required: RequiredItem[], resting: Record<string, string> = {}, placed = false): string[] {
  const { source, title } = item;
  const types = item.type.split(',').map(type => type.trim());
  if (types[0] !== 'Factory' || source.filter(factoryCode).length !== 1 || item.questions?.length || item.journeys?.length) {
    return [`Invalid factory item ${title}: use one factory code, Factory first and no questions or journeys`];
  }
  if (source.some(scriptFactory) && !(placed && source.length === 1 && source[0] === 'factory:placed')) {
    return [`Script-owned factory code for ${title}: ${source.find(factoryCode)}`];
  }
  const represented = new Set<string>();
  const problems = source.filter(code => !factoryCode(code)).flatMap(code => {
    const type = representedFactoryType(code, required, resting);
    if (type) represented.add(type);
    return type && types.includes(type) ? [] : [`Invalid factory source ${code} for ${title}`];
  });
  for (const type of types.slice(1)) {
    if (!represented.delete(type)) problems.push(`Unrepresented factory type ${type} for ${title}`);
  }
  return problems;
}

interface Shown { round: number; code: string; print: string; sources: string[] }
const shownPath = (dir: string) => join(dir, 'review/factory-shown.json');
export const factoryShown = (dir: string) => readJson<Shown[]>(shownPath(dir), []).map(entry =>
  entry.code === 'factory:review-media' ? { ...entry, print: artifactRelative(dir, entry.print) } : entry);
export const factorySourcesShown = (dir: string, round: number) =>
  factoryShown(dir).filter(entry => entry.round === round).flatMap(entry => entry.sources);

export function factoryItem(code: string, title: string, summary: string, details: string): Item {
  return { type: 'Factory', title, summary, details, source: [code], links: [], questions: [] };
}

export function visibleFactory(items: Item[], history: Shown[], state: { round: number; resting: Set<string> }): Item[] {
  return items.filter(item => {
    const code = item.source.find(factoryCode);
    const seen = history.filter(entry => entry.code === code);
    if (seen.some(entry => entry.round === state.round)) return true;
    const earlier = seen.filter(entry => entry.round < state.round);
    if (earlier.length === 0) return true;
    if (code && scriptFactory(code)) {
      return earlier.at(-1)?.print !== item.details;
    }
    return item.source.some(source => source !== code && !state.resting.has(source));
  });
}

export function recordFactory(dir: string, round: number, items: Pick<Item, 'source' | 'details'>[]): void {
  const shown = items.flatMap(item => {
    const code = item.source.find(factoryCode);
    return code ? [{ round, code, print: item.details ?? '', sources: item.source.filter(source => source !== code) }] : [];
  });
  writeJson(shownPath(dir), [...factoryShown(dir).filter(entry => entry.round !== round), ...shown]);
}

function artifactRelative(dir: string, text: string): string {
  return text.replaceAll(`${dir.replace(/\/+$/, '')}/`, '');
}

export function mediaProblemDetails(dir: string, problems: ManifestProblem[]): string {
  return problems.map(({ path, detail }) => `${relative(dir, path)}: ${artifactRelative(dir, detail)}`).join('\n');
}

const issueRepo = { host: 'github.com', path: 'Codagent-AI/agent-workflows' };

/** The issue is public and the forge does not report whether the run's repository is, so only a run in the issue's own repository links its pull request. */
export function factoryIssue(page: PageEntry, choice: Choice, item: PageItem, dir: string) {
  const { repo, number } = page.ref;
  const marker = `<!-- codagent factory: run ${page.run} ${choice.item} -->`;
  const pr = forgeBase(repo) === forgeBase(issueRepo) ? `Pull request: ${forgeBase(repo)}/pull/${number}` : '';
  const details = choice.item === 'factory:review-media' ? artifactRelative(dir, item.details ?? '') : item.details;
  const body = [marker, item.summary, details, choice.note, pr, `Run: ${page.run}`]
    .filter(Boolean).join('\n\n');
  return { repo: issueRepo, title: item.title, body, marker };
}
