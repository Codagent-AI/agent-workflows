// An item's print: what it says, for telling on a later page whether an answered item changed.
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { Item } from './review-inventory.ts';
import { readJson, type StepResult } from './run-files.ts';

/** A short digest of the checklist row or log entry behind an item, ignoring spacing. */
export const digest = (text: string) => createHash('sha256').update(text.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);

export const printsPath = (dir: string, round: number) => join(dir, 'review', `prints-round-${round}.json`);

export const failureSource = (source: string, item: Item) => source.startsWith('failure:') ||
  item.links.some(link => link.target.includes('/checklist.md#'));

export function sourcePrint(dir: string, source: string, item: Item): string {
  if (!source.startsWith('failure:')) return item.basis ?? '';
  const steps = readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {});
  return JSON.stringify(steps[source.slice('failure:'.length)]?.problems ?? '');
}

export const itemPrints = (dir: string, items: Item[]) =>
  Object.fromEntries(items.flatMap(item => item.source.map(source => [source, sourcePrint(dir, source, item)])));
