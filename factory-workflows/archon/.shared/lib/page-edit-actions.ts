import { findingSource } from './review-findings.ts';
import { factoryCode, factoryProblems, scriptFactory } from './review-factory.ts';
import { TIERS, type Item, type NotTriedLive, type Ranking, type RequiredItem, type Tier } from './review-inventory.ts';
import { keepableRankedItem, questionOptional, validItemContent, type RankingContext } from './review-package.ts';
import { covers, coveredByList } from './review-ranking-check.ts';
import { validLiveLine } from './review-list.ts';
import { standardQuestion } from './review-questions.ts';
import { decodeType, fillItemFacts, leftOffItem, repairItemLinks } from './review-ranking-fixes.ts';

type Group = Tier | 'factory';
interface LocatedItem { id: string; group: Group; item: Item }
type Editable = Pick<Item, 'title' | 'summary' | 'details' | 'links' | 'questions' | 'evidence'> & { type: string | string[] };
type Fields = { [Key in keyof Editable]?: Editable[Key] | null };
interface Edit {
  action: 'remove' | 'move' | 'replace' | 'add' | 'pick-evidence' | 'live';
  id: string; tier: string; reason: string; item?: Fields | null;
  slug: string; files: string[]; feature: string; tests: string;
}
export interface EditData {
  red: (Item & { id: string })[]; orange: (Item & { id: string })[];
  yellow: (Item & { id: string })[]; factory: (Item & { id: string })[];
  leftOff: { id: string; source: string; reason: string }[];
  notTriedLive: (NotTriedLive & { id: string })[];
}
export interface EditState {
  ranking: Ranking; data: EditData; required: RequiredItem[]; context: RankingContext;
  changedFindings: Map<string, 'tier' | 'content'>; allowEmptyEvidence: boolean;
  liveLines: Map<string, NotTriedLive>;
  editedItems: Map<string, LocatedItem | null>;
}
const groups = [...TIERS, 'factory'] as const;
const isTier = (name: string): name is Tier => TIERS.some(value => value === name);
const sameSources = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const validSlug = (slug: string) => typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

function synthesizedItem(original: Item, ranked: Item[]): boolean {
  if (original.source.some(scriptFactory)) return true;
  return original.source.some(code => code.startsWith('failure:')) &&
    !ranked.some(item => item.source.some(code => original.source.includes(code)));
}

function locate(state: EditState, edit: Edit): LocatedItem | undefined {
  if (state.editedItems.has(edit.id)) return state.editedItems.get(edit.id) ?? undefined;
  for (const group of groups) {
    const original = state.data[group].find(item => item.id === edit.id);
    if (!original) continue;
    const current = groups.flatMap(key => state.ranking[key].map(item => ({ group: key, item })))
      .find(({ item }) => sameSources(item.source, original.source));
    if (current) return { ...current, id: edit.id };
    if (synthesizedItem(original, state.ranking[group])) return { id: edit.id, group, item: original };
  }
  return undefined;
}

function trackFindingEdit(state: EditState, item: Item, change: 'tier' | 'content') {
  for (const code of item.source.filter(findingSource)) {
    if (state.changedFindings.get(code) !== 'content') state.changedFindings.set(code, change);
  }
}

function put(state: EditState, current: LocatedItem, destination?: Group, item?: Item) {
  const group = state.ranking[current.group];
  const index = group.indexOf(current.item);
  if (index >= 0) group.splice(index, 1);
  if (!(item && destination)) {
    state.editedItems.set(current.id, null);
    return;
  }
  if (destination === current.group && index >= 0) group.splice(index, 0, item);
  else state.ranking[destination].push(item);
  state.editedItems.set(current.id, { id: current.id, group: destination, item });
  trackFindingEdit(state, item, item === current.item ? 'tier' : 'content');
}

function unusedSource(state: EditState, source: string) {
  return groups.every(group => state.ranking[group].every(item => !item.source.includes(source)));
}

function losesRequiredCoverage(state: EditState, removed: Item | NotTriedLive): boolean {
  const items = groups.flatMap(group => state.ranking[group]).filter(item => item !== removed);
  const remaining = { ...state.ranking, notTriedLive: state.ranking.notTriedLive.filter(line => line !== removed) };
  return state.required.some(row => row.item.type !== 'Agent decision' && ('type' in removed || row.tier === 'list') &&
    row.item.source.every(source => removed.source.includes(source)) &&
    !items.some(item => covers(item, row)) && !coveredByList(remaining, row));
}

