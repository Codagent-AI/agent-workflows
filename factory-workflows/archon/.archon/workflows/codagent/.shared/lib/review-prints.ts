// An item's print: what it says, for telling on a later page whether an answered item changed.
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { Item } from './review-inventory.ts';
import { readJson, type StepResult } from './run-files.ts';

/** A short digest of the checklist row or log entry behind an item, ignoring spacing. */
export const digest = (text: string) => createHash('sha256').update(text.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);

export const printsPath = (dir: string, round: number) => join(dir, 'review', `prints-round-${round}.json`);

function stepProblems(dir: string, step: string | undefined): unknown {
  if (!step) return '';
  return readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {})[step]?.problems ?? '';
}

/** What an item says, with the problems behind a failed step. A later page shows an item answered with no work again only when this changes. */
export function itemPrint(dir: string, item: Item): string {
  const problems = stepProblems(dir, /^failure:(.+)$/.exec(item.source[0] ?? '')?.[1]);
  return JSON.stringify([item.type, item.title, item.summary, item.details ?? '', item.failLine ?? '', problems, item.basis ?? '']);
}

export const itemPrints = (dir: string, items: Item[]) => Object.fromEntries(items.flatMap(item => item.source.map(source => [source, itemPrint(dir, item)])));
