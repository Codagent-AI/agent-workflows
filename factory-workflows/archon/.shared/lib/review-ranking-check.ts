import { type CheckResult, fail, pass } from './check.ts';
import { TIERS, type Ranking, type RequiredItem, type Item, type Tier } from './review-inventory.ts';
import { type LinkContext, resolveTarget } from './review-links.ts';
import { type KeyEvidence, validQuestion, withoutReviewRound } from './review-questions.ts';
import { factoryCode, factoryProblems, factoryType } from './review-factory.ts';
import { validLiveLine } from './review-list.ts';
import { choiceProblems } from './review-dispute-questions.ts';
import { leftOffItem, validLink } from './review-ranking-fixes.ts';
const TYPES = new Set(['Agent decision', 'Risk', 'Failure', 'Dispute', 'Late commit', 'Human check', 'New finding', 'Factory']);
export function validItemContent(item: Item): boolean {
  return typeof item?.type === 'string' && item.type.split(',').every(type => TYPES.has(type.trim())) &&
    typeof item.title === 'string' && item.title.trim() !== '' && typeof item.summary === 'string' && item.summary.trim() !== '' &&
    (item.details === undefined || typeof item.details === 'string') &&
    (item.evidence === undefined || typeof item.evidence === 'string') && Array.isArray(item.source) && item.source.length > 0 && item.source.every(source => typeof source === 'string');
}
export function validItem(item: Item): boolean {
  return validItemContent(item) && Array.isArray(item.links) && item.links.every(validLink);
}
export const isStepFailure = (source: string) => source.startsWith('failure:');
export const requiredFailureCodes = (required: RequiredItem[]) => new Set(required.flatMap(row => row.item.source.filter(isStepFailure)));
export function entries(ranking: Ranking): { tier: Tier; item: Item }[] {
  return TIERS.flatMap(tier => (Array.isArray(ranking?.[tier]) ? ranking[tier] : []).map(item => ({ tier, item })));
}
function requiredItemProblems(expected: RequiredItem, item: Item): string[] {
  const types = item.type.split(',').map(type => type.trim());
  return expected.item.type.split(',').every(type => types.includes(type.trim())) ? [] :
    [`wrong type for ${expected.item.source.join(', ')}`];
}
export function coveredByFactory(ranking: Ranking, expected: RequiredItem): boolean {
  return ranking.factory.some(item => expected.item.source.every(source => item.source.includes(source)));
}
export function coveredByList(ranking: Ranking, expected: RequiredItem): boolean {
  return expected.tier === 'list' && ranking.notTriedLive.some(line => expected.item.source.every(source => line.source.includes(source)));
}
export const leftOffContains = (ranking: Ranking, row: RequiredItem) => (ranking.leftOff ?? []).some(entry => leftOffItem(entry, [row]));
export function covers(item: Item, expected: RequiredItem) {
  return expected.item.source.every(source => item.source.includes(source));
}
function requiredProblems(ranking: Ranking, required: RequiredItem[]): string[] {
  return required.flatMap(expected => {
    if (coveredByFactory(ranking, expected) || coveredByList(ranking, expected) || leftOffContains(ranking, expected)) return [];
    const found = entries(ranking).find(({ item }) => covers(item, expected));
    const minimum = expected.tier === 'any' || expected.tier === 'list' ? 'yellow' : expected.tier;
    if (!found || TIERS.indexOf(found.tier) > TIERS.indexOf(minimum)) {
      return [`missing or under-ranked ${expected.item.source.join(', ')}`];
    }
    return requiredItemProblems(expected, found.item);
  });
}
export interface RankingContext {
  media: string[];
  commands: string[];
  links?: LinkContext;
  journeys: string[];
  commits: string[];
  dismissed: string[];
  review?: boolean;
  checklist?: string[];
  allowEmptyEvidence?: boolean;
  restingFactory?: Record<string, string>;
}
export const emptyContext: RankingContext = { media: [], commands: [], journeys: [], commits: [], dismissed: [] };
export const validPick = (pick: KeyEvidence, context: RankingContext) => context.media.includes(pick?.file);
export function validJourney(entry: NonNullable<Item['journeys']>[number]): boolean {
  return typeof entry?.code === 'string' && typeof entry.title === 'string' && typeof entry.commit === 'string';
}
export function validCollections(item: Item): boolean {
  const { journeys, questions } = item;
  return (journeys === undefined || (Array.isArray(journeys) && journeys.every(validJourney))) &&
    (questions === undefined || (Array.isArray(questions) && questions.every(validQuestion)));
}
export function questionOptional(item: Item, tier: Tier, review = true): boolean {
  return tier === 'yellow' || (!review && item.type === 'Late commit' && !item.journeys?.length &&
    item.source.every(code => /^[a-f0-9]{40,64}$/.test(code)));
}
export function validQuestions(item: Item, tier: Tier, review?: boolean): boolean {
  const questions = item.questions ?? [];
  if (questions.length === 0) return !item.journeys?.length && questionOptional(item, tier, review);
  if (!questions.every(validQuestion)) return false;
  const offersRetest = questions.some(question => question.options.some(option => option.id === 'retest'));
  return offersRetest === Boolean(item.journeys?.length);
}
function sourceProblems(item: Item, context: RankingContext): string[] {
  const rejected = item.source.filter(source => context.dismissed.includes(source));
  const journeys = (item.journeys ?? []).filter(entry => !(context.journeys.includes(entry.code) && context.commits.includes(entry.commit)));
  return [...rejected.map(source => `dismissed item ${source}`), ...journeys.map(entry => `unknown journey or commit ${entry.code} ${entry.commit}`)];
}
function evidenceProblems(ranking: Ranking, context: RankingContext, fallback: boolean): string[] {
  const picks = ranking.keyEvidence ?? [];
  if (!Array.isArray(picks) || picks.length > 5 || (!(fallback || context.allowEmptyEvidence ) && picks.length === 0 && context.media.length > 0)) {
    return ['invalid key evidence count'];
  }
  return picks.filter(pick => !validPick(pick, context)).map(pick => `invalid key evidence ${pick?.file}`);
}
function itemShapeProblem(item: Item): string | undefined {
  if (!validItem(item)) return 'empty item or unknown type';
  if (item.summary.length > 600) return `summary is too long for ${item.title}`;
  return validCollections(item) ? undefined : `invalid questions or journeys for ${item.title}`;
}
function linkProblems(item: Item, context: RankingContext): string[] {
  if (!context.links) return [];
  return item.links.flatMap(link => {
    const resolved = resolveTarget(link.target, context.links as LinkContext);
    return 'problem' in resolved ? [`${item.title}: ${resolved.problem}`] : [];
  });
}
export const linklessFinding = (item: Item) => Boolean(item.basis) && item.source.some(code => code.startsWith('finding:'));
function failureProblems(item: Item, failures: Set<string>, used: Set<string>): string[] {
  const sources = item.source.filter(isStepFailure);
  if (sources.length === 0) return item.links.length > 0 || linklessFinding(item) ? [] : [`missing links for ${item.title}`];
  const invalid = sources.some(source => !failures.has(source) || used.has(source));
  for (const source of sources) used.add(source);
  return invalid ? [`invalid or duplicate failed step for ${item.title}`] : [];
}
function questionAndCommandProblems(item: Item, tier: Tier, context: RankingContext): string[] {
  const settled = context.review === false ? withoutReviewRound(item) : item;
  const problems = [];
  if (!(validQuestions(item, tier, context.review) && validQuestions(settled, tier, context.review))) {
    problems.push(`invalid questions for ${item.title}`);
  }
  if (item.evidence && !context.commands.includes(item.evidence)) problems.push(`unknown command evidence ${item.evidence}`);
  return problems;
}
function overlappingSources(item: Item, seen: Set<string>): string[] {
  const sources = [...new Set(item.source)].filter(code => !isStepFailure(code));
  const duplicates = sources.filter(code => seen.has(code));
  for (const code of sources) seen.add(code);
  return duplicates;
}
function itemProblems(ranking: Ranking, required: RequiredItem[], context: RankingContext, fallback: boolean): string[] {
  const problems: string[] = [];
  const sources = new Set<string>();
  const used = new Set<string>();
  const failures = requiredFailureCodes(required);
  for (const { tier, item } of entries(ranking)) {
    const shapeProblem = itemShapeProblem(item);
    if (shapeProblem) { problems.push(shapeProblem); continue; }
    problems.push(...overlappingSources(item, sources).map(code => `duplicate ranked source ${code}`));
    if (factoryType(item) || item.source.some(factoryCode)) problems.push(`Factory item in a tier: ${item.title}`);
    problems.push(...questionAndCommandProblems(item, tier, context));
    problems.push(...sourceProblems(item, context), ...linkProblems(item, context), ...failureProblems(item, failures, used));
  }
  return [...problems, ...factoryRankingProblems(ranking, required, context, fallback)];
}
function factoryRankingProblems(ranking: Ranking, required: RequiredItem[], context: RankingContext, fallback: boolean): string[] {
  const problems: string[] = [];
  const rankedSources = new Set(entries(ranking).flatMap(({ item }) => Array.isArray(item?.source) ? item.source : []));
  for (const item of ranking.factory) {
    const problem = itemShapeProblem(item);
    if (problem) { problems.push(problem); continue; }
    problems.push(...factoryProblems(item, required, context.restingFactory, fallback), ...linkProblems(item, context));
    for (const code of item.source) {
      if (rankedSources.has(code)) problems.push(`duplicate factory source ${code}`);
      rankedSources.add(code);
    }
  }
  return problems;
}
function validShape(ranking: Ranking): boolean {
  return Boolean(ranking) && !Object.hasOwn(ranking, 'white') && typeof ranking.evidence === 'string' &&
    ([...TIERS, 'factory', 'notTriedLive'] as const).every(tier => Array.isArray(ranking[tier])) &&
    Array.isArray(ranking.leftOff ?? []);
}
export function checkRanking(ranking: Ranking, required: RequiredItem[], context = emptyContext, fallback = false): CheckResult {
  if (!validShape(ranking)) return fail('ranking shape is invalid');
  const invalid = (ranking.leftOff ?? []).filter(entry => !leftOffItem(entry, required));
  const problems = [...invalid.map(entry => `invalid left-off entry ${entry?.source ?? ''}`), ...itemProblems(ranking, required, context, fallback)];
  if (problems.length > 0) return fail(problems);
  const checklist = context.checklist ?? required.filter(row => row.tier === 'list').flatMap(row => row.item.source);
  for (const line of ranking.notTriedLive) {
    if (!validLiveLine(line, checklist)) problems.push(`invalid Not tried live entry ${line?.feature ?? ''}`);
  }
  problems.push(...evidenceProblems(ranking, context, fallback));
  problems.push(...requiredProblems(ranking, required), ...choiceProblems(ranking, required));
  return problems.length > 0 ? fail(problems) : pass();
}
