// Inventory comes from source files and git, independently of the ranking agent.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { type Exec, output } from './exec.ts';
import { tableBlocks, rawCells, isSeparatorRow } from './checklist.ts';
import { readText, readJson, type StepResult } from './run-files.ts';
import { asksNoWork, disputeQuestion, type KeyEvidence, type LateJourney, type Question, standardQuestion } from './review-questions.ts';
import { baseRevisions, commitParents, pendingReviewRound, reviewedCommits, reviewRevisions } from './review-revisions.ts';
import { reviewMedia } from './review-media.ts';
import type { LinkContext, TargetLink } from './review-links.ts';
import { type PageEntry, readPages, sharedSources } from './review-pages.ts';
import { answersPath, type Choice } from './review-round.ts';
import { citesExistingTest, passedFinalizeChecks } from './review-ci.ts';
import { factorySourcesShown } from './review-factory.ts';
import type { CiResult } from './ci.ts';
export const TIERS = ['red', 'orange', 'yellow'] as const;
export type Tier = typeof TIERS[number];
export interface Item { type: string; title: string; summary: string; details?: string; links: TargetLink[]; evidence?: string; failLine?: string; source: string[]; unlinkedSources?: string[]; questions?: Question[]; journeys?: LateJourney[]; specChange?: boolean;
  /** The source of an earlier answered item the ranker matched this one to, and the answer that item got. */
  repeats?: string; answered?: Omit<Answered, 'source'>; }
