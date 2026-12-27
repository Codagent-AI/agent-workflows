import { join } from 'node:path';
import { output } from './exec.ts';
import type { PackageSource } from './publish-review.ts';
import { factoryItem, factoryShown, mediaProblemDetails, visibleFactory } from './review-factory.ts';
import { closedSources } from './review-closure.ts';
import { readState } from './review-files.ts';
import { filedIssuesForRound } from './review-filing.ts';
import { branchCommits, failureTier, stepFailures, TIERS, type Item, type Ranking, type RequiredItem } from './review-inventory.ts';
import { type LinkContext, resolveTarget, urlPath } from './review-links.ts';
import { reviewMedia } from './review-media.ts';
import { readPages } from './review-pages.ts';
import { standardQuestion, validQuestion } from './review-questions.ts';
import { roundReview } from './review.ts';
import { readJson, type StepResult } from './run-files.ts';

interface ResponseEntry { item: string; status: string; commit?: string; note: string; label?: string; href?: string }
interface ContentOptions { round: number; reason?: string; summary: string; local?: boolean }

export const pageReviewProblems = (dir: string) => join(dir, 'review/page-review-problems.json');

function generatedCards(dir: string): Item[] {
  const problem = readJson<{ step: string; problem: string } | null>(pageReviewProblems(dir), null);
  const archive = readJson<{ link_problem?: string }>(join(dir, 'archive/state.json'), {});
  const cards = [];
  if (problem) cards.push(factoryItem('factory:page-review', 'Page review could not finish',
    problem.step === 'prepare' ? 'The page was not reviewed.' : 'The page review edits were not applied.', problem.problem));
  if (archive.link_problem) cards.push(factoryItem('factory:archive-links', 'Archive links could not be rewritten',
    'The change was archived with its original links.', archive.link_problem));
  return cards;
}

/** Step failures still on the page: not those answered with no work that have not changed since. */
function openFailures(dir: string, failures: Item[]): Item[] {
  const resting = closedSources(dir, failures);
  return failures.filter(item => !resting.has(item.source[0]));
}

// What happened since the last page: the work its answers got, the requests the round declined, the issues filed
// for them, the round's other commits, what its code reviews found, its merge and its retest. Answers that needed
// nothing done are left out.
const recapStatuses = new Set(['fixed', 'declined', 'spec-change']);
function recap(links: LinkContext, round: number, reason: string): ResponseEntry[] {
  if (round === 1) return [];
  const { dir, exec } = links;
  const done = readJson<ResponseEntry[]>(join(dir, `review-response-round-${round - 1}.json`), []).filter(entry => recapStatuses.has(entry.status));
  const pages = readPages(dir);
  const page = pages.find(entry => entry.round === round - 1);
  const issues = filedIssuesForRound(dir, pages, round);
  const named = done.flatMap(entry => entry.commit ? [entry.commit] : []);
  const commits = page ? branchCommits({ exec, dir, changeFolder: links.folder }, page.head)
    .filter(item => !named.some(sha => item.source[0].startsWith(sha))) : [];
  const steps = readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {});
  const results = [steps['merge-base'], steps.retest?.round === round ? steps.retest : undefined];
  const notes = results.flatMap(result => result?.ok ? [result.remaining] : []);
  return [...done, ...issues, ...commits.map(item => ({ item: '', status: '', note: 'Committed', commit: item.source[0] })),
    ...[...roundReview(readState(dir), round), reason, ...notes].filter(Boolean).map(note => ({ item: '', status: '', note }))];
}

function withFailures(ranking: Ranking, failures: Item[]): Ranking {
  const placed = { ...ranking };
  const covered = new Set(ranking.factory?.flatMap(item => item.source) ?? []);
  for (const tier of TIERS) {
    placed[tier] = ranking[tier].map(item => {
      const lines = failures.filter(failure => item.source.includes(failure.source[0]));
      for (const failure of lines) covered.add(failure.source[0]);
      return lines.length > 0 ? { ...item, failLine: lines.map(failure => failure.failLine).join(' ') } : item;
    });
  }
  for (const failure of failures) {
    const code = failure.source[0];
    const minimum = failureTier(code);
    if (!covered.has(code)) placed[minimum === 'any' ? 'red' : minimum].unshift(failure);
  }
  return placed;
}

