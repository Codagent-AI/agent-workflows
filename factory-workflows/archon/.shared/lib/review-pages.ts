import { ARTIFACTS } from './artifacts.ts';
import { join } from 'node:path';
import { OPS, type PrView, type Repo } from './forge.ts';
import { type Tools, markBlock, spliceBody } from './pull-request.ts';
import { readJson, readText } from './run-files.ts';

import type { Choice } from './review-answer.ts';
import type { OptionKind, Question } from './review-questions.ts';

export interface PageEntry {
  round: number;
  file: string;
  head: string;
  changeFolder?: string;
  message: string;
  state: string;
  status: 'current' | 'feedback sent' | 'merged' | 'Merge refused';
  time: string;
  reason?: string;
  refresh?: boolean;
  refusals?: string[];
  ref: { repo: Repo; number: number };
  run: string;
  archonUrl: string;
}

export const pagesPath = (dir: string) => join(dir, 'review/pages.json');
export const readPages = (dir: string) => readJson<PageEntry[]>(pagesPath(dir), []);
export const prefix = (round: number) => `Review round ${round}:`;

export interface PageItem { type?: string; title: string; summary: string; details?: string; source: string[]; unlinkedSources?: string[]; questions?: Question[] }

/** The items a published page asked about, in every tier. */
export function publishedItems(dir: string, page: PageEntry): PageItem[] {
  if (!page.file) return [];
  const block = /<script type="application\/json" id="page-data">([^<]*)<\/script>/.exec(readText(join(dir, page.file)))?.[1];
  const data = JSON.parse(block ?? '{}') as Record<string, PageItem[] | undefined>;
  return ['red', 'orange', 'yellow', 'factory'].flatMap(tier => data[tier] ?? []).map(item => ({ ...item, summary: item.summary ?? (item as PageItem & { detail?: string }).detail ?? '' }));
}

export function publishedOption(items: PageItem[], choice: Choice) {
  const item = items.find(entry => entry.source.includes(choice.item));
  const question = item?.questions?.[choice.question];
  if (question?.source && question.source !== choice.item) return undefined;
  return question?.options?.find(option => option.id === choice.option);
}

export function choiceKind(items: PageItem[], choice: Choice): OptionKind | 'factory' {
  if (choice.item === 'note') return 'work';
  const option = publishedOption(items, choice);
  if (option) return option.kind;
  const item = items.find(entry => entry.source.includes(choice.item));
  if (choice.option === 'file-issue' && item?.type?.startsWith('Factory') && choice.item.startsWith('factory:')) return 'factory';
  if (choice.option === 'note' && item && !item.questions?.length && !choice.note?.trim()) return 'accept';
  return choice.option ? 'work' : 'accept';
}

/** Each source behind an item's shared question on a published page, with all the sources that question answers for. A question of its own source answers for that source only. */
export function sharedSources(dir: string, page: PageEntry, items = publishedItems(dir, page)): Map<string, string[]> {
  const shared = new Map<string, string[]>();
  for (const item of items) {
    if (item.type?.startsWith('Factory') || (item.questions?.length && !item.questions.some(question => !question.source))) continue;
    const own = new Set(item.questions?.map(question => question.source).filter(Boolean));
    const sources = item.source.filter(source => !(own.has(source) || item.unlinkedSources?.includes(source)));
    for (const source of sources) shared.set(source, sources);
  }
  return shared;
}

function pageEntry(page: PageEntry): string {
  const label = `Review round ${page.round}`;
  const where = page.archonUrl
    ? `[${label}](${page.archonUrl.replace(/\/+$/, '')}/api/artifacts/${encodeURIComponent(page.run)}/${page.file})`
    : `${label} (run ${page.run})`;
  const refusals = page.refusals ?? (page.status === 'Merge refused' && page.reason ? [page.reason] : []);
  const history = refusals.map(reason => `Merge was chosen and refused: ${reason}`);
  const status = page.status === 'Merge refused' ? history : [...history, page.status];
  return `- ${where} — ${status.join(' · ')}`;
}

export function description(summary: string, pages: PageEntry[], artifacts?: string, state = pages.at(-1)?.state): string {
  const url = artifacts ? readText(join(artifacts, ARTIFACTS.workItemUrl)).trim() : '';
  const intro = url ? `${summary.trim()}

Closes ${url}` : summary.trim();
  const page = pages.at(-1);
  if (!page) return [intro, state].filter(Boolean).join('\n\n');
  const guidance = page.archonUrl ? '' : '\n\nOpen the pages from Archon’s UI or with the implement-on-archon skill.';
  return [intro, state, pages.map(pageEntry).join('\n') + guidance].join('\n\n');
}

export function viewNumber(tools: Tools, ref: PageEntry['ref']) {
  return tools.forge.call<PrView | null>(OPS.view, { selector: { kind: 'number', ref } });
}

export function updateDescription(tools: Tools, view: PrView, block: string): void {
  const ref = { repo: view.pr.repo, number: view.pr.number };
  const body = spliceBody(view.body, markBlock(block));
  const changed = tools.forge.call(OPS.editBody, { ref, body });
  if (!changed.ok) throw new Error(changed.problem);
  const after = viewNumber(tools, ref);
  if (!after.ok || after.value?.body !== body) throw new Error('review package read-back did not match');
}

export function embeddedJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

export const sentBlock = (value: unknown) => `<script type="application/json" id="sent-answers">${embeddedJson(value)}</script>`;