/** A source an earlier page asked about whose latest answer asked for no work. */
export interface Answered { source: string; round: number; answer: string; issue?: string }
export interface NotTriedLive { feature: string; tests: string; source: string[] }
export interface Ranking { factory: Item[]; notTriedLive: NotTriedLive[]; red: Item[]; orange: Item[]; yellow: Item[]; evidence: string; keyEvidence?: KeyEvidence[]; }
export interface RequiredItem { tier: Tier | 'list' | 'any'; item: Item; tests?: string; }
export interface Inventory { accepted_head: string; later_commits: Item[]; required: RequiredItem[]; context: { media: string[]; commands: string[]; links: LinkContext; journeys: string[]; commits: string[]; dismissed: string[]; checklist: string[]; restingFactory: Record<string, string>; answered: Answered[] }; }
export interface InventoryInput { exec: Exec; dir: string; changeFolder: string; }
export const emptyRanking = (): Ranking => ({ red: [], orange: [], yellow: [], factory: [], notTriedLive: [], evidence: '' });
export function humanChecks(folder: string) {
  const plan = readText(join(folder, 'test-plan.md'));
  const section = /^## Human-Only Testing[^\S\n]*\n([\s\S]*?)(?=^## (?!#)|(?![\s\S]))/mi.exec(plan)?.[1] ?? '';
  return [...section.matchAll(/^### ((?:HUMAN|HT)-\d+):\s*(.+)$/gm)].map(([, code, title]) => ({ code, title }));
}
function checklistItems(input: InventoryInput) {
  const path = `${input.changeFolder}/checklist.md`;
  const text = readText(path);
  const table = tableBlocks(text).find(block => rawCells(block.header).includes('Status'));
  if (!table) throw new Error('checklist with Status column is missing');
  const columns = rawCells(table.header);
  const finalize = readJson<Partial<CiResult>>(join(input.dir, 'ci/latest.json'), {});
  const steps = readJson<Record<string, StepResult>>(join(input.dir, 'step-results.json'), {});
  const checked = steps.finalize?.ok && passedFinalizeChecks(input.exec, finalize);
  const rows = table.rows.filter(row => !isSeparatorRow(row));
  const items: RequiredItem[] = rows.flatMap(row => {
    const cells = rawCells(row);
    const cell = (name: string) => cells[columns.indexOf(name)];
    const status = cell('Status');
    if (status === 'verified') return [];
    const failed = status === 'failed';
    const evidence = cell('Evidence');
    const ciEvidence = status === 'not verified' && checked && citesExistingTest(input.exec, evidence);
    const line = text.split('\n').indexOf(row) + 1;
    return [{ tier: ciEvidence ? 'list' as const : 'red' as const, tests: evidence, item: {
      type: failed ? 'Failure' : 'Risk', title: cell('Behavior'),
      summary: failed ? 'This failed in acceptance.' : 'Acceptance did not verify this.',
      links: [{ label: 'The checklist row', target: `${path}#L${line}` }], source: [cell('ID')],
    } }];
  });
  return { items, codes: rows.map(row => rawCells(row)[columns.indexOf('ID')]) };
}
// A spec-change dispute needs an answer, so it is at least orange. The ranking raises it to red only when the gap should block the merge.
function logTier(kind: string, title: string, specChange: boolean): Tier {
  if (specChange) return 'orange';
  if (kind === 'decision' || title.startsWith('PR comment')) return 'yellow';
  return 'orange';
}
function logItem(kind: 'decision' | 'dispute', code: string, title: string, body: string): RequiredItem {
  const decision = kind === 'decision';
  const specChange = !decision && /\bspec-change\b/i.test(body);
  const edit = /^[- ]*(?:Spec edit|Edit): (.+)$/mi.exec(body)?.[1] ?? '';
  return { tier: logTier(kind, title, specChange), item: {
    type: decision ? 'Agent decision' : 'Dispute', specChange, title,
    questions: specChange ? [disputeQuestion(edit)] : undefined,
    summary: decision ? 'An agent decided this on its own. It is still open.' : 'This dispute is still open.',
    links: [{ label: decision ? 'How the agent decided' : 'What was disputed', target: `log:${code}` }], source: [code],
  } };
}
function logItems(folder: string, kind: 'decision' | 'dispute'): RequiredItem[] {
  const text = readText(join(folder, `${kind}-log.md`));
  const pattern = kind === 'decision' ? /^(?:DECIDE|D)-\d+$/ : /^(?:DISPUTE|DP)-\d+$/;
  const blocks = text.matchAll(/^## ([\w-]+): (.*)(?:\n([\s\S]*?))?(?=^## |$(?![\s\S]))/gm);
  return [...blocks].flatMap(([, code, title, body = '']) => {
    if (!pattern.test(code) || /^\s*(?:[-*] )?Settled in review round /mi.test(body)) return [];
    return [logItem(kind, code, title, body)];
  });
}

const failures: Record<string, [string, string]> = {
  acceptance: ["Acceptance didn't end ready", 'Review what remains untested before merging.'],
  archive: ['The archive did not pass', 'Repair the archive before merging.'],
  finalize: ['Finalize did not pass', 'Resolve the final checks before merging.'],
  retest: ['The retest did not pass', 'Review the behavior the retest could not verify.'],
  'merge-base': ['Merging in the base branch needs a person', 'Merge the current base before proceeding.'],
  'follow-up': ['An issue could not be filed', 'Review the issue that still needs to be filed.'],
  'address-feedback': ['Addressing the feedback was blocked', 'Review which feedback still needs action.'],
  'check-response': ['The response to the feedback failed its check', 'Correct the rejected responses.'],
  description: ['The pull request description was not updated', 'Retry updating the pull request description.'],
};

function acceptanceFailureLine(result: StepResult, title: string): string {
  const { round } = result;
  if (result.push) return `Acceptance stopped${round ? ` after round ${round}` : ''} because the push failed.`;
  return round ? `${title} after ${round} rounds.` : `${title}.`;
}

function failureLine(step: string, result: StepResult, title: string): string {
  if (step === 'acceptance') return acceptanceFailureLine(result, title);
  if (step === 'finalize') {
    const checks = result.failedChecks?.join(', ');
    if (checks) return `Finalize did not pass. The following checks must pass before merging: ${checks}.`;
  }
  return `${title}.`;
}

export function stepFailures(dir: string): Item[] {
  const results = readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {});
  const failed = { ok: false, problems: '', remaining: '' };
  if (readText(join(dir, 'acceptance-preparation-status.txt')).trim() === 'ACCEPTANCE_FAILED') results.acceptance ??= failed;
  return Object.entries(failures).flatMap(([step, [title, summary]]) => {
    const result = results[step];
    if (!result || result.ok) return [];
    return [{ type: 'Failure', title, summary, failLine: failureLine(step, result, title),
      links: [], source: [`failure:${step}`], questions: [standardQuestion('Failure')] }];
  });
}

export function failureTier(source: string): 'any' | Tier {
  if (source === 'failure:acceptance') return 'any';
  return ['failure:follow-up', 'failure:description'].includes(source) ? 'orange' : 'red';
}

export function acceptedHead(input: InventoryInput): string {
  const saved = readText(join(input.dir, 'review/accepted-head.txt')).trim();
  if (saved) return saved;
  const ready = /^READY\s+([a-f0-9]+)\s*$/m.exec(readText(join(input.dir, 'acceptance-round-status.txt')))?.[1];
  const tested = readText(join(input.dir, 'acceptance-tested-revision.txt')).trim().split('\n').at(-1);
  const pr = readJson<{ head_revision?: string; opened_head_revision?: string }>(join(input.dir, 'pull-request.json'), {});
  const sha = ready || tested || pr.opened_head_revision || pr.head_revision;
  if (!sha || output(input.exec, 'git', ['rev-parse', '--verify', `${sha}^{commit}`]) === undefined) throw new Error('accepted revision is missing or invalid');
  return sha;
}
/** The branch's own commits after start that change more than openspec/, as late commit items. */
export function branchCommits(input: InventoryInput, start: string, skip = new Set<string>()): Item[] {
  return reviewRevisions(input.exec, input.dir, start, 'HEAD').filter(sha => !skip.has(sha)).flatMap(sha => lateCommit(input.exec, sha));
}
export function laterCommits(input: InventoryInput, start: string): Item[] {
  return branchCommits(input, start, new Set([...readJson<string[]>(join(input.dir, 'review/retested-commits.json'), []), ...reviewedCommits(input.dir)]));
}
function lateCommit(exec: Exec, sha: string): Item[] {
    const parents = commitParents(exec, sha);
    const flags = parents.length > 1 ? ['--remerge-diff'] : [];
    const files = parents.length > 1 ? output(exec, 'git', ['show', ...flags, '--format=', '--name-only', sha]) : output(exec, 'git', ['diff-tree', '--root', '--first-parent', '-m', '--no-commit-id', '--name-only', '-r', sha]);
    if (files === undefined) throw new Error(`could not inspect ${sha}`);
    if (files.split('\n').filter(Boolean).every(file => file.startsWith('openspec/'))) return [];
    const size = output(exec, 'git', ['show', ...flags, '--format=', '--shortstat', sha]) ?? '';
    return [{ type: 'Late commit', title: output(exec, 'git', ['show', '-s', '--format=%s', sha]) || 'Changes after acceptance', summary: 'This change landed after acceptance and still needs review.', details: `${size}\nTests: none named.`, links: [{ label: 'Commit after acceptance', target: `commit:${sha}` }], source: [sha] }];
}
type ResponseStatus = { item: string; status: string };

function responseRoundFiles(dir: string) {
  return readdirSync(dir).flatMap(file => {
    const match = /^review-response-round-(\d+)\.json$/.exec(file);
    return match ? [{ file, round: Number(match[1]) }] : [];
  }).sort((a, b) => a.round - b.round);
}

function keepsOpen(status: string): boolean {
  return !['fixed', 'no-change', 'unchanged', 'settled'].includes(status);
}

function mergeStatuses(statuses: Map<string, string>, source: string, status: string) {
  const prior = statuses.get(source);
  if (prior === undefined || !keepsOpen(prior)) statuses.set(source, status);
}

function roundStatuses(entries: ResponseStatus[], shared: Map<string, string[]>) {
  const direct = new Map<string, string>();
  for (const { item, status } of entries) mergeStatuses(direct, item, status);
  const inherited = new Map<string, string>();
  for (const [item, status] of direct) {
    for (const source of shared.get(item) ?? []) mergeStatuses(inherited, source, status);
  }
  return [...inherited, ...direct];
}

export function responseStatuses(dir: string): Map<string, string> {
  const statuses = new Map<string, string>();
  const pages = readPages(dir);
  for (const { round, file } of responseRoundFiles(dir)) {
    const entries = readJson<ResponseStatus[]>(join(dir, file), []);
    const page = pages.find(entry => entry.round === round);
    const shared = page ? sharedSources(dir, page) : new Map<string, string[]>();
    for (const [item, status] of roundStatuses(entries, shared)) statuses.set(item, status);
  }
  return statuses;
}

export const printsPath = (dir: string, round: number) => join(dir, 'review', `prints-round-${round}.json`);

function stepProblems(dir: string, step: string | undefined): unknown {
  if (!step) return '';
  return readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {})[step]?.problems ?? '';
}

/** What an item says, with the problems behind a failed step. A later page shows an item answered with no work again only when this changes. */
export function itemPrint(dir: string, item: Item): string {
  const problems = stepProblems(dir, /^failure:(.+)$/.exec(item.source[0] ?? '')?.[1]);
  return JSON.stringify([item.type, item.title, item.summary, item.details ?? '', item.failLine ?? '', problems]);
}

export const itemPrints = (dir: string, items: Item[]) => Object.fromEntries(items.flatMap(item => item.source.map(source => [source, itemPrint(dir, item)])));


/** Each source a page's answers covered, with the choices made for it. */
function sourceChoices(dir: string, page: PageEntry): Map<string, Choice[]> {
  const choices = readJson<{ answers?: Choice[] } | null>(answersPath(dir, page.round), null)?.answers ?? [];
  const shared = sharedSources(dir, page);
  const answered = new Map<string, Choice[]>();
  for (const code of new Set(choices.map(choice => choice.item))) {
    for (const source of shared.get(code) ?? [code]) answered.set(source, choices.filter(choice => choice.item === code));
  }
  return answered;
}

/** Each source a page's answers covered, and whether they asked for no work on it. */
const answeredSources = (dir: string, page: PageEntry) => new Map([...sourceChoices(dir, page)].map(([source, choices]) => [source, asksNoWork(choices)]));

function answeredEntry(source: string, round: number, choices: Choice[]): Answered {
  const issue = choices.find(choice => choice.issue)?.issue;
  const answer = choices.map(choice => choice.label || (choice.option === 'note' ? 'Accepted' : choice.option)).join('; ');
  return { source, round, answer, ...(issue ? { issue } : {}) };
}

/** The sources earlier pages asked about whose latest answer asked for no work, with that answer, for matching a new item to it. */
export function answeredItems(dir: string): Answered[] {
  const answered = new Map<string, Answered>();
  for (const page of readPages(dir)) {
    for (const [source, choices] of sourceChoices(dir, page)) {
      if (source !== 'note' && asksNoWork(choices)) answered.set(source, answeredEntry(source, page.round, choices));
      else answered.delete(source);
    }
  }
  return [...answered.values()];
}

interface AnswerState { rests: boolean; same: boolean; changed: boolean }
/** Each source whose latest answer came from a page that saved its text: whether that answer asked no work, and whether the item, among these items, is the same now or changed. */
function answerStates(dir: string, items: Item[]): Map<string, AnswerState> {
  const now = itemPrints(dir, items);
  const states = new Map<string, AnswerState>();
  for (const page of readPages(dir)) {
    const answers = answeredSources(dir, page);
    for (const source of factorySourcesShown(dir, page.round)) answers.set(source, true);
    const then = readJson<Record<string, string>>(printsPath(dir, page.round), {});
    for (const [source, rests] of answers) {
      if (then[source] === undefined) states.delete(source);
      else states.set(source, { rests, same: then[source] === now[source], changed: now[source] !== undefined && then[source] !== now[source] });
    }
  }
  return states;
}
const sourcesWhere = (states: Map<string, AnswerState>, test: (state: AnswerState) => boolean) =>
  new Set([...states].filter(([, state]) => test(state)).map(([source]) => source));
const rested = (state: AnswerState) => state.rests && state.same;

/** The sources among these items that the latest answer to them asked no work for, and that have not changed since. */
export const restingSources = (dir: string, items: Item[]) => sourcesWhere(answerStates(dir, items), rested);

function dismissedSource(source: string, status: string): boolean {
  if (['no-change', 'unchanged', 'settled'].includes(status)) return true;
  return status === 'fixed' && /^(?:D|DECIDE|DP|DISPUTE)-\d+$/.test(source);
}

export function inventory(input: InventoryInput): Inventory {
  const { exec, dir, changeFolder } = input;
  const head = acceptedHead(input);
  const commits = laterCommits(input, head);
  const statuses = responseStatuses(dir);
  const media = reviewMedia(dir);
  const { items: checklist, codes } = checklistItems(input);
  const legacy = readText(join(changeFolder, 'test-plan.md')).match(/\bAT-\d+\b/g) ?? [];
  const required = [...checklist, ...logItems(changeFolder, 'decision'), ...logItems(changeFolder, 'dispute'),
    ...commits.map(item => ({ tier: 'orange' as const, item })), ...stepFailures(dir).map(item => ({ tier: failureTier(item.source[0]), item }))];
  // Failed rows, step failures and commits still waiting for their review round stay whatever the response says,
  // but not after the person reviewing asked for no work on them and nothing about them changed.
  const kept = new Set([...checklist.filter(row => row.tier === 'red').map(row => row.item.source[0]), ...pendingReviewRound(dir)]);
  // An item that changed since its latest answer shows again, whatever the response to that answer said.
  const states = answerStates(dir, required.map(row => row.item));
  const changed = sourcesWhere(states, state => state.changed);
  const dismissed = [...new Set([...sourcesWhere(states, rested), ...[...statuses]
    .filter(([id, status]) => !(kept.has(id) || changed.has(id) || id.startsWith('failure:')) && dismissedSource(id, status)).map(([id]) => id)])];
  const commands = media.commands.map(command => command.file);
  return { accepted_head: head, later_commits: commits.filter(item => !dismissed.includes(item.source[0])),
    required: required.filter(row => !row.item.source.some(source => dismissed.includes(source))),
    context: { dismissed, checklist: codes, restingFactory: Object.fromEntries(required.filter(row => dismissed.includes(row.item.source[0]) &&
      (['Agent decision', 'Dispute'].includes(row.item.type) || row.item.source[0] === 'failure:acceptance'))
      .map(row => [row.item.source[0], row.item.type])), answered: answeredItems(dir), media: [...media.shots.map(shot => shot.file), ...commands], commands,
      links: { exec, dir, folder: changeFolder, base: '', head: output(exec, 'git', ['rev-parse', 'HEAD']) ?? '', bases: baseRevisions(exec, dir) },
      journeys: [...media.journeys.map(journey => journey.code), ...legacy], commits: commits.map(item => item.source[0]) } };
}
