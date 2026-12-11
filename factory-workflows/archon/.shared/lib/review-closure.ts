import { join } from 'node:path';
import { answersPath, type Choice, type SavedAnswer } from './review-answer.ts';
import { factorySourcesShown } from './review-factory.ts';
import { readState } from './review-files.ts';
import type { Item } from './review-inventory.ts';
import { choiceKind, type PageEntry, publishedItems, publishedOption, readPages, sharedSources } from './review-pages.ts';
import { failureSource, printsPath, sourcePrint } from './review-prints.ts';
import { pendingReviewRound } from './review-revisions.ts';
import { asksForWork } from './review-send.ts';
import { readJson } from './run-files.ts';

export const decisionCode = /^(?:DECIDE|D)-\d+$/;
export const disputeCode = /^(?:DISPUTE|DP)-\d+$/;
const complete = new Set(['fixed', 'settled', 'no-change', 'unchanged']);

export interface ResponseEntry {
  item: string;
  status: string;
  note?: string;
  commit?: string;
  logged?: string[];
  requestedFindings?: string[];
}

export const responsesFor = (dir: string, round: number) =>
  readJson<ResponseEntry[]>(join(dir, `review-response-round-${round}.json`), []);

function bySource<T extends { item: string }>(entries: T[], shared: Map<string, string[]>): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const entry of entries) {
    for (const source of shared.get(entry.item) ?? [entry.item]) {
      result.set(source, [...result.get(source) ?? [], entry]);
    }
  }
  return result;
}

function responseChoices(entries: ResponseEntry[], shared: Map<string, string[]>): Map<string, ResponseEntry[]> {
  return new Map([...bySource(entries, shared), ...bySource(entries, new Map())]);
}

function sourceClosed(choices: Choice[], responses: ResponseEntry[], context: { rested: boolean; items: ReturnType<typeof publishedItems> }): boolean {
  if (context.rested) return true;
  if (choices.length === 0 || choices.some(choice => unknownOption(context.items, choice))) return false;
  return responses.length > 0 && responses.every(entry => complete.has(entry.status) ||
    (entry.status === 'spec-change' && entry.logged?.some(code => disputeCode.test(code))));
}

function unknownOption(items: ReturnType<typeof publishedItems>, choice: Choice): boolean {
  return Boolean(choice.option && !['other', 'note'].includes(choice.option) && !publishedOption(items, choice));
}

function restedChoices(choices: Choice[], items: ReturnType<typeof publishedItems>): boolean {
  return choices.length > 0 && !asksForWork(choices, [], choice => choiceKind(items, choice));
}

function sameFailure(dir: string, source: string, item: Item, prior: { rested: boolean; print?: string }): boolean {
  return prior.rested && prior.print === sourcePrint(dir, source, item);
}

function setClosed(closed: Set<string>, source: string, done: boolean): void {
  if (done) closed.add(source);
  else closed.delete(source);
}

function applyPage(dir: string, page: PageEntry, current: Map<string, Item>, closed: Set<string>) {
  const items = publishedItems(dir, page);
  const shared = sharedSources(dir, page, items);
  const choices = bySource(readJson<SavedAnswer | null>(answersPath(dir, page.round), null)?.answers ?? [], shared);
  const responses = responseChoices(responsesFor(dir, page.round), shared);
  const stoodIn = new Set(factorySourcesShown(dir, page.round));
  const prints = readJson<Record<string, string>>(printsPath(dir, page.round), {});
  const shown = new Set([...items.flatMap(item => item.source), ...stoodIn]);
  for (const source of shown) {
    const item = current.get(source);
    if (!item) continue;
    const selected = choices.get(source) ?? [];
    const rested = stoodIn.has(source) || restedChoices(selected, items);
    const done = failureSource(source, item)
      ? sameFailure(dir, source, item, { rested, print: prints[source] })
      : sourceClosed(selected, responses.get(source) ?? [], { rested, items });
    setClosed(closed, source, done);
  }
}

function loggedClosures(dir: string, pages: PageEntry[]): string[] {
  return pages.flatMap(page => responsesFor(dir, page.round).filter(response => complete.has(response.status))
    .flatMap(response => response.logged ?? []));
}

function reviewedRequests(dir: string): string[] {
  const review = readState(dir);
  return review.findings.flatMap(finding => (finding.requests ?? [])
    .filter(request => review.cycles[request.cycle]?.reviewed).flatMap(request => request.sources));
}

export function closedSources(dir: string, items: Item[]): Set<string> {
  const current = new Map(items.flatMap(item => item.source.map(source => [source, item])));
  const pages = readPages(dir);
  const closed = new Set<string>();
  for (const page of pages) applyPage(dir, page, current, closed);
  for (const source of loggedClosures(dir, pages)) closed.add(source);
  for (const source of reviewedRequests(dir)) closed.add(source);
  for (const source of pendingReviewRound(dir)) closed.delete(source);
  return closed;
}
