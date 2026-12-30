import { answersPath, type ReviewAnswer, type RoundInput, type SavedAnswer } from './review-answer.ts';
export { answersPath, type Choice, type ReviewAnswer } from './review-answer.ts';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { retainedChangeFolder } from './archive.ts';
import { fileAfterMerge, fileFollowUps } from './review-filing.ts';
import { OPS, type PrView } from './forge.ts';
import type { Tools } from './pull-request.ts';
import { choiceKind, description, type PageEntry, type PageItem, pagesPath, publishedItems, publishedOption, readPages, sentBlock, updateDescription, viewNumber } from './review-pages.ts';
import { descriptionLinks, forgeBase } from './review-links.ts';
import { readJson, readText, type StepResult, writeJson, writeText } from './run-files.ts';

import { asksForWork, noWorkReason } from './review-send.ts';
import type { Choice } from './review-answer.ts';

const filesIssue = (items: PageItem[], choice: Choice) => ['follow-up', 'factory'].includes(choiceKind(items, choice));

type Mode = 'first' | 'feedback' | 'refused' | 'stale' | 'merged' | 'closed';

export const outcomesPath = (dir: string) => join(dir, 'review/outcome.json');
export const responsePath = (dir: string, round: number) => join(dir, `review-response-round-${round}.json`);
export const roundFailures = ['merge-base', 'follow-up', 'address-feedback', 'check-response', 'description', 'logs'];

function pageAnswer(text: string): Partial<ReviewAnswer> | undefined {
  try {
    const value = JSON.parse(text) as Partial<ReviewAnswer> | null;
    return value && ['action', 'round', 'head'].some(key => Object.hasOwn(value, key)) ? value : undefined;
  } catch {
    return undefined;
  }
}

function plainAnswer(text: string, current: { round: number; head: string }): ReviewAnswer | undefined {
  const trimmed = text.trim();
  if (/^\{\s*"(?:action|round|head)"\s*:/.test(trimmed)) return undefined;
  if (trimmed.toLowerCase() === 'merge') return { ...current, action: 'merge' };
  return { ...current, action: 'feedback', note: text };
}

function structuredAnswer(page: { round: number; head: string }, answer: Partial<ReviewAnswer>, items: PageItem[]): ReviewAnswer | undefined {
  if (answer.action === 'merge') {
    const answers = Array.isArray(answer.answers) ? answer.answers.filter(choice => choice && filesIssue(items, choice)) : [];
    return { ...page, action: 'merge', ...(answers.length > 0 ? { answers } : {}) };
  }
  if (answer.action === 'feedback' && Array.isArray(answer.answers) && Array.isArray(answer.screenshotComments)) {
    const commandComments = Array.isArray(answer.commandComments) ? answer.commandComments.filter(Boolean) : undefined;
    return { ...page, action: 'feedback', answers: answer.answers.filter(Boolean),
      screenshotComments: answer.screenshotComments.filter(Boolean), ...(commandComments && { commandComments }) };
  }
  return undefined;
}

export function parseAnswer(text: string, page: PageEntry, saved?: SavedAnswer | null, items: PageItem[] = []): ReviewAnswer | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  const current = { round: page.round, head: page.head };
  const answer = pageAnswer(trimmed);
  if (!answer) {
    const plain = plainAnswer(text, current);
    const answers = saved?.answers?.filter(choice => filesIssue(items, choice));
    return plain && (answers?.length ?? 0) > 0 ? { ...plain, answers } : plain;
  }
  if (answer.round !== current.round || answer.head !== current.head) return undefined;
  return structuredAnswer(current, answer, items);
}

function results(dir: string) {
  return readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {});
}

interface RetestJourney {
  code: string;
  title: string;
  commit: string;
  sources: string[];
  coveredCommits: string[];
}
export function selectedJourneys(dir: string, answeredRound: number): RetestJourney[] {
  const saved = readJson<SavedAnswer | null>(answersPath(dir, answeredRound), null);
  const page = readPages(dir).find(entry => entry.round === answeredRound);
  if (!(page && saved?.answers?.length)) return [];
  const items = publishedItems(dir, page);
  const selected = new Set(saved.answers.filter(choice => publishedOption(items, choice)?.id === 'retest').map(choice => choice.item));
  if (selected.size === 0) return [];
  const path = join(dir, 'review', `journeys-round-${answeredRound}.json`);
  return readJson<RetestJourney[]>(path, []).filter(entry => entry.sources.some(code => selected.has(code)));
}
function roundOutput(input: RoundInput, round: number, mode: Mode, reason = '') {
  const archived = results(input.dir).archive?.ok === true;
  const work = mode === 'feedback' || mode === 'refused';
  const answers = round > 1 && work ? answersPath(input.dir, round - 1) : '';
  const journeys = mode === 'feedback' ? selectedJourneys(input.dir, round - 1) : [];
  const changeFolder = retainedChangeFolder(input.folder);
  return { round, mode, reason, work, publish: mode === 'first' || work, change_folder: changeFolder,
    archive_needed: !archived, review_head: readPages(input.dir).at(-1)?.head ?? '',
    retest: journeys.length > 0, journeys: JSON.stringify(journeys), answers_file: answers };
}

