import { factoryCode, scriptFactory } from './review-factory.ts';
import { TIERS, type Item, type NotTriedLive, type Ranking, type RequiredItem, type Tier } from './review-inventory.ts';
import { validItem } from './review-package.ts';
import { leftOffItem } from './review-ranking-fixes.ts';

type Group = Tier | 'factory';
type Fields = Pick<Item, 'type' | 'title' | 'summary' | 'details' | 'links' | 'questions' | 'evidence'>;
interface Edit {
  action: 'remove' | 'move' | 'replace' | 'add' | 'pick-evidence' | 'live';
  id: string; sources: string[]; tier: string; reason: string; item: Fields;
  slug: string; files: string[]; feature: string; tests: string;
}
export interface EditData {
  red: (Item & { id: string })[]; orange: (Item & { id: string })[];
  yellow: (Item & { id: string })[]; factory: (Item & { id: string })[];
  leftOff: { id: string; source: string; reason: string }[];
  notTriedLive: (NotTriedLive & { id: string })[];
}
export interface EditState {
  ranking: Ranking; data: EditData; required: RequiredItem[]; media: string[];
  changedFindings: Set<string>; allowEmptyEvidence: boolean;
  liveLines: Map<string, NotTriedLive>;
}
const groups = [...TIERS, 'factory'] as const;
const isTier = (name: string): name is Tier => TIERS.some(value => value === name);
const sameSources = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const validSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

function synthesizedItem(original: Item, ranked: Item[]): boolean {
  if (original.source.some(scriptFactory)) return true;
  return original.source.some(code => code.startsWith('failure:')) &&
    !ranked.some(item => item.source.some(code => original.source.includes(code)));
}

function locate(state: EditState, edit: Edit) {
  for (const group of groups) {
    const original = state.data[group].find(item => item.id === edit.id);
    if (!(original && sameSources(original.source, edit.sources))) continue;
    const current = groups.flatMap(key => state.ranking[key].map(item => ({ group: key, item })))
      .find(({ item }) => sameSources(item.source, original.source));
    if (current) return current;
    if (synthesizedItem(original, state.ranking[group])) return { group, item: original };
  }
  return undefined;
}

function put(state: EditState, current: { group: Group; item: Item }, destination?: Group, item?: Item) {
  const { ranking } = state;
  const index = ranking[current.group].indexOf(current.item);
  if (index >= 0) ranking[current.group].splice(index, 1, ...(item && destination === current.group ? [item] : []));
  if (item && destination && (index < 0 || destination !== current.group)) ranking[destination].push(item);
}

function unusedSource(state: EditState, source: string) {
  return groups.every(group => state.ranking[group].every(item => !item.source.includes(source)));
}

function removeItem(state: EditState, edit: Edit, current: { group: Group; item: Item }): string | undefined {
  const { source } = current.item;
  const openDispute = state.required.some(row => row.item.type === 'Dispute' && row.item.source.some(code => source.includes(code)));
  if (source.some(code => code.startsWith('failure:')) || openDispute) return 'failures and open disputes must stay';
  for (const code of source.filter(candidate => /^(?:D|DECIDE)-\d+$/.test(candidate))) {
    state.ranking.leftOff?.push({ source: code, reason: edit.reason });
  }
  put(state, current);
  return undefined;
}

function replacement(item: Item, fields: Fields): Item {
  return { ...item, type: fields.type, title: fields.title, summary: fields.summary,
    details: fields.details, links: fields.links, questions: fields.questions, evidence: fields.evidence };
}

function add(state: EditState, edit: Edit): string | undefined {
  if (!(validSlug(edit.slug) && (edit.tier === 'factory' || isTier(edit.tier)))) return 'invalid slug or destination';
  const code = `${edit.tier === 'factory' ? 'factory' : 'finding'}:${edit.slug}`;
  if (scriptFactory(code) || !unusedSource(state, code)) return 'reserved or duplicate source';
  const item = replacement({ ...edit.item, source: [code] }, edit.item);
  if (edit.tier === 'factory') {
    state.ranking.factory.push({ ...item, type: 'Factory', questions: [] });
    return undefined;
  }
  if (!(validItem(item) && hasFileLink(item))) return 'new findings need an item and a file link';
  state.ranking[edit.tier].push(item);
  state.changedFindings.add(code);
  return undefined;
}

