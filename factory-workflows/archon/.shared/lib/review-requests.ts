import type { SavedAnswer } from './review-answer.ts';
import { type ResponseEntry, responsesFor } from './review-closure.ts';
import { choiceKind, publishedItems, publishedOption, readPages, sharedSources } from './review-pages.ts';
import type { FixRequest, ReviewState } from './review.ts';
import { readJson } from './run-files.ts';

function requestedSources(dir: string, saved: SavedAnswer): Map<string, Set<string>> {
  const page = readPages(dir).find(entry => entry.round === saved.round);
  const requests = new Map<string, Set<string>>();
  if (!page) return requests;
  const items = publishedItems(dir, page);
  const shared = sharedSources(dir, page, items);
  for (const choice of saved.answers ?? []) {
    const option = publishedOption(items, choice);
    if (choiceKind(items, choice) !== 'work' || !option || ['review-round', 'retest'].includes(option.id)) continue;
    for (const source of shared.get(choice.item) ?? [choice.item]) {
      const codes = requests.get(source) ?? new Set<string>();
      codes.add(choice.item);
      requests.set(source, codes);
    }
  }
  return requests;
}

function responseForFinding(responses: ResponseEntry[], id: string, sources: Set<string>): ResponseEntry[] {
  return responses.filter(entry => entry.requestedFindings?.includes(id) || sources.has(entry.item));
}

export function requestedFixes(dir: string, path: string, state: ReviewState): FixRequest[] {
  if (!path) return [];
  const saved = readJson<SavedAnswer | null>(path, null);
  if (saved?.action !== 'feedback') return [];
  const requests = requestedSources(dir, saved);
  const responses = responsesFor(dir, saved.round);
  return state.findings.flatMap(finding => {
    const direct = [finding.id, finding.logged_as ?? ''].filter(source => requests.has(source));
    const codes = new Set(direct.flatMap(source => [source, ...requests.get(source) ?? []]));
    const relevant = responseForFinding(responses, finding.id, codes);
    if (direct.length === 0 && relevant.length === 0) return [];
    const declined = relevant.find(entry => entry.status === 'declined');
    const sources = direct.length > 0 ? direct : [finding.logged_as ?? finding.id];
    return [{ id: finding.id, sources, declined: Boolean(declined), note: declined?.note ?? '' }];
  });
}