function recordAnswer(dir: string, page: PageEntry, answer: SavedAnswer): void {
  writeJson(answersPath(dir, page.round), answer);
  const file = join(dir, page.file);
  const html = readText(file);
  const block = /<script type="application\/json" id="sent-answers">[^<]*<\/script>/;
  if (!block.test(html)) throw new Error(`Missing sent-answer block in ${page.file}`);
  const rendered = html.replace(block, () => sentBlock(answer));
  const latest = join(dir, 'review-page.html');
  const current = readText(latest);
  if (current === html || current === rendered) writeText(latest, rendered);
  writeText(file, rendered);
}

function clearRound(dir: string, round: number): void {
  const history = join(dir, 'review', `round-${round}`);
  const marker = join(history, 'snapshot.json');
  const snapshotted = existsSync(marker);
  for (const name of ['step-results.json', 'finalize-results.json', 'ci/latest.json', 'ci/latest-report.txt']) {
    const source = join(dir, name);
    const target = join(history, name);
    if (!snapshotted && existsSync(source) && !existsSync(target)) {
      mkdirSync(join(target, '..'), { recursive: true });
      copyFileSync(source, target);
    }
    if (name !== 'step-results.json') rmSync(source, { force: true });
  }
  const remaining = results(dir);
  for (const step of [...roundFailures, 'finalize']) delete remaining[step];
  writeJson(join(dir, 'step-results.json'), remaining);
  rmSync(join(dir, 'review-attention.json'), { force: true });
  if (!snapshotted) writeJson(marker, { round });
}

function begin(tools: Tools, input: RoundInput, page: PageEntry): ReturnType<typeof roundOutput> {
  clearRound(input.dir, page.round);
  fileFollowUps(tools, input, page);
  const refused = page.status === 'Merge refused';
  return roundOutput(input, page.round + 1, refused ? 'refused' : 'feedback', page.reason);
}

function finish(input: RoundInput, page: PageEntry, mode: 'merged' | 'closed', reason = '') {
  writeJson(outcomesPath(input.dir), { mode, reason });
  return roundOutput(input, page.round, mode, reason);
}

function readPr(tools: Tools, page: PageEntry): PrView {
  const read = viewNumber(tools, page.ref);
  if (!read.ok) throw new Error(read.problem);
  if (!read.value) throw new Error(`Pull request #${page.ref.number} could not be read`);
  return read.value;
}

function merged(tools: Tools, input: RoundInput, pages: PageEntry[], page: PageEntry) {
  page.status = 'merged';
  writeJson(pagesPath(input.dir), pages);
  const reason = fileAfterMerge(tools, input, page);
  const outcome = finish(input, page, 'merged', reason);
  try {
    const folder = page.changeFolder || input.folder;
    const links = { base: forgeBase(page.ref.repo), head: page.head, dir: input.dir, folder, exec: tools.exec };
    updateDescription(tools, readPr(tools, page), description(descriptionLinks(readText(join(input.dir, 'pr-body.md')), links), pages, input.dir));
  } catch (error) {
    writeText(join(input.dir, 'review/merge-description-error.txt'), String(error));
  }
  return outcome;
}

function handleRefusal(tools: Tools, input: RoundInput, pages: PageEntry[], reply: { reason: string; time: string }) {
  const page = pages.at(-1) as PageEntry;
  const { reason, time } = reply;
  const checked = viewNumber(tools, page.ref);
  const observed = checked.ok ? checked.value?.pr : undefined;
  if (observed?.state === 'merged') return merged(tools, input, pages, page);
  if (observed?.state === 'closed') return finish(input, page, 'closed', `Pull request #${page.ref.number} was closed.`);
  page.status = 'Merge refused';
  page.refusals = [...(page.refusals ?? []), reason];
  page.reason = reason;
  page.time = time;
  page.refresh = needsRefresh(tools, page, observed?.head_revision);
  writeJson(pagesPath(input.dir), pages);
  if (page.refresh) return begin(tools, input, page);
  return roundOutput(input, page.round, 'stale', reason);
}

function needsRefresh(tools: Tools, page: PageEntry, head?: string | null): boolean {
  if (head && head !== page.head) return true;
  const reason = page.reason ?? '';
  if (/refused:.*(?:head moved|head changed|merge conflict|not mergeable)/i.test(reason)) return true;
  if (!/refused:.*(?:HTTP (?:405|409)|GitHub declined)/i.test(reason)) return false;
  const state = tools.forge.call<{ mergeable: string }>(OPS.mergeState, { ref: page.ref });
  return state.ok && state.value.mergeable === 'conflict';
}

