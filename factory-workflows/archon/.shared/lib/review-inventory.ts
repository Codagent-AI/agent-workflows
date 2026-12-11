import { requiredFindings } from './review-findings.ts';
// Inventory comes from source files and git, independently of the ranking agent.
import { join } from 'node:path';
import { type Exec, output } from './exec.ts';
import { tableBlocks, rawCells, isSeparatorRow } from './checklist.ts';
import { readText, readJson, type StepResult } from './run-files.ts';
import { disputeQuestion, type KeyEvidence, type LateJourney, type Question, standardQuestion } from './review-questions.ts';
import { baseRevisions, commitParents, reviewedCommits, reviewRevisions } from './review-revisions.ts';
import { reviewMedia } from './review-media.ts';
import type { LinkContext, TargetLink } from './review-links.ts';
import { citesCiTest, passedFinalizeChecks, testPlanIds } from './review-ci.ts';
import { closedSources, decisionCode, disputeCode } from './review-closure.ts';
import { digest } from './review-prints.ts';
import type { CiResult } from './ci.ts';
export const TIERS = ['red', 'orange', 'yellow'] as const;
export type Tier = typeof TIERS[number];
export interface Item { type: string; title: string; summary: string; details?: string; links: TargetLink[]; evidence?: string; failLine?: string; source: string[]; unlinkedSources?: string[]; questions?: Question[]; journeys?: LateJourney[]; specChange?: boolean;
  commits?: { sha: string; size: string }[];
  basis?: string; }
export interface NotTriedLive { feature: string; tests: string; source: string[] }
export interface Ranking { leftOff?: { source: string; reason: string }[]; factory: Item[]; notTriedLive: NotTriedLive[]; red: Item[]; orange: Item[]; yellow: Item[]; evidence: string; keyEvidence?: KeyEvidence[]; }
export interface RequiredItem { tier: Tier | 'list' | 'any'; item: Item; tests?: string; }
export interface Inventory { accepted_head: string; later_commits: Item[]; required: RequiredItem[]; context: { media: string[]; commands: string[]; links: LinkContext; journeys: string[]; commits: string[]; dismissed: string[]; checklist: string[]; restingFactory: Record<string, string> }; }
export interface InventoryInput { exec: Exec; dir: string; changeFolder: string; }
export const emptyRanking = (): Ranking => ({ red: [], orange: [], yellow: [], factory: [], notTriedLive: [], leftOff: [], evidence: '' });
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
  const planIds = testPlanIds(readText(join(input.changeFolder, 'test-plan.md')));
  const rows = table.rows.filter(row => !isSeparatorRow(row));
  const items: RequiredItem[] = rows.flatMap(row => {
    const cells = rawCells(row);
    const cell = (name: string) => cells[columns.indexOf(name)];
    const status = cell('Status');
    if (status === 'verified') return [];
    const failed = status === 'failed';
    const evidence = cell('Evidence');
    const ciEvidence = status === 'not verified' && checked && citesCiTest(input.exec, planIds, evidence, cell('How to verify'));
    const line = text.split('\n').indexOf(row) + 1;
    return [{ tier: ciEvidence ? 'list' as const : 'red' as const, tests: evidence, item: {
      type: failed ? 'Failure' : 'Risk', title: cell('Behavior'),
      summary: failed ? 'This failed in acceptance.' : 'Acceptance did not verify this.',
      links: [{ label: 'The checklist row', target: `${path}#L${line}` }], source: [cell('ID')], basis: digest(cells.join('|')),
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
  const specChange = !decision && /^[-*\s]*\**Status:\**\s*spec-change\b/im.test(body);
  const edit = /^[-*\s]*\**(?:Spec edit|Edit):\**[^\S\n]*(.+)$/mi.exec(body)?.[1]?.trim() ?? '';
  return { tier: logTier(kind, title, specChange), item: {
    type: decision ? 'Agent decision' : 'Dispute', specChange, title,
    questions: specChange ? [disputeQuestion(edit)] : undefined,
    summary: decision ? 'An agent decided this on its own. It is still open.' : 'This dispute is still open.',
    links: [{ label: decision ? 'How the agent decided' : 'What was disputed', target: `log:${code}` }], source: [code],
  } };
}
function logItems(folder: string, kind: 'decision' | 'dispute'): RequiredItem[] {
  const text = readText(join(folder, `${kind}-log.md`));
  const pattern = kind === 'decision' ? decisionCode : disputeCode;
  const blocks = text.matchAll(/^## ([\w-]+): (.*)(?:\n([\s\S]*?))?(?=^## |$(?![\s\S]))/gm);
  return [...blocks].flatMap(([, code, title, body = '']) => {
    if (!pattern.test(code)) return [];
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
    return [{ type: 'Late commit', title: output(exec, 'git', ['show', '-s', '--format=%s', sha]) || 'Changes after acceptance', summary: 'This change landed after acceptance and still needs review.', commits: [{ sha, size }], links: [{ label: 'Commit after acceptance', target: `commit:${sha}` }], source: [sha] }];
}
export function inventory(input: InventoryInput): Inventory {
  const { exec, dir, changeFolder } = input;
  const head = acceptedHead(input);
  const commits = laterCommits(input, head);
  const media = reviewMedia(dir);
  const { items: checklist, codes } = checklistItems(input);
  const legacy = readText(join(changeFolder, 'test-plan.md')).match(/\bAT-\d+\b/g) ?? [];
  const links = { exec, dir, folder: changeFolder, base: '', head: output(exec, 'git', ['rev-parse', 'HEAD']) ?? '', bases: baseRevisions(exec, dir) };
  const required = [...checklist, ...logItems(changeFolder, 'decision'), ...logItems(changeFolder, 'dispute'),
    ...requiredFindings(links), ...commits.map(item => ({ tier: 'orange' as const, item })), ...stepFailures(dir).map(item => ({ tier: failureTier(item.source[0]), item }))];
  const dismissed = [...closedSources(dir, required.map(row => row.item))];
  const commands = media.commands.map(command => command.file);
  return { accepted_head: head, later_commits: commits.filter(item => !dismissed.includes(item.source[0])),
    required: required.filter(row => !row.item.source.some(source => dismissed.includes(source))),
    context: { dismissed, checklist: codes, restingFactory: Object.fromEntries(required.filter(row => dismissed.includes(row.item.source[0]) &&
      (['Agent decision', 'Dispute'].includes(row.item.type) || row.item.source[0] === 'failure:acceptance'))
      .map(row => [row.item.source[0], row.item.type])), media: [...media.shots.map(shot => shot.file), ...commands], commands,
      links,
      journeys: [...media.journeys.map(journey => journey.code), ...legacy], commits: commits.map(item => item.source[0]) } };
}
