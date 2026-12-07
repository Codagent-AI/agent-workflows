import { join } from 'node:path';
import { retainedChangeFolder } from './archive.ts';
import { fail } from './check.ts';
import { OPS } from './forge.ts';
import type { Tools } from './pull-request.ts';
import { factoryCode, factoryIssue } from './review-factory.ts';
import { type PageEntry, type PageItem, publishedItems, readPages, sharedSources } from './review-pages.ts';
import { asksNoWork, followUp } from './review-questions.ts';
import { answersPath, type Choice, type RoundInput, type SavedAnswer } from './review-answer.ts';
import { readJson, readText, recordStep, writeJson, writeText } from './run-files.ts';

const logFiles: [RegExp, string][] = [[/^(?:DISPUTE|DP)-\d+$/, 'dispute-log.md'], [/^(?:DECIDE|D)-\d+$/, 'decision-log.md']];

// The decision or dispute log entry for a source code, if it has one.
function logEntry(folder: string, code: string): string {
  const file = logFiles.find(([pattern]) => pattern.test(code))?.[1];
  const blocks = file ? readText(join(folder, file)).split(/^(?=## )/m) : [];
  return blocks.find(block => block.startsWith(`## ${code}:`))?.trim() ?? '';
}

function followUpIssue(folder: string, page: PageEntry, choice: Choice, item?: PageItem) {
  const pr = `${page.ref.repo.path}#${page.ref.number}`;
  const marker = `<!-- codagent follow-up: ${pr} ${choice.item} round ${page.round} -->`;
  const parts = [`Left for later in review round ${page.round} of ${pr}.`, item?.summary, item?.details, logEntry(retainedChangeFolder(folder), choice.item), choice.note];
  return { repo: page.ref.repo, title: item?.title || choice.item, body: [marker, ...parts.filter(Boolean)].join('\n\n'), marker };
}

// Each follow-up answer files an issue for its item. The marker lets a resumed round find the issue it filed instead of filing another.
// It names the page's round, so a follow-up on the same item from a later page files its own issue.
interface RefusedIssue { title: string; body: string; problem: string }
const feedbackOptions = new Set([followUp.id, 'file-issue']);
const factoryOptions = new Set(['file-issue']);

function issueRequest(input: RoundInput, page: PageEntry, choice: Choice, items: PageItem[]) {
    const item = items.find(candidate => candidate.source.includes(choice.item));
    if (choice.option !== 'file-issue') return followUpIssue(input.folder, page, choice, item);
    return item?.type?.startsWith('Factory') && factoryCode(choice.item) ? factoryIssue(page, choice, item, input.dir) : undefined;
}

export function filePageIssues(tools: Tools, input: RoundInput, page: PageEntry, filing: { options: Set<string>; round: number }): RefusedIssue[] {
  const file = answersPath(input.dir, page.round);
  const saved = readJson<SavedAnswer | null>(file, null);
  if (!saved?.answers?.some(choice => filing.options.has(choice.option) && !choice.issue)) return [];
  const items = publishedItems(input.dir, page);
  const problems: RefusedIssue[] = [];
  const answers = saved.answers.map(choice => {
    if (!filing.options.has(choice.option) || choice.issue) return choice;
    const request = issueRequest(input, page, choice, items);
    if (!request) return choice;
    const filed = tools.forge.call<{ workitem: { url: string } }>(OPS.createIssue, request);
    if (filed.ok) return { ...choice, issue: filed.value.workitem.url, issueRound: filing.round };
    problems.push({ title: request.title, body: request.body, problem: `${choice.item}: ${filed.problem}` });
    return choice;
  });
  writeJson(file, { ...saved, answers });
  return problems;
}

/** Whether a page after this round answered the follow-up failure without asking for work, leaving its missing issues to the person. */
function followUpsLeft(dir: string, pages: PageEntry[], round: number): boolean {
  return pages.some(page => page.round > round && (readJson<SavedAnswer | null>(answersPath(dir, page.round), null)?.answers ?? []).some(choice =>
    (sharedSources(dir, page).get(choice.item) ?? [choice.item]).includes('failure:follow-up') && asksNoWork([choice])));
}

// This page and each earlier one whose unfiled issues the person has not taken on.
function pendingPages(dir: string, page: PageEntry): PageEntry[] {
  const pages = readPages(dir).filter(entry => entry.round <= page.round);
  return pages.filter(entry => entry.round === page.round || !followUpsLeft(dir, pages, entry.round));
}

// A follow-up that could not be filed is tried again each round, until it is filed or the person takes it on, so its failure stays on the page.
export function fileFollowUps(tools: Tools, input: RoundInput, page: PageEntry): void {
  const problems = pendingPages(input.dir, page).flatMap(entry => filePageIssues(tools, input, entry, { options: feedbackOptions, round: page.round + 1 }));
  if (problems.length > 0) recordStep(input.dir, 'follow-up', { ...fail(problems.map(issue => issue.problem).join('\n')), remaining: 'File the missing issues by hand.' });
}

// A merge also tries the factory issues an earlier round could not file, since no later round will.
export function fileAfterMerge(tools: Tools, input: RoundInput, page: PageEntry): string {
  const issues = pendingPages(input.dir, page).flatMap(entry => filePageIssues(tools, input, entry, { options: factoryOptions, round: page.round }));
  if (issues.length === 0) return '';
  const file = 'review/unfiled-issues.md';
  writeText(join(input.dir, file), `${issues.map(issue => `## ${issue.title}\n\n${issue.body}`).join('\n\n')}\n`);
  return `Could not file ${issues.map(issue => issue.title).join(', ')}. See ${file}.`;
}

export function filedIssuesForRound(dir: string, pages: PageEntry[], round: number) {
  return pages.filter(page => page.round < round).flatMap(page => {
    const saved = readJson<SavedAnswer | null>(answersPath(dir, page.round), null);
    const choices = saved?.answers?.filter(choice => choice.issue && choice.issueRound === round) ?? [];
    if (choices.length === 0) return [];
    const items = publishedItems(dir, page);
    return choices.map(choice => ({
      item: choice.item, status: '', note: choice.option === 'file-issue' ? 'Filed a factory issue:' : 'Filed a follow-up issue:',
      label: items.find(item => item.source.includes(choice.item))?.title || choice.issue, href: choice.issue,
    }));
  });
}