function mergeAnswer(tools: Tools, input: RoundInput, pages: PageEntry[], request: { answer: SavedAnswer; retry: boolean }) {
  const { answer, retry } = request;
  const page = pages.at(-1) as PageEntry;
  const step = results(input.dir);
  const blocking = ['archive', 'finalize'].find(name => !step[name]?.ok);
  if (blocking) return roundOutput(input, page.round, 'stale', `${blocking} did not pass. ${step[blocking]?.problems ?? ''}`);
  if (!retry) recordAnswer(input.dir, page, answer);
  const attempt = retry ? { ok: false as const, problem: 'The saved merge did not apply.' }
    : tools.forge.call(OPS.merge, { ref: page.ref, method: 'merge', conditions: { head: page.head } });
  if (attempt.ok) return merged(tools, input, pages, page);
  return handleRefusal(tools, input, pages, { reason: attempt.problem, time: answer.time });
}

function resumePending(page: PageEntry, saved: SavedAnswer | null): boolean {
  return Boolean(saved && (page.status === 'feedback sent' || page.refresh));
}

export function startRound(tools: Tools, input: RoundInput) {
  const pages = readPages(input.dir);
  const page = pages.at(-1);
  if (!page) return roundOutput(input, 1, 'first');
  const outcome = readJson<{ mode: 'merged' | 'closed'; reason: string } | null>(outcomesPath(input.dir), null);
  if (outcome) return roundOutput(input, page.round, outcome.mode, outcome.reason);
  const saved = readJson<SavedAnswer | null>(answersPath(input.dir, page.round), null);
  if (resumePending(page, saved)) return begin(tools, input, page);
  const items = publishedItems(input.dir, page);
  const answer = parseAnswer(input.text, page, saved, items);
  if (answer?.answers) answer.answers = answer.answers.map(choice => canonicalChoice(items, choice));
  if (!answer && (!(saved && ['current', 'merged'].includes(page.status)))) return roundOutput(input, page.round, 'stale', page.reason);
  const view = readPr(tools, page);
  if (view.pr.state === 'merged') return finishExistingMerge(tools, input, pages, answer);
  if (view.pr.state === 'closed') return finish(input, page, 'closed', `Pull request #${view.pr.number} was closed.`);
  return applyAnswer(tools, input, pages, { answer, saved });
}

// A merge made outside the page still marks the page merged and files the saved "File issue" choices.
function finishExistingMerge(tools: Tools, input: RoundInput, pages: PageEntry[], answer?: ReviewAnswer) {
  const page = pages.at(-1) as PageEntry;
  const items = publishedItems(input.dir, page);
  const filesIssues = answer?.answers?.some(choice => filesIssue(items, choice));
  if (answer && (answer.action === 'merge' || filesIssues)) recordAnswer(input.dir, page, { ...answer, time: new Date().toISOString() });
  return merged(tools, input, pages, page);
}

function canonicalChoice(items: PageItem[], choice: Choice): Choice {
  const option = publishedOption(items, choice);
  const { item, question, note, other } = choice;
  return { item, question, option: choice.option, note, other,
    ...(option && { label: option.label, detail: option.detail ?? '' }) };
}

function retriesFailedStep(dir: string): boolean {
  const steps = results(dir);
  return !(steps.archive?.ok && steps.finalize?.ok);
}

function feedbackAsksForWork(items: PageItem[], answer: ReviewAnswer): boolean {
  return Boolean(answer.note?.trim()) || asksForWork(answer.answers ?? [],
    [...answer.screenshotComments ?? [], ...answer.commandComments ?? []], choice => choiceKind(items, choice));
}

function applyAnswer(tools: Tools, input: RoundInput, pages: PageEntry[], chosen: { answer?: ReviewAnswer; saved: SavedAnswer | null }) {
  const page = pages.at(-1) as PageEntry;
  const { answer, saved } = chosen;
  const response = saved && !answer ? saved : { ...answer as ReviewAnswer, time: new Date().toISOString() };
  if (response.action === 'merge') return mergeAnswer(tools, input, pages, { answer: response, retry: !answer });
  if (answer && !retriesFailedStep(input.dir) && !feedbackAsksForWork(publishedItems(input.dir, page), answer)) {
    return roundOutput(input, page.round, 'stale', noWorkReason);
  }
  recordAnswer(input.dir, page, response);
  page.status = 'feedback sent';
  if (page.reason && !page.refusals) page.refusals = [page.reason];
  delete page.reason;
  delete page.refresh;
  page.time = response.time;
  writeJson(pagesPath(input.dir), pages);
  return begin(tools, input, page);
}
