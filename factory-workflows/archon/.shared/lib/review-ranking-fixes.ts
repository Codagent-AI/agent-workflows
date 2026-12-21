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

const hasRetest = (item: Item) => Array.isArray(item.questions) && item.questions.some(question =>
  Array.isArray(question?.options) && question.options.some(option => option?.id === 'retest'));

function linkNotes(item: Item, fixed: Item): string[] {
  const notes: string[] = [];
  if (item.links.some(link => !fixed.links.some(kept => kept.target === link?.target))) {
    notes.push(`Removed broken or superseded links from ${fixed.title}.`);
  }
  if (item.links.some(link => !validLink(link) && fixed.links.some(kept => kept.target === link?.target))) {
    notes.push(`Filled a missing link label for ${fixed.title}.`);
  }
  return notes;
}

function noteChanged(item: Item, fixed: Item) {
  const notes = linkNotes(item, fixed);
  if (item.evidence && !fixed.evidence) notes.push(`Cleared evidence for ${fixed.title} because it names no recorded command evidence.`);
  if (hasRetest(item) && !hasRetest(fixed) && !fixed.journeys?.length) {
    notes.push(`Dropped a retest option from ${fixed.title} because it lists no journeys.`);
  }
  return [...notes, ...fieldNotes(item, fixed)];
}

function questionNote(fixed: Item): string {
  const reason = fixed.questions?.some(question => question.source)
    ? 'each spec-change dispute needs a separate question with its allowed choices'
    : 'questions need valid choices supported by the remaining sources and journeys';
  return `Adjusted questions for ${fixed.title} because ${reason}.`;
}

function fieldNotes(item: Item, fixed: Item): string[] {
  const title = fixed.title;
  const changed = (field: keyof Item) => JSON.stringify(item[field] ?? []) !== JSON.stringify(fixed[field] ?? []);
  const notes = [];
  if (changed('summary') && item.summary.length > 400) notes.push(`Moved overflow from the summary of ${title} into its details.`);
  if (changed('questions')) notes.push(questionNote(fixed));
  if (changed('journeys')) notes.push(`Adjusted journeys for ${title} because unrecorded journeys and journeys from detached commits cannot be retested.`);
  if (changed('source')) {
    const removed = item.source.filter(code => !fixed.source.includes(code));
    notes.push(removed.length > 0 ? `Removed overlapping or ineligible sources from ${title}: ${removed.join(', ')}.`
      : `Updated sources for ${title} to combine related records or remove duplicate entries.`);
  }
  return notes;
}

const rows = (ranking: Ranking) => groups.flatMap(tier => (Array.isArray(ranking?.[tier]) ? ranking[tier] : [])
  .filter(item => Array.isArray(item?.source)).map(item => ({ tier, item })));

function mergedNote(item: Item, placed: ReturnType<typeof rows>): string {
  const merged = placed.find(row => item.source.some(code => row.item.source.includes(code)));
  if (!merged) return `Dropped ${item.title} because none of its sources remained in the placed ranking.`;
  return `Merged ${item.title} into ${merged.item.title} because they cover the same source.`;
}

function itemChanges(before: Ranking, after: Ranking, drops: Map<Item, string>): string[] {
  const original = rows(before);
  const placed = rows(after);
  const used = new Set<Item>();
  const changes = placed.flatMap(({ tier, item }) => {
    const match = original.find(row => !(used.has(row.item) || drops.has(row.item)) && row.item.source.some(code =>
      item.source.includes(code) && (tier === 'factory' || row.tier === 'factory' ? factoryCode(code) : true)));
    if (!match) return [`Placed ${item.title} in ${tier}.`];
    used.add(match.item);
    const notes = tier === match.tier ? [] : [`Moved ${item.title} from ${match.tier} to ${tier}.`];
    if (comparable(item) !== comparable(match.item)) notes.push(...noteChanged(match.item, item));
    return notes;
  });
  for (const [item, reason] of drops) changes.push(`Dropped ${item?.title || 'an untitled item'} because ${reason}.`);
  changes.push(...original.filter(({ item }) => !(used.has(item) || drops.has(item))).map(({ item }) => mergedNote(item, placed)));
  return changes;
}

const array = <T>(value: T[] | undefined): T[] => Array.isArray(value) ? value : [];

function leftOffReason(entry: NonNullable<Ranking['leftOff']>[number], required: RequiredItem[]): string {
  const source = entry?.source || '(missing source)';
  const decision = required.some(row => row.item.type === 'Agent decision' && row.item.source.includes(source));
  const reason = decision ? 'it gives no reason for omitting the decision' : 'only an open agent decision can be left off';
  return `Dropped invalid left-off entry ${source} because ${reason}.`;
}

export function placementChanges(before: Ranking, after: Ranking, options: { drops: Map<Item, string>; required: RequiredItem[] }): string[] {
  const evidence = new Set(array(after.keyEvidence).map(pick => pick.file));
  return [
    ...itemChanges(before, after, options.drops),
    ...array(before.leftOff).filter(entry => !after.leftOff?.includes(entry))
      .map(entry => leftOffReason(entry, options.required)),
    ...array(before.keyEvidence).filter(pick => !evidence.has(pick?.file))
      .map(pick => `Dropped invalid key evidence pick ${pick?.file ?? '(missing file)'}.`),
    ...array(before.notTriedLive).filter(line => !after.notTriedLive.includes(line))
      .map(line => `Dropped invalid Not tried live entry ${line?.feature ?? '(missing feature)'}.`),
  ];
}
