import type { Item, NotTriedLive, RequiredItem } from './review-inventory.ts';

export function validLiveLine(line: NotTriedLive, checklist: string[]): boolean {
  return typeof line?.feature === 'string' && Boolean(line.feature.trim()) &&
    typeof line.tests === 'string' && Boolean(line.tests.trim()) &&
    Array.isArray(line.source) && line.source.every(source => checklist.includes(source));
}

export function liveLine(row: RequiredItem): NotTriedLive {
  return { feature: row.item.title, tests: row.tests || 'The test cited in the checklist', source: row.item.source };
}

export function trimSummary(item: Item): Item {
  if (item.summary.length <= 400) return item;
  const prefix = item.summary.slice(0, 400);
  const sentence = [...prefix.matchAll(/[.!?](?=\s)/g)].at(-1);
  const word = prefix.search(/\s+\S*$/);
  const wordEnd = word > 0 ? word : prefix.length;
  const end = sentence ? sentence.index + 1 : wordEnd;
  return { ...item, summary: prefix.slice(0, end).trimEnd(),
    details: [item.summary.slice(end).trim(), item.details].filter(Boolean).join('\n\n') };
}