const hasFileLink = (item: Item) => item.links.some(link => !/[:]/.test(link.target));

function move(state: EditState, edit: Edit, current: { group: Group; item: Item }): string | undefined {
  if (!isTier(edit.tier)) return 'a ranked item cannot move into factory';
  const item = edit.item?.title ? replacement(current.item, edit.item) : current.item;
  if (current.group !== 'factory') {
    put(state, current, edit.tier, item);
    return undefined;
  }
  const code = `finding:${edit.slug}`;
  if (!((edit.item?.title && validSlug(edit.slug) ) && unusedSource(state, code))) return 'factory promotion needs an item and an unused slug';
  const promoted = { ...item, source: [code, ...item.source.filter(source => !factoryCode(source))] };
  if (!(validItem(promoted) && hasFileLink(promoted))) return 'a promoted concern needs a file link';
  state.changedFindings.add(code);
  put(state, current, edit.tier, promoted);
  return undefined;
}

function restoreDecision(state: EditState, edit: Edit): string | undefined {
  const record = state.data.leftOff.find(candidate => candidate.id === edit.id);
  if (!(record && sameSources([record.source], edit.sources))) return 'unknown decision or mismatched sources';
  const entry = state.ranking.leftOff?.find(candidate => candidate.source === record.source);
  const required = entry && leftOffItem(entry, state.required);
  if (!(required && isTier(edit.tier))) return 'decision cannot be restored to that tier';
  const item = edit.item?.title ? replacement(required.item, edit.item) : required.item;
  state.ranking[edit.tier].push(item);
  state.ranking.leftOff = state.ranking.leftOff?.filter(left => left !== entry);
  return undefined;
}

function editLive(state: EditState, edit: Edit): string | undefined {
  if (!edit.id && edit.action === 'live') {
    state.ranking.notTriedLive.push({ feature: edit.feature, tests: edit.tests, source: [] });
    return undefined;
  }
  const previous = state.liveLines.get(edit.id);
  if (!(previous && sameSources(previous.source, edit.sources))) return 'unknown live line or mismatched sources';
  const index = state.ranking.notTriedLive.indexOf(previous);
  if (index < 0) return 'live line is no longer present';
  if (edit.action === 'remove') {
    state.ranking.notTriedLive.splice(index, 1);
    state.liveLines.delete(edit.id);
  } else {
    const next = { feature: edit.feature, tests: edit.tests, source: previous.source };
    state.ranking.notTriedLive[index] = next;
    state.liveLines.set(edit.id, next);
  }
  return undefined;
}

function editItem(state: EditState, edit: Edit): string | undefined {
  if (edit.action === 'move' && edit.id.startsWith('left-')) return restoreDecision(state, edit);
  const current = locate(state, edit);
  if (!current) return 'unknown item or mismatched sources';
  if (current.item.source.some(scriptFactory)) return 'script factory items cannot be edited';
  if (edit.action === 'move') return move(state, edit, current);
  if (edit.action === 'remove') return removeItem(state, edit, current);
  if (edit.action !== 'replace' || !edit.item) return 'invalid edit action';
  const item = replacement(current.item, edit.item);
  if (!validItem(item)) return 'invalid replacement item';
  put(state, current, current.group, item);
  return undefined;
}

function applyEdit(state: EditState, edit: Edit): string | undefined {
  switch (edit.action) {
    case 'add': return add(state, edit);
    case 'pick-evidence':
      state.ranking.keyEvidence = [...new Set(edit.files)].filter(file => state.media.includes(file)).slice(0, 5).map(file => ({ file }));
      state.allowEmptyEvidence = state.ranking.keyEvidence.length === 0;
      return undefined;
    case 'live': return editLive(state, edit);
    case 'remove':
      if (!edit.reason?.trim()) return 'a removal needs a reason';
      return edit.id.startsWith('live-') ? editLive(state, edit) : editItem(state, edit);
    default: return editItem(state, edit);
  }
}

export function applyEdits(state: EditState, edits: Edit[]): string[] {
  return edits.flatMap(edit => {
    const reason = applyEdit(state, edit);
    return reason ? [`Skipped ${edit.action} on ${edit.id || edit.slug || 'page'}: ${reason}.`] : [];
  });
}