function removeItem(state: EditState, edit: Edit, current: LocatedItem): string | undefined {
  const { source } = current.item;
  const openDispute = state.required.some(row => row.item.type === 'Dispute' && row.item.source.some(code => source.includes(code)));
  if (current.item.type.split(',').some(type => type.trim() === 'Failure') || source.some(code => code.startsWith('failure:')) || openDispute) return 'failures and open disputes must stay';
  if (losesRequiredCoverage(state, current.item)) return 'no other item or line covers a required source';
  for (const code of source.filter(candidate => /^(?:D|DECIDE)-\d+$/.test(candidate))) {
    state.ranking.leftOff?.push({ source: code, reason: edit.reason });
  }
  put(state, current);
  return undefined;
}

function replacement(item: Item, fields?: Fields | null): Item {
  if (!fields || Object.values(fields).every(value => value == null)) return item;
  return { ...item, type: fields.type == null ? item.type : decodeType(fields.type),
    title: fields.title ?? item.title, summary: fields.summary ?? item.summary, details: fields.details ?? item.details,
    links: fields.links ?? item.links, questions: fields.questions ?? item.questions, evidence: fields.evidence ?? item.evidence };
}

function candidateProblem(state: EditState, group: Group, item: Item, needsFile = false): string | undefined {
  const filled = fillItemFacts(item, state.required, group === 'factory');
  if (!validItemContent(filled)) return 'item needs a title, summary and valid type';
  if (group === 'factory') return factoryProblems(filled, state.required, state.context.restingFactory)[0];
  const links = repairItemLinks(filled, state.required, state.context);
  if (needsFile && !links.some(link => !link.target.includes(':'))) return 'new findings need a committed file link';
  return keepableRankedItem(filled, links) ? undefined : 'item has no usable link or source record';
}

function factorySlug(state: EditState, title: string): string {
  const normalized = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const prefix = normalized.slice(0, 61);
  const boundary = prefix.length > 60 ? prefix.lastIndexOf('-') : -1;
  const base = (boundary > 0 ? prefix.slice(0, boundary) : prefix.slice(0, 60)) || 'item';
  let slug = base;
  for (let index = 2; !unusedSource(state, `factory:${slug}`) || scriptFactory(`factory:${slug}`); index++) {
    const suffix = `-${index}`;
    slug = base.slice(0, 60 - suffix.length).replace(/-$/, '') + suffix;
  }
  return slug;
}

function addSource(state: EditState, edit: Edit, title: string): string {
  if (edit.tier !== 'factory') return validSlug(edit.slug) ? `finding:${edit.slug}` : '';
  const slug = validSlug(edit.slug) ? edit.slug : factorySlug(state, title);
  return `factory:${slug}`;
}

function add(state: EditState, edit: Edit): string | undefined {
  const { tier, item: fields } = edit;
  if (!(tier === 'factory' || isTier(tier))) return 'invalid destination';
  if (!fields) return 'an added item needs content';
  const code = addSource(state, edit, fields.title ?? '');
  if (!code) return 'invalid slug';
  if (scriptFactory(code) || !unusedSource(state, code)) return 'reserved or duplicate source';
  const item = replacement({ type: tier === 'factory' ? 'Factory' : 'New finding', title: '', summary: '', links: [], source: [code] }, fields);
  const problem = candidateProblem(state, tier, item, tier !== 'factory');
  if (problem) return problem;
  state.ranking[tier].push(item);
  trackFindingEdit(state, item, 'content');
  return undefined;
}

function promotion(state: EditState, edit: Edit, item: Item): Item | undefined {
  const code = `finding:${edit.slug}`;
  if (!(validSlug(edit.slug) && unusedSource(state, code))) return undefined;
  return { ...item, type: item.type.split(',').map(tag => tag.trim()).filter(tag => tag !== 'Factory').join(', '),
    source: [code, ...item.source.filter(source => !factoryCode(source))] };
}

function move(state: EditState, edit: Edit, current: LocatedItem): string | undefined {
  if (!isTier(edit.tier)) return 'a ranked item cannot move into factory';
  const item = replacement(current.item, edit.item);
  const promotes = current.group === 'factory';
  const moved = promotes ? promotion(state, edit, item) : item;
  if (!moved) return 'factory promotion needs an item and an unused slug';
  const problem = candidateProblem(state, edit.tier, moved, promotes);
  if (problem) return problem;
  put(state, current, edit.tier, moved);
  return undefined;
}

