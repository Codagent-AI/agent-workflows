import { factoryCode, factoryItem } from './review-factory.ts';
import { TIERS, type Item, type Ranking, type RequiredItem } from './review-inventory.ts';
import { questionsForRemainingSources } from './review-dispute-questions.ts';
import { normalizeQuestions, validQuestion } from './review-questions.ts';

export function decodeType(type: string | string[]): string {
  if (typeof type === 'string') return type;
  return Array.isArray(type) ? type.join(', ') : '';
}

export function decodeRanking(result: string): Ranking {
  const ranking = JSON.parse(result) as Ranking;
  for (const tier of groups) {
    if (Array.isArray(ranking?.[tier])) ranking[tier] = ranking[tier].map(item => item && ({ ...item, type: decodeType(item.type) }));
  }
  return ranking;
}

const groups = [...TIERS, 'factory'] as const;
export const placedCode = 'factory:placed';

export function leftOffItem(entry: { source: string; reason: string }, required: RequiredItem[]) {
  return typeof entry?.reason === 'string' && entry.reason.trim()
    ? required.find(row => row.item.type === 'Agent decision' && row.item.source.includes(entry.source)) : undefined;
}

const tags = (type: string) => type.split(',').map(tag => tag.trim()).filter(Boolean);
const coveredRows = (source: string[], required: RequiredItem[]) => required.filter(row => row.item.source.every(code => source.includes(code)));
const requiredTypes = (covered: RequiredItem[]) => covered.flatMap(row => tags(row.item.type));

export function fillItemFacts(item: Item, required: RequiredItem[], factory = false): Item {
  if (!Array.isArray(item?.source)) return item;
  const { source } = item;
  const covered = coveredRows(source, required);
  const types = [...(factory ? ['Factory'] : []), ...tags(decodeType(item.type)), ...requiredTypes(covered)];
  const late = covered.filter(row => row.item.type === 'Late commit');
  const links = Array.isArray(item.links) && late.length > 0 ? [...new Map(
    [...item.links, ...late.flatMap(row => row.item.links)].map(link => [link?.target, link]),
  ).values()] : item.links;
  const { commits: _, ...authored } = item;
  const commits = late.flatMap(row => row.item.commits ?? []);
  return normalizeQuestions({ ...authored, links, type: [...new Set(types)].join(', '), ...(commits.length > 0 && { commits }) });
}

export function mergeRankedItems(items: Item[]): Item {
  const [head, ...rest] = items;
  return { ...head,
    type: [...new Set(items.flatMap(item => tags(item.type)))].join(', '),
    source: [...new Set(items.flatMap(item => item.source))],
    unlinkedSources: [...new Set(items.flatMap(item => item.unlinkedSources ?? []))],
    details: [...new Set([head.details, ...rest.flatMap(item => [item.title, item.summary, item.details])]
      .filter(part => part && part !== head.title && part !== head.summary))].join('\n\n'),
    links: [...new Map(items.flatMap(item => item.links).map(link => [link.target, link])).values()],
    questions: [...new Map(items.flatMap(item => item.questions ?? []).map(question => [JSON.stringify(question), question])).values()],
    journeys: items.flatMap(item => item.journeys ?? []),
    evidence: items.find(item => item.evidence)?.evidence,
    basis: items.find(item => item.basis)?.basis,
  };
}

const commitOption = new Set(['review-round', 'skip-review', 'retest', 'skip-retest']);

function remainingType(item: Item, required: RequiredItem[], covered: RequiredItem[], hasCommit: boolean): string {
  const former = new Set(requiredTypes(coveredRows(item.source, required)));
  const current = requiredTypes(covered);
  const types = new Set([...tags(item.type).filter(tag => !former.has(tag)), ...current]);
  if (!hasCommit) types.delete('Late commit');
  return [...types].join(', ') || 'New finding';
}

export function unusedRankedSources(item: Item, used: Set<string>, required: RequiredItem[]): Item | undefined {
  const source = item.source.filter(code => code.startsWith('failure:') || !used.has(code));
  if (source.length === 0) return undefined;
  if (source.length === item.source.length) return item;
  const covered = coveredRows(source, required);
  const removedCommits = new Set(item.source.filter(code => !source.includes(code)).map(code => `commit:${code}`));
  const hasCommit = source.some(code => /^[a-f0-9]{40,64}$/i.test(code));
  const links = item.links.filter(link => !removedCommits.has(link.target));
  const questions = questionsForRemainingSources(item, source, required).filter(validQuestion);
  return { ...item, source, type: remainingType(item, required, covered, hasCommit),
    links: links.length > 0 ? links : covered.flatMap(row => row.item.links),
    unlinkedSources: Array.isArray(item.unlinkedSources) ? item.unlinkedSources.filter(code => source.includes(code)) : undefined,
    questions: hasCommit ? questions : questions.map(question => ({ ...question,
      options: question.options.filter(option => !commitOption.has(option.id)),
    })).filter(validQuestion),
    journeys: hasCommit && Array.isArray(item.journeys)
      ? item.journeys.filter(journey => !item.source.includes(journey?.commit) || source.includes(journey.commit)) : [],
    commits: Array.isArray(item.commits) ? item.commits.filter(commit => source.includes(commit?.sha)) : undefined,
  };
}

export function fillOwnedFacts(ranking: Ranking, required: RequiredItem[]): Ranking {
  for (const tier of groups) {
    if (Array.isArray(ranking?.[tier])) ranking[tier] = ranking[tier].map(item => fillItemFacts(item, required, tier === 'factory'));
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
    const match = original.find(row => !used.has(row.item) && row.item.source.some(code =>
      item.source.includes(code) && (tier === 'factory' || row.tier === 'factory' ? factoryCode(code) : true)));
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
