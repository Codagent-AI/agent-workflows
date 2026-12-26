import { type LinkContext, resolveTarget } from './review-links.ts';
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

function fillRecordLinks(item: Item, covered: RequiredItem[]): Item['links'] {
  const links = Array.isArray(item.links) ? [...item.links] : [];
  const authored = links.length > 0;
  const targets = new Set(links.map(link => link?.target));
  for (const row of covered) {
    // A stored finding's existing file links are editable evidence.
    if (authored && row.item.type === 'New finding') continue;
    for (const link of row.item.links) {
      if (targets.has(link.target)) continue;
      targets.add(link.target);
      links.push(link);
    }
  }
  return links;
}

export function fillItemFacts(item: Item, required: RequiredItem[], factory = false): Item {
  if (!Array.isArray(item?.source)) return item;
  const { source } = item;
  const covered = coveredRows(source, required);
  const types = [...(factory ? ['Factory'] : []), ...tags(decodeType(item.type)), ...requiredTypes(covered)];
  const late = covered.filter(row => row.item.type === 'Late commit');
  const links = fillRecordLinks(item, covered);
  const { commits: _, ...authored } = item;
  const commits = late.flatMap(row => row.item.commits ?? []);
  return normalizeQuestions({ ...authored, links, type: [...new Set(types)].join(', '), ...(commits.length > 0 && { commits }) });
}

export function validLink(link: Item['links'][number]): boolean {
  return typeof link?.label === 'string' && Boolean(link.label.trim()) &&
    typeof link.target === 'string' && Boolean(link.target.trim());
}

export function keepableLinks(item: Item, context: { links?: LinkContext }): Item['links'] {
  return item.links.flatMap(link => {
    if (typeof link?.target !== 'string' || !link.target.trim()) return [];
    if (context.links && !('href' in resolveTarget(link.target, context.links))) return [];
    return [validLink(link) ? link : { ...link, label: 'Source' }];
  });
}

export function repairItemLinks(item: Item, required: RequiredItem[], context: { links?: LinkContext }): Item['links'] {
  const links = keepableLinks(item, context);
  const surviving = { ...item, links };
  const filled = fillRecordLinks(surviving, coveredRows(item.source, required));
  return [...links, ...keepableLinks({ ...item, links: filled.slice(links.length) }, context)];
}

export function linksForRemainingSources(item: Item, source: string[], required: RequiredItem[]): Item['links'] {
  const kept = coveredRows(source, required);
  const removed = coveredRows(item.source, required).filter(row => !kept.includes(row));
  const removedTargets = new Set(removed.flatMap(row => row.item.links.map(link => link.target)));
  for (const row of kept) for (const link of row.item.links) removedTargets.delete(link.target);
  return item.links.filter(link => !removedTargets.has(link?.target));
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
  const links = linksForRemainingSources(item, source, required).filter(link => !removedCommits.has(link?.target));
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
  ranking.factory.push(factoryItem(placedCode, 'The script left out review items or edits',
    'Some review items or page edits could not be shown or applied.', [...new Set(changes)].join('\n')));
}

export function reportedDrops(placed: Ranking, drops: Map<Item, string>, dismissed: string[]): string[] {
  const covered = new Set([...dismissed, ...groups.flatMap(tier => placed[tier].flatMap(item => item.source)),
    ...placed.notTriedLive.flatMap(line => line.source)]);
  return [...drops].flatMap(([item, reason]) => {
    const sources = Array.isArray(item?.source) ? item.source : [];
    const missingFactoryCode = tags(decodeType(item?.type)).includes('Factory') && !sources.some(factoryCode);
    if (!missingFactoryCode && sources.length > 0 && sources.every(source => covered.has(source))) return [];
    return [`Dropped ${item?.title || 'an untitled item'} because ${reason}.`];
  });
}