function restoreDecision(state: EditState, edit: Edit): string | undefined {
  const record = state.data.leftOff.find(candidate => candidate.id === edit.id);
  if (!record) return 'unknown decision';
  const entry = state.ranking.leftOff?.find(candidate => candidate.source === record.source);
  const required = entry && leftOffItem(entry, state.required);
  if (!(required && isTier(edit.tier))) return 'decision cannot be restored to that tier';
  const defaultItem = questionOptional(required.item, edit.tier) ? required.item :
    { ...required.item, questions: [standardQuestion(required.item.type)] };
  const item = replacement(defaultItem, edit.item);
  const problem = candidateProblem(state, edit.tier, item);
  if (problem) return problem;
  state.ranking[edit.tier].push(item);
  state.ranking.leftOff = state.ranking.leftOff?.filter(left => left !== entry);
  return undefined;
}

function liveReplacement(edit: Edit, previous?: NotTriedLive): NotTriedLive {
  const fallback = edit.action === 'replace' ? {
    feature: edit.item?.title ?? previous?.feature,
    tests: edit.item?.summary ?? previous?.tests,
  } : {};
  return {
    feature: edit.feature || fallback.feature || '',
    tests: edit.tests || fallback.tests || '',
    source: previous?.source ?? [],
  };
}

function editLive(state: EditState, edit: Edit): string | undefined {
  const previous = state.liveLines.get(edit.id);
  const next = liveReplacement(edit, previous);
  if (edit.action !== 'remove' && !validLiveLine(next, state.context.checklist ?? [])) return 'invalid Not tried live line';
  if (!edit.id && edit.action === 'live') {
    state.ranking.notTriedLive.push(next);
    return undefined;
  }
  if (!previous) return 'unknown live line';
  const index = state.ranking.notTriedLive.indexOf(previous);
  if (index < 0) return 'live line is no longer present';
  if (edit.action === 'remove') {
    if (losesRequiredCoverage(state, previous)) return 'no other item or line covers a required source';
    state.ranking.notTriedLive.splice(index, 1);
    state.liveLines.delete(edit.id);
    return undefined;
  }
  state.ranking.notTriedLive[index] = next;
  state.liveLines.set(edit.id, next);
  return undefined;
}

function editItem(state: EditState, edit: Edit): string | undefined {
  if (edit.action === 'move' && edit.id.startsWith('left-')) return restoreDecision(state, edit);
  const current = locate(state, edit);
  if (!current) return 'unknown item';
  if (current.item.source.some(scriptFactory)) return 'script factory items cannot be edited';
  if (edit.action === 'move') return move(state, edit, current);
  if (edit.action === 'remove') return removeItem(state, edit, current);
  if (edit.action !== 'replace' || !edit.item) return 'invalid edit action';
  const item = replacement(current.item, edit.item);
  const problem = candidateProblem(state, current.group, item);
  if (problem) return problem;
  put(state, current, current.group, item);
  return undefined;
}

function applyEdit(state: EditState, edit: Edit): string | undefined {
  switch (edit.action) {
    case 'add': return add(state, edit);
    case 'live': return editLive(state, edit);
    case 'replace': return edit.id.startsWith('live-') ? editLive(state, edit) : editItem(state, edit);
    case 'remove':
      if (!edit.reason?.trim()) return 'a removal needs a reason';
      return edit.id.startsWith('live-') ? editLive(state, edit) : editItem(state, edit);
    default: return editItem(state, edit);
  }
}

function pickEvidence(state: EditState, files: string[]): void {
  const known = [...new Set(files)].filter(file => state.context.media.includes(file));
  if (files.length > 0 && known.length === 0) return;
  state.ranking.keyEvidence = known.slice(0, 5).map(file => ({ file }));
  state.allowEmptyEvidence = files.length === 0;
}

export function applyEdits(state: EditState, edits: Edit[]): string[] {
  return edits.flatMap((edit, index) => {
    if (edit.action === 'pick-evidence') {
      pickEvidence(state, edit.files);
      return [];
    }
    const reason = applyEdit(state, edit);
    return reason ? [`Skipped ${edit.action} on ${edit.id || edit.slug || 'page'}: ${reason}. (edit ${index + 1})`] : [];
  });
}