function publicationRanking(source: PackageSource, round: number, media: ReturnType<typeof reviewMedia>) {
  const { dir, ranking } = source;
  const problems = mediaProblemDetails(dir, media.problems);
  const factory = (ranking.factory ?? []).filter(item => !item.source.some(code =>
    ['factory:review-media', 'factory:page-review', 'factory:archive-links'].includes(code)));
  factory.push(...generatedCards(dir));
  if (problems) factory.push(factoryItem('factory:review-media', 'Some acceptance evidence could not be shown',
    'The run excluded evidence it could not display. That leaves less evidence to review.', problems));
  const history = factoryShown(dir);
  const required = readJson<RequiredItem[]>(join(dir, 'review/required.json'), []);
  const open = new Set(required.flatMap(row => row.item.source));
  const resting = new Set(history.flatMap(entry => entry.sources.filter(code => !open.has(code))));
  return withFailures({ ...ranking, notTriedLive: ranking.notTriedLive ?? [], factory: visibleFactory(factory, history, { round, resting }) },
    openFailures(dir, stepFailures(dir)));
}

function acceptanceRecaps(media: ReturnType<typeof reviewMedia>) {
  const rounds = new Map<number, { journeys: string[]; evidence: string[] }>();
  const add = (round: number, type: 'journeys' | 'evidence', text: string) => {
    const found = rounds.get(round) ?? { journeys: [], evidence: [] };
    found[type].push(text);
    rounds.set(round, found);
  };
  for (const entry of [...media.shots, ...media.commands]) add(entry.round, 'evidence', entry.outcome ?? entry.shows ?? '');
  for (const journey of media.journeys) {
    const round = /round-(\d+)\.json$/.exec(journey.artifact)?.[1];
    if (round !== undefined) add(Number(round), 'journeys', journey.title);
  }
  return Object.fromEntries([...rounds].map(([round, detail]) => {
    const text = detail.journeys.length > 0 ? `Exercised ${detail.journeys.join(', ')}.` : detail.evidence[0];
    return [round, text];
  }));
}

function pageItemLinks(item: Item, links: LinkContext, local?: boolean) {
  return item.links.flatMap<{ label: string; target?: string; href?: string; resolved?: boolean }>(({ target, label }) => {
    const resolved = resolveTarget(target, links);
    if (local) return [{ label, target, resolved: 'href' in resolved }];
    if (item.commits?.some(commit => target === `commit:${commit.sha}`)) return [];
    return 'href' in resolved ? [{ label, href: resolved.href }] : [];
  });
}

function recordedJourneys(item: Item, titles: Map<string, string>, tier: string): Item {
  if (!item.journeys?.length) return item;
  const journeys = item.journeys.flatMap(journey => {
    const title = titles.get(journey.code);
    return title ? [{ ...journey, title }] : [];
  });
  if (journeys.length > 0) return { ...item, journeys };
  const questions = item.questions?.flatMap(question => {
    const options = question.options.filter(option => !['retest', 'skip-retest'].includes(option.id));
    const remaining = { ...question, options };
    return validQuestion(remaining) ? [remaining] : [];
  }) ?? [];
  if (questions.length === 0 && (tier === 'red' || tier === 'orange') && item.type !== 'Late commit') {
    questions.push(standardQuestion(item.type.includes('Failure') ? 'Failure' : ''));
  }
  return { ...item, journeys, questions };
}

export function pageAnswerItems(item: Pick<Item, 'source' | 'unlinkedSources' | 'questions'>, tier: string) {
  const questions = item.questions ?? [];
  if (tier === 'factory') return { questions, answerItem: item.source.find(source => source.startsWith('factory:')) };

  const linked = item.source.filter(source => !item.unlinkedSources?.includes(source));
  if (questions.length === 0) return { questions, answerItem: linked[0] ?? item.source[0] };

  const owned = new Set(questions.map(question => question.source));
  const shared = linked.find(source => !owned.has(source)) ?? item.source[0];
  return { questions: questions.map(question => ({ ...question, answerItem: question.source ?? shared })) };
}

