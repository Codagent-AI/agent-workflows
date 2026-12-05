import { type CheckResult, fail, pass } from './check.ts';
import { type Answered, emptyRanking, TIERS, type Ranking, type RequiredItem, type Item, type Tier } from './review-inventory.ts';
import { type LinkContext, resolveTarget } from './review-links.ts';
import { type KeyEvidence, standardQuestion, validQuestion, withoutReviewRound } from './review-questions.ts';
import { isRepeat } from './review-repeats.ts';
import { factoryCode, factoryProblems, factoryType } from './review-factory.ts';
import { liveLine, trimSummary, validLiveLine } from './review-list.ts';
import { bindDisputeQuestions, choiceProblems } from './review-dispute-questions.ts';
import { addPlacementCard, fillTypes, leftOffItem, placementChanges } from './review-ranking-fixes.ts';
export { bindDisputeQuestions } from './review-dispute-questions.ts';
const TYPES = new Set(['Agent decision', 'Risk', 'Failure', 'Dispute', 'Late commit', 'Human check', 'New finding', 'Factory']);
export function validItem(item: Item): boolean {
  return typeof item?.type === 'string' && item.type.split(',').every(type => TYPES.has(type.trim())) &&
    typeof item.title === 'string' && item.title.trim() !== '' && typeof item.summary === 'string' && item.summary.trim() !== '' &&
    (item.details === undefined || typeof item.details === 'string') &&
    Array.isArray(item.links) && item.links.every(link => typeof link?.label === 'string' && Boolean(link.label.trim()) && typeof link.target === 'string') &&
    (item.evidence === undefined || typeof item.evidence === 'string') && Array.isArray(item.source) && item.source.length > 0 && item.source.every(source => typeof source === 'string');
}
const typeAliases: Record<string, string> = { Decision: 'Agent decision', 'Human-only check': 'Human check', 'Human-only testing': 'Human check' };
function normalizeTypes(item: Item): Item {
  if (typeof item?.type !== 'string') return item;
  const types = item.type.split(',').map(value => {
    const type = value.trim();
    return Object.hasOwn(typeAliases, type) ? typeAliases[type] : type;
  });
  return { ...item, type: [...new Set(types)].join(', ') };
}
export const isStepFailure = (source: string) => source.startsWith('failure:');
function entries(ranking: Ranking): { tier: Tier; item: Item }[] {
  return TIERS.flatMap(tier => (Array.isArray(ranking?.[tier]) ? ranking[tier] : []).map(item => ({ tier, item })));
}
function requiredItemProblems(expected: RequiredItem, item: Item, context: RankingContext): string[] {
  if (!item.type.split(',').map(type => type.trim()).includes(expected.item.type)) return [`wrong type for ${expected.item.source.join(', ')}`];
  if (expected.item.type !== 'Late commit') return [];
  const sha = expected.item.source[0];
  const linked = item.links.some(link => link.target.startsWith('commit:') &&
    (context.links ? 'href' in resolveTarget(link.target, context.links) && sha.startsWith(link.target.slice(7)) : link.target === `commit:${sha}`));
  return linked && /\b\d+ files? changed\b/.test([item.summary, item.details].join('\n')) && /(?:^|\n|[.!?]\s+)Tests:\s*\S/.test([item.summary, item.details].join('\n'))
    ? [] : [`late commit ${sha} needs a commit link, shortstat and Tests:`];
}
function coveredByFactory(ranking: Ranking, expected: RequiredItem): boolean {
  return ranking.factory.some(item => expected.item.source.every(source => item.source.includes(source)));
}
function coveredByList(ranking: Ranking, expected: RequiredItem): boolean {
  return expected.tier === 'list' && ranking.notTriedLive.some(line => expected.item.source.every(source => line.source.includes(source)));
}
const leftOffContains = (ranking: Ranking, row: RequiredItem) => (ranking.leftOff ?? []).some(entry => leftOffItem(entry, [row]));
function covers(item: Item, expected: RequiredItem) {
  return expected.item.source.every(source => item.source.includes(source));
}
function requiredProblems(ranking: Ranking, required: RequiredItem[], context: RankingContext): string[] {
  return required.flatMap(expected => {
    if (coveredByFactory(ranking, expected) || coveredByList(ranking, expected) || leftOffContains(ranking, expected)) return [];
    const found = entries(ranking).find(({ item }) => covers(item, expected));
    const minimum = expected.tier === 'any' || expected.tier === 'list' ? 'yellow' : expected.tier;
    if (!found || (TIERS.indexOf(found.tier) > TIERS.indexOf(minimum) && !isRepeat(found.item, context.answered))) {
      return [`missing or under-ranked ${expected.item.source.join(', ')}`];
    }
    return requiredItemProblems(expected, found.item, context);
  });
}
export interface RankingContext {
  media: string[];
  commands: string[];
  links?: LinkContext;
  journeys: string[];
  commits: string[];
  dismissed: string[];
  answered?: Answered[];
  review?: boolean;
  checklist?: string[];
  allowEmptyEvidence?: boolean;
  restingFactory?: Record<string, string>;
}
const emptyContext: RankingContext = { media: [], commands: [], journeys: [], commits: [], dismissed: [] };
const validPick = (pick: KeyEvidence, context: RankingContext) => context.media.includes(pick?.file);
function validJourney(entry: NonNullable<Item['journeys']>[number]): boolean {
  return typeof entry?.code === 'string' && typeof entry.title === 'string' && typeof entry.commit === 'string';
}
function validCollections(item: Item): boolean {
  const { journeys, questions } = item;
  return (journeys === undefined || (Array.isArray(journeys) && journeys.every(validJourney))) &&
    (questions === undefined || (Array.isArray(questions) && questions.every(validQuestion)));
}
export function questionOptional(item: Item, tier: Tier, review = true): boolean {
  return tier === 'yellow' || (!review && item.type === 'Late commit' && !item.journeys?.length &&
    item.source.every(code => /^[a-f0-9]{40,64}$/.test(code)));
}
function validQuestions(item: Item, tier: Tier, review?: boolean): boolean {
  const questions = item.questions ?? [];
  if (questions.length === 0) return !item.journeys?.length && questionOptional(item, tier, review);
  if (!questions.every(validQuestion)) return false;
  const retest = questions.some(question => question.options.some(option => option.id === 'retest'));
  return retest === Boolean(item.journeys?.length);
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
const linklessFinding = (item: Item) => Boolean(item.basis) && item.source.some(code => code.startsWith('finding:'));
function failureProblems(item: Item, failures: Set<string>, used: Set<string>): string[] {
  const sources = item.source.filter(isStepFailure);
  if (sources.length === 0) return item.links.length > 0 || linklessFinding(item) ? [] : [`missing links for ${item.title}`];
  const invalid = sources.some(source => !failures.has(source) || used.has(source));
  for (const source of sources) used.add(source);
  return invalid ? [`invalid or duplicate failed step for ${item.title}`] : [];
}
const itemIdentity = (item: Item) => JSON.stringify([...new Set(item.source)].sort());
function questionAndCommandProblems(item: Item, tier: Tier, context: RankingContext): string[] {
  const settled = context.review === false ? withoutReviewRound(item) : item;
  const problems = [];
  if (!(validQuestions(item, tier, context.review) && validQuestions(settled, tier, context.review))) {
    problems.push(`invalid questions for ${item.title}`);
  }
  if (item.evidence && !context.commands.includes(item.evidence)) problems.push(`unknown command evidence ${item.evidence}`);
  return problems;
}
function itemProblems(ranking: Ranking, required: RequiredItem[], context: RankingContext, fallback: boolean): string[] {
  const problems: string[] = [];
  const identities = new Set<string>();
  const used = new Set<string>();
  const failures = new Set(required.flatMap(row => row.item.source.filter(isStepFailure)));
  for (const { tier, item } of entries(ranking)) {
    const shapeProblem = itemShapeProblem(item);
    if (shapeProblem) { problems.push(shapeProblem); continue; }
    if (identities.has(itemIdentity(item))) problems.push(`item appears in two tiers: ${item.title}`);
    if (factoryType(item) || item.source.some(factoryCode)) problems.push(`Factory item in a tier: ${item.title}`);
    problems.push(...questionAndCommandProblems(item, tier, context));
    problems.push(...sourceProblems(item, context), ...linkProblems(item, context), ...failureProblems(item, failures, used));
    identities.add(itemIdentity(item));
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
  problems.push(...requiredProblems(ranking, required, context), ...choiceProblems(ranking, required));
  return problems.length > 0 ? fail(problems) : pass();
}
function insertRequired(placed: Ranking, expected: RequiredItem, context: RankingContext): void {
  if (coveredByFactory(placed, expected) || coveredByList(placed, expected) || leftOffContains(placed, expected)) return;
  const found = entries(placed).find(({ item }) => covers(item, expected));
  if (!found && expected.tier === 'list') { placed.notTriedLive.push(liveLine(expected)); return; }
  const minimum = expected.tier === 'any' || expected.tier === 'list' ? found?.tier ?? 'red' : expected.tier;
  if (!found) {
    placed[minimum].push(repairedItem(expected.item, minimum, context));
    return;
  }
  const tier = TIERS[Math.min(TIERS.indexOf(found.tier), TIERS.indexOf(minimum))];
  placed[found.tier] = placed[found.tier].filter(item => item !== found.item);
  placed[tier].push(repairedItem(addRequiredFacts(found.item, expected, context), tier, context));
}
function addRequiredFacts(candidate: Item, expected: RequiredItem, context: RankingContext): Item {
  const found = expected.item.type === 'Late commit' ? trimSummary(candidate) : candidate;
  const type = [...new Set([...found.type.split(',').map(value => value.trim()), expected.item.type])].join(', ');
  const lacksSize = expected.item.type === 'Late commit' && requiredItemProblems(expected, found, context).length > 0;
  const details = lacksSize ? [found.details, expected.item.title, expected.item.details].filter(Boolean).join('\n\n') : found.details;
  const links = lacksSize ? [...found.links, ...expected.item.links.filter(link =>
    !found.links.some(existing => existing.target === link.target))] : found.links;
  return { ...found, type, details, links };
}
function repairedItem(item: Item, tier: Tier, context: RankingContext): Item {
  const shaped = { ...item, questions: Array.isArray(item.questions) ? item.questions.filter(validQuestion) : [] };
  const normalized = context.review === false ? withoutReviewRound(shaped) : shaped;
  const journeys = (Array.isArray(normalized.journeys) ? normalized.journeys : []).filter(entry =>
    validJourney(entry) && context.journeys.includes(entry.code) && context.commits.includes(entry.commit));
  const questions = normalized.questions.filter(question =>
    journeys.length > 0 || question.options.every(option => option.id !== 'retest'));
  const cleaned = { ...normalized, journeys, questions };
  if (validQuestions(cleaned, tier, context.review)) return cleaned;
  const fallbackQuestion = standardQuestion(context.review === false ? item.type.replace('Late commit', '') : item.type);
  if (journeys.length > 0) fallbackQuestion.options.unshift({ id: 'retest', label: 'Retest' });
  return { ...cleaned, questions: [...questions, fallbackQuestion] };
}
function repairCandidate(item: Item, tier: Tier, context: RankingContext, failures: Set<string>): Item | undefined {
  const candidate = normalizeTypes(item);
  if (!validItem(candidate) || factoryType(candidate) || candidate.source.some(code => context.dismissed.includes(code))) return;
  const source = [...new Set(candidate.source.filter(code => !factoryCode(code) && (!isStepFailure(code) || failures.has(code))))];
  if (source.length === 0) return;
  const links = candidate.links.filter(link => !context.links || 'href' in resolveTarget(link.target, context.links));
  if (links.length === 0 && !source.some(isStepFailure) && !linklessFinding({ ...candidate, source })) return;
  const evidence = context.commands.includes(candidate.evidence ?? '') ? candidate.evidence : '';
  return repairedItem({ ...candidate, source, links, evidence }, tier, context);
}
function mergeFailureConcerns(placed: Ranking, candidate: Item, tier: Tier): void {
  const codes = candidate.source.filter(isStepFailure);
  const related = entries(placed).filter(({ item }) => codes.some(code => item.source.includes(code)));
  const highest = TIERS[Math.min(TIERS.indexOf(tier), ...related.map(entry => TIERS.indexOf(entry.tier)))];
  for (const entry of related) placed[entry.tier] = placed[entry.tier].filter(item => item !== entry.item);
  const group = [...related.map(entry => entry.item), candidate];
  const head = group[0];
  placed[highest].push({ ...head,
    type: [...new Set(group.flatMap(item => item.type.split(',').map(type => type.trim())))].join(', '),
    source: [...new Set(group.flatMap(item => item.source))],
    unlinkedSources: [...new Set(group.flatMap(item => item.unlinkedSources ?? []))],
    details: [...new Set([head.details, ...group.slice(1).flatMap(item => [item.summary, item.details])].filter(Boolean))].join('\n\n'),
    links: [...new Map(group.flatMap(item => item.links).map(link => [link.target, link])).values()],
    questions: [...new Map(group.flatMap(item => item.questions ?? []).map(question => [JSON.stringify(question), question])).values()],
    journeys: group.flatMap(item => item.journeys ?? []),
    evidence: group.find(item => item.evidence)?.evidence,
  });
}
function placeCandidates(placed: Ranking, ranking: Ranking, required: RequiredItem[], context: RankingContext): void {
  const identities = new Set<string>();
  const failures = new Set(required.flatMap(row => row.item.source.filter(isStepFailure)));
  for (const { tier, item } of entries(ranking)) {
    const candidate = repairCandidate(item, tier, context, failures);
    if (!candidate || identities.has(itemIdentity(candidate))) continue;
    if (candidate.source.some(isStepFailure)) mergeFailureConcerns(placed, candidate, tier);
    else placed[tier].push(candidate);
    identities.add(itemIdentity(candidate));
  }
}
function attachUnavailableSources(placed: Ranking, required: RequiredItem[], context: RankingContext): void {
  if (!(context.links && required.some(row => row.item.source.includes('failure:archive')))) return;
  for (const { tier, item } of entries(placed)) {
    if (item.source.some(isStepFailure) || item.links.length > 0 || item.type.includes('Late commit')) continue;
    placed[tier] = placed[tier].filter(entry => entry !== item);
    mergeFailureConcerns(placed, { ...item, summary: item.title, details: [item.summary, item.details].filter(Boolean).join('\n\n'),
      source: ['failure:archive', ...item.source], unlinkedSources: item.source, questions: [] }, 'red');
  }
}
function placeFactory(placed: Ranking, factory: Item[], required: RequiredItem[], context: RankingContext) {
  const used = new Set(entries(placed).flatMap(({ item }) => item.source));
  for (const item of factory) {
    if (!(validItem(item) && validCollections(item)) || factoryProblems(item, required, context.restingFactory).length > 0 ||
        linkProblems(item, context).length > 0 || item.source.some(code => used.has(code))) continue;
    placed.factory.push({ ...item, source: [...new Set(item.source)] });
    for (const code of item.source) used.add(code);
  }
}
export function placeRanking(input: Ranking, required: RequiredItem[], context = emptyContext): Ranking {
  const ranking = fillTypes({ ...input }, required);
  const picks = Array.isArray(ranking?.keyEvidence) ? ranking.keyEvidence : [];
  const placed: Ranking = { ...emptyRanking(),
    leftOff: (Array.isArray(ranking.leftOff) ? ranking.leftOff : []).filter(entry => leftOffItem(entry, required)),
    evidence: ranking?.evidence || 'No testing summary was supplied.',
    keyEvidence: picks.filter(pick => validPick(pick, context)).slice(0, 5) };
  const checklist = context.checklist ?? required.filter(row => row.tier === 'list').flatMap(row => row.item.source);
  placed.notTriedLive = (Array.isArray(ranking?.notTriedLive) ? ranking.notTriedLive : []).filter(line => validLiveLine(line, checklist));
  placeCandidates(placed, ranking, required, context);
  placeFactory(placed, Array.isArray(ranking?.factory) ? ranking.factory : [], required, context);
  for (const expected of required) {
    const links = expected.item.links.filter(link => !context.links || 'href' in resolveTarget(link.target, context.links));
    insertRequired(placed, { ...expected, item: { ...expected.item, links } }, context);
  }
  attachUnavailableSources(placed, required, context);
  bindDisputeQuestions(placed, required, true);
  for (const tier of [...TIERS, 'factory'] as const) placed[tier] = placed[tier].map(trimSummary);
  addPlacementCard(placed, placementChanges(ranking, placed));
  const checked = checkRanking(placed, required, context, true);
  if (!checked.ok) throw new Error(`deterministic ranking failed: ${checked.problems}`);
  return placed;
}