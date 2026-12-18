import { emptyRanking, TIERS, type Ranking, type RequiredItem, type Item, type Tier } from './review-inventory.ts';
import { resolveTarget } from './review-links.ts';
import { retest, standardQuestion, validQuestion, withoutReviewRound } from './review-questions.ts';
import { factoryCode, factoryProblems, factoryType, representedFactoryType } from './review-factory.ts';
import { liveLine, trimSummary, validLiveLine } from './review-list.ts';
import { bindDisputeQuestions } from './review-dispute-questions.ts';
import { addPlacementCard, fillOwnedFacts, keepableLinks, leftOffItem, linksForRemainingSources, mergeRankedItems, placementChanges, repairItemLinks, unusedRankedSources } from './review-ranking-fixes.ts';
import { checkRanking, coveredByFactory, coveredByList, covers, emptyContext, entries, isStepFailure, leftOffContains, linklessFinding, type RankingContext, validCollections, validItemContent, validJourney, validPick, validQuestions } from './review-ranking-check.ts';

export { checkRanking, isStepFailure, questionOptional, validItem, validItemContent, type RankingContext } from './review-ranking-check.ts';
export { bindDisputeQuestions };

function insertRequired(placed: Ranking, expected: RequiredItem, context: RankingContext): void {
  if (coveredByFactory(placed, expected) || coveredByList(placed, expected) || leftOffContains(placed, expected)) return;
  const found = entries(placed).find(({ item }) => covers(item, expected));
  if (!found && expected.tier === 'list') { placed.notTriedLive.push(liveLine(expected)); return; }
  const minimum = expected.tier === 'any' || expected.tier === 'list' ? found?.tier ?? 'red' : expected.tier;
  if (!found) {
    const related = entries(placed).filter(({ item }) => expected.item.source.some(code => item.source.includes(code)));
    mergeConcerns(placed, expected.item, { tier: minimum, related, context });
    return;
  }
  const tier = TIERS[Math.min(TIERS.indexOf(found.tier), TIERS.indexOf(minimum))];
  placed[found.tier] = placed[found.tier].filter(item => item !== found.item);
  placed[tier].push(repairedItem(found.item, tier, context));
}
function repairedItem(item: Item, tier: Tier, context: RankingContext): Item {
  const shaped = { ...item, questions: Array.isArray(item.questions) ? item.questions.filter(validQuestion) : [] };
  const normalized = context.review === false ? withoutReviewRound(shaped) : shaped;
  const journeys = (Array.isArray(normalized.journeys) ? normalized.journeys : []).filter(entry =>
    validJourney(entry) && context.journeys.includes(entry.code) && context.commits.includes(entry.commit));
  const questions = journeys.length > 0 ? normalized.questions : normalized.questions.map(question =>
    ({ ...question, options: question.options.filter(option => option.id !== 'retest') })).filter(validQuestion);
  const cleaned = { ...normalized, ...(item.journeys !== undefined && { journeys }),
    ...(item.questions !== undefined && { questions }) };
  if (validQuestions(cleaned, tier, context.review)) return cleaned;
  const fallbackQuestion = standardQuestion(context.review === false ? item.type.replace('Late commit', '') : item.type);
  if (journeys.length > 0) fallbackQuestion.options.unshift(retest);
  return { ...cleaned, questions: [...questions, fallbackQuestion] };
}
export function keepableRankedItem(item: Item, links: Item['links']): boolean {
  return validItemContent(item) && !factoryType(item) && (links.length > 0 || item.source.some(isStepFailure) || linklessFinding(item));
}
function repairCandidate(item: Item, tier: Tier, context: RankingContext, sources: {
  failures: Set<string>; used: Set<string>; required: RequiredItem[];
}): Item | string {
  if (!validItemContent(item)) return 'its title, summary, type or source is invalid';
  const dismissed = item.source.find(code => context.dismissed.includes(code));
  if (dismissed) return `source ${dismissed} was already settled`;
  if (factoryType(item)) return 'a factory item belongs in the factory section';
  const candidate = unusedRankedSources(item, sources.used, sources.required);
  if (!candidate) return 'all of its sources are covered by earlier items';
  const source = [...new Set(candidate.source.filter(code => !factoryCode(code) && (!isStepFailure(code) || sources.failures.has(code))))];
  if (source.length === 0) return 'none of its sources are eligible for a ranked item';
  const repaired = { ...candidate, source };
  const links = repairItemLinks(repaired, sources.required, context);
  if (!keepableRankedItem(repaired, links)) return 'the item had no usable link or source record to link to';
  const evidence = candidate.evidence && !context.commands.includes(candidate.evidence) ? '' : candidate.evidence;
  return repairedItem({ ...repaired, links, evidence }, tier, context);
}
function mergeConcerns(placed: Ranking, candidate: Item, options: {
  tier: Tier; related: ReturnType<typeof entries>; context: RankingContext;
}): void {
  const { tier, related, context } = options;
  const concerns = [...related, { tier, item: candidate }].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
  for (const entry of related) placed[entry.tier] = placed[entry.tier].filter(item => item !== entry.item);
  const merged = related.length > 0 ? mergeRankedItems(concerns.map(entry => entry.item)) : candidate;
  const highest = concerns[0].tier;
  placed[highest].push(repairedItem(merged, highest, context));
}
function mergeFailureConcerns(placed: Ranking, candidate: Item, tier: Tier, context: RankingContext): void {
  const codes = candidate.source.filter(isStepFailure);
  const related = entries(placed).filter(({ item }) => codes.some(code => item.source.includes(code)));
  mergeConcerns(placed, candidate, { tier, related, context });
}
function placeCandidates(placed: Ranking, ranking: Ranking, options: PlacementOptions): void {
  const { required, context, drops } = options;
  const used = new Set<string>();
  const failures = new Set(required.flatMap(row => row.item.source.filter(isStepFailure)));
  for (const { tier, item } of entries(ranking)) {
    const candidate = repairCandidate(item, tier, context, { failures, used, required });
    if (typeof candidate === 'string') { drops.set(item, candidate); continue; }
    if (candidate.source.some(isStepFailure)) mergeFailureConcerns(placed, candidate, tier, context);
    else placed[tier].push(candidate);
    for (const code of candidate.source) used.add(code);
  }
}
function attachUnavailableSources(placed: Ranking, required: RequiredItem[], context: RankingContext): void {
  if (!(context.links && required.some(row => row.item.source.includes('failure:archive')))) return;
  for (const { tier, item } of entries(placed)) {
    if (item.source.some(isStepFailure) || item.links.length > 0 || item.type.includes('Late commit')) continue;
    placed[tier] = placed[tier].filter(entry => entry !== item);
    mergeFailureConcerns(placed, { ...item, summary: item.title, details: [item.summary, item.details].filter(Boolean).join('\n\n'),
      source: ['failure:archive', ...item.source], unlinkedSources: item.source, questions: [] }, 'red', context);
  }
}
function trimFactory(item: Item, grouped: RequiredItem[], required: RequiredItem[], resting: Record<string, string>): Item {
  const partial = new Set(grouped.filter(row => !covers(item, row)).flatMap(row => row.item.source));
  const source = item.source.filter(code => factoryCode(code) || !partial.has(code));
  if (source.length === item.source.length) return item;
  const types = source.filter(code => !factoryCode(code)).map(code => representedFactoryType(code, required, resting));
  return { ...item, source, links: linksForRemainingSources(item, source, required), type: [...new Set(['Factory', ...types.filter(Boolean)])].join(', ') };
}
interface PlacementOptions { required: RequiredItem[]; context: RankingContext; drops: Map<Item, string> }
function factoryDropReason(item: Item, options: PlacementOptions, used: Set<string>): string | undefined {
  if (!validItemContent(item)) return 'its title, summary, type or source is invalid';
  const [factoryProblem] = factoryProblems(item, options.required, options.context.restingFactory);
  if (factoryProblem) return factoryProblem;
  if (!validCollections(item)) return 'its question or journey data is invalid';
  const duplicate = item.source.find(code => used.has(code));
  return duplicate ? `source ${duplicate} is already covered by another item` : undefined;
}
function placeFactory(placed: Ranking, factory: Item[], options: PlacementOptions) {
  const { required, context, drops } = options;
  const grouped = required.filter(row => row.item.source.length > 1);
  const used = new Set(entries(placed).flatMap(({ item }) => item.source));
  for (const candidate of factory) {
    const item = validItemContent(candidate) ? trimFactory(candidate, grouped, required, context.restingFactory ?? {}) : candidate;
    const reason = factoryDropReason(item, options, used);
    if (reason) { drops.set(candidate, reason); continue; }
    placed.factory.push({ ...item, links: keepableLinks(item, context), source: [...new Set(item.source)] });
    for (const code of item.source) used.add(code);
  }
}
export function placeRanking(input: Ranking, required: RequiredItem[], context = emptyContext): Ranking {
  const ranking = fillOwnedFacts({ ...input }, required);
  const picks = Array.isArray(ranking?.keyEvidence) ? ranking.keyEvidence : [];
  const placed: Ranking = { ...emptyRanking(),
    leftOff: (Array.isArray(ranking.leftOff) ? ranking.leftOff : []).filter(entry => leftOffItem(entry, required)),
    evidence: ranking?.evidence || 'No testing summary was supplied.',
    keyEvidence: picks.filter(pick => validPick(pick, context)).slice(0, 5) };
  const checklist = context.checklist ?? required.filter(row => row.tier === 'list').flatMap(row => row.item.source);
  placed.notTriedLive = (Array.isArray(ranking?.notTriedLive) ? ranking.notTriedLive : []).filter(line => validLiveLine(line, checklist));
  const drops = new Map<Item, string>();
  const options = { required, context, drops };
  placeCandidates(placed, ranking, options);
  placeFactory(placed, Array.isArray(ranking?.factory) ? ranking.factory : [], options);
  for (const expected of required) {
    const links = expected.item.links.filter(link => !context.links || 'href' in resolveTarget(link.target, context.links));
    insertRequired(placed, { ...expected, item: { ...expected.item, links } }, context);
  }
  attachUnavailableSources(placed, required, context);
  const linkableRequired = required.map(row => ({ ...row, item: { ...row.item, links: keepableLinks(row.item, context) } }));
  fillOwnedFacts(placed, linkableRequired);
  bindDisputeQuestions(placed, required, true);
  for (const tier of [...TIERS, 'factory'] as const) placed[tier] = placed[tier].map(trimSummary);
  addPlacementCard(placed, placementChanges(ranking, placed, { drops, required }));
  const checked = checkRanking(placed, required, context, true);
  if (!checked.ok) throw new Error(`deterministic ranking failed: ${checked.problems}`);
  return placed;
}