export function buildPageData(source: PackageSource, links: LinkContext, options: ContentOptions) {
  const media = reviewMedia(source.dir);
  const ranking = publicationRanking(source, options.round, media);
  const screenshots = media.shots.map(shot => ({ ...shot, href: urlPath(shot.file), kind: 'screenshot' }));
  const commands = media.commands.map(command => ({ ...command, output: urlPath(command.file), kind: 'command' }));
  const seen = new Set<string>();
  const keyEvidence = (ranking.keyEvidence ?? []).slice(0, 5).flatMap(({ file }) => {
    if (seen.has(file)) return [];
    seen.add(file);
    const entry = [...screenshots, ...commands].find(candidate => candidate.file === file);
    return entry ? [entry] : [];
  });
  const orange = [...ranking.orange].sort((a, b) => Number(b.type.includes('Late commit')) - Number(a.type.includes('Late commit')));
  const titles = new Map(media.journeys.map(({ code, title }) => [code, title]));
  const visible = (items: Item[], tier: string) => items
    .map(item => options.local ? item : recordedJourneys(item, titles, tier))
    .map((item, index) => ({
    ...item, id: `${tier}-${index + 1}`, commits: item.commits?.map(commit => {
      const resolved = resolveTarget(`commit:${commit.sha}`, links);
      return { ...commit, ...('href' in resolved && { href: resolved.href }) };
    }), links: pageItemLinks(item, links, options.local),
    evidence: options.local ? item.evidence : commands.find(command => command.file === item.evidence)?.file,
    ...pageAnswerItems(item, tier),
  }));
  return { summary: options.summary, recap: recapLinks(links, options), screenshots, commands, keyEvidence,
    acceptanceRecaps: acceptanceRecaps(media), red: visible(ranking.red, 'red'), orange: visible(orange, 'orange'),
    yellow: visible(ranking.yellow, 'yellow'), factory: visible(ranking.factory, 'factory'),
    notTriedLive: ranking.notTriedLive.map((line, index) => ({ ...line, id: `live-${index + 1}` })) };
}

function recapText(text: string): string {
  const code = /(?<![\w-])(?:DECIDE|DISPUTE|DP|D)-\d+(?![\w-])/;
  if (!code.test(text)) return text;
  return text.replaceAll(new RegExp(code.source, 'g'), '').replace(/\(\s*\)|\[\s*\]|^\s*[:–—]\s*/g, '')
    .replace(/[ \t]{2,}/g, ' ').replace(/ +([.,:;!?])/g, '$1').trim();
}

function recapCommit(links: LinkContext, commit: string, local: boolean | undefined) {
  const target = `commit:${commit}`;
  const resolved = resolveTarget(target, links);
  if (!('href' in resolved)) return local ? { label: 'Review fix', target, resolved: false } : {};
  const subject = output(links.exec, 'git', ['show', '-s', '--format=%s', commit]) ?? '';
  const label = recapText(subject) || 'Review fix';
  return local ? { label, target, resolved: true } : { label, href: resolved.href };
}

function recapEntry(links: LinkContext, entry: ResponseEntry, local: boolean | undefined) {
  const note = recapText(entry.note);
  if (entry.href) {
    const label = recapText(entry.label ?? '') || entry.href;
    // The forge recorded this external issue URL; it has no target in git.
    return local ? { note, label, target: entry.href, resolved: false } : { note, label, href: entry.href };
  }
  return entry.commit ? { note, ...recapCommit(links, entry.commit, local) } : { note };
}

function recapLinks(links: LinkContext, options: ContentOptions) {
  return recap(links, options.round, options.reason ?? '').map(entry => recapEntry(links, entry, options.local));
}
