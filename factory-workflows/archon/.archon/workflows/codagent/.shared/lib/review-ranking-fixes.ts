import { factoryItem } from './review-factory.ts';
import { TIERS, type Item, type Ranking, type RequiredItem } from './review-inventory.ts';

const groups = [...TIERS, 'factory'] as const;
export const placedCode = 'factory:placed';

export function leftOffItem(entry: { source: string; reason: string }, required: RequiredItem[]) {
  return typeof entry?.reason === 'string' && entry.reason.trim()
    ? required.find(row => row.item.type === 'Agent decision' && row.item.source.includes(entry.source)) : undefined;
}

export function fillTypes(ranking: Ranking, required: RequiredItem[]): Ranking {
  for (const tier of groups) {
    if (!Array.isArray(ranking?.[tier])) continue;
    ranking[tier] = ranking[tier].map(item => {
      if (!item || item.type || !Array.isArray(item.source)) return item;
      const inferred = required.filter(row => row.item.source.some(code => item.source.includes(code))).map(row => row.item.type);
      const types = tier === 'factory' ? ['Factory', ...inferred] : inferred;
      return { ...item, type: [...new Set(types)].join(', ') };
    });
  }
  return ranking;
}

function stripItemSources(item: Item, commits: string[], changes: string[]): Item[] {
  if (!Array.isArray(item?.source)) return [item];
  const source = item.source.filter(code => !/^[a-f0-9]{40,64}$/i.test(code) || commits.includes(code));
  if (source.length === item.source.length) return [item];
  if (source.length === 0) {
    changes.push(`Dropped ${item.title} because no listed sources remained.`);
    return [];
  }
  changes.push(`Removed unlisted commit sources from ${item.title}.`);
  return [{ ...item, source }];
}

export function stripCommitSources(ranking: Ranking, commits: string[]): string[] {
  const changes: string[] = [];
  for (const tier of groups) {
    if (Array.isArray(ranking?.[tier])) ranking[tier] = ranking[tier].flatMap(item => stripItemSources(item, commits, changes));
  }
  return changes;
}

export function takePlacementCard(ranking: Ranking): string[] {
  const previous = ranking.factory?.find(item => item.source?.includes(placedCode));
  if (!previous) return [];
  ranking.factory = ranking.factory.filter(item => item !== previous);
  return previous.details ? [previous.details] : [];
}

export function addPlacementCard(ranking: Ranking, changes: string[]) {
  if (changes.length === 0) return;
  ranking.factory.push(factoryItem(placedCode, 'The script adjusted the review items',
    'The script corrected or placed items before publishing.', [...new Set(changes)].join('\n')));
}

function comparable(item: Item) {
  const { title, summary, details, source, questions, journeys, links, evidence, unlinkedSources } = item;
  return JSON.stringify([title, summary, details || '', [...source].sort(), questions ?? [], journeys ?? [], links, evidence || '', unlinkedSources ?? []]);
}

function noteChanged(item: Item, fixed: Item) {
  const changes = (['questions', 'journeys', 'links'] as const).flatMap(field => {
    const before = item[field] ?? [];
    const after = fixed[field] ?? [];
    return JSON.stringify(before) === JSON.stringify(after) ? [] : [field];
  });
  return changes.length > 0? `Adjusted ${changes.join(', ')} for ${fixed.title}.` : `Changed ${fixed.title} to satisfy the ranking check.`;
}

const rows = (ranking: Ranking) => groups.flatMap(tier => (Array.isArray(ranking?.[tier]) ? ranking[tier] : [])
  .filter(item => Array.isArray(item?.source)).map(item => ({ tier, item })));

function itemChanges(before: Ranking, after: Ranking): string[] {
  const original = rows(before);
  const placed = rows(after);
  const used = new Set<Item>();
  const changes = placed.flatMap(({ tier, item }) => {
    const match = original.find(row => !used.has(row.item) && row.item.source.some(code => item.source.includes(code)));
    if (!match) return [`Placed ${item.title} in ${tier}.`];
    used.add(match.item);
    const notes = tier === match.tier ? [] : [`Moved ${item.title} from ${match.tier} to ${tier}.`];
    if (comparable(item) !== comparable(match.item)) notes.push(noteChanged(match.item, item));
    return notes;
  });
  changes.push(...original.filter(({ item }) => !used.has(item)).map(({ item }) => `Dropped ${item.title} after the ranking check.`));
  return changes;
}

const array = <T>(value: T[] | undefined): T[] => Array.isArray(value) ? value : [];

export function placementChanges(before: Ranking, after: Ranking): string[] {
  const evidence = new Set(array(after.keyEvidence).map(pick => pick.file));
  return [
    ...itemChanges(before, after),
    ...array(before.leftOff).filter(entry => !after.leftOff?.includes(entry))
      .map(entry => `Dropped invalid left-off entry ${entry?.source ?? '(missing source)'}.`),
    ...array(before.keyEvidence).filter(pick => !evidence.has(pick?.file))
      .map(pick => `Dropped invalid key evidence pick ${pick?.file ?? '(missing file)'}.`),
    ...array(before.notTriedLive).filter(line => !after.notTriedLive.includes(line))
      .map(line => `Dropped invalid Not tried live entry ${line?.feature ?? '(missing feature)'}.`),
  ];
}
