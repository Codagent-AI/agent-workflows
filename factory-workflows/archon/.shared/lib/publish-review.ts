import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { output, sleep as pause } from './exec.ts';
import { type PrView, remoteOf } from './forge.ts';
import { type Tools, lookupPr } from './pull-request.ts';
import { stepFailures, type Item, type Ranking } from './review-inventory.ts';
import { itemPrints, printsPath } from './review-prints.ts';
import { descriptionLinks, forgeBase, type LinkContext, logUrl } from './review-links.ts';
import { changeSize, journeys } from './review-media.ts';
import { description, embeddedJson, type PageEntry, pagesPath, prefix, readPages, sentBlock, updateDescription } from './review-pages.ts';
import { recordFactory } from './review-factory.ts';
import { buildPageData } from './review-page-data.ts';
import { readJson, readText, recordStep, type StepResult, writeJson, writeText } from './run-files.ts';

export interface PublishOptions {
  round: number; run: string; archonUrl: string; reason?: string; stale?: boolean; reviewPage?: boolean;
}

const asset = (name: string) => readFileSync(join(import.meta.dir, name), 'utf8');
const script = () => new Bun.Transpiler({ loader: 'ts' }).transformSync(asset('review-send.ts').replaceAll('export const', 'const').replaceAll('export function', 'function').replaceAll('export async function', 'async function'));

export function pageHtml(data: unknown): string {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review page</title>
<style>${asset('review-page.css')}</style>
<header class="masthead"><div class="inner"><div id="round" class="eyebrow"></div><h1></h1><div class="meta-row"><dl class="meta"></dl></div></div></header>
<div class="inner shell"><nav class="rail" aria-label="Contents"><h2>Contents</h2><ol></ol></nav><main></main></div>
<footer class="sendbar"><div class="inner sendbar-inner"><div id="send-status" class="send-status" role="status"></div><div id="send-actions" class="send-actions"></div></div></footer>
<script type="application/json" id="page-data">${embeddedJson(data)}</script>
${sentBlock(null)}
<script>${script()}\n${asset('review-page.js')}</script>
</html>`;
}

export function stateLine(failures: Item[], red: number, blocked: string[]): string {
  const state = failures.length > 0? 'Run needs attention.' : 'Run succeeded.';
  const reason = blocked.length > 0? ` Merge is hidden because ${blocked.join(' and ')} did not pass.` : '';
  return `${state}${reason} ${red} red ${red === 1 ? 'item needs' : 'items need'} your call.`;
}

// The round's prints were saved before the description failed while publishing, so save the failure's print as this page
// shows it. A later page can then tell whether it changed after an answer that asked for no work.
function saveDescriptionPrint(dir: string, round: number) {
  const path = printsPath(dir, round);
  const failure = stepFailures(dir).filter(item => item.source[0] === 'failure:description');
  writeJson(path, { ...readJson<Record<string, string>>(path, {}), ...itemPrints(dir, failure) });
}

export function currentPage(dir: string, reason = '') {
  const page = readPages(dir).at(-1);
  if (!page) throw new Error('No current review page');
  return { page: page.file, message: reason ? `${prefix(page.round)} ${reason}` : page.message };
}

export interface PackageSource { dir: string; folder: string; ranking: Ranking }

function matchedHead(tools: Tools, head: string, sleep: typeof pause) {
  for (let attempt = 0; ; attempt++) {
    const found = lookupPr(tools);
    if (!found.ok) throw new Error(found.problem);
    const { repo, view } = found.value;
    if (!view) throw new Error('no open pull request for review package');
    if (head && view.pr.head_revision === head) return { repo, view };
    if (attempt === 10) throw new Error(`The pull request's head on GitHub is ${view.pr.head_revision}, not the local head ${head}. Push the branch, then resume the run.`);
    sleep(3000);
  }
}

export function publishPackage(tools: Tools, source: PackageSource,
  options: PublishOptions = { round: 1, run: '', archonUrl: '' }, sleep = pause) {
  const { dir, folder } = source;
  if (options.stale) return { ...currentPage(dir, options.reason), succeeded: false };
  const head = output(tools.exec, 'git', ['rev-parse', 'HEAD']) ?? '';
  const { repo, view } = matchedHead(tools, head, sleep);
  const links = { base: forgeBase(repo), head, dir, folder, exec: tools.exec };
  if (options.reviewPage === false) return publishWithoutPage(tools, view, links);
  const blocked = blockedSteps(dir);
  const failures = stepFailures(dir);
  const summary = descriptionLinks(readText(join(dir, 'pr-body.md')), links);
  const content = { ...options, summary };
  let data = buildPageData(source, links, content);
  const entries = readPages(dir).filter(entry => entry.round < options.round);
  const newPage: PageEntry = { round: options.round, file: `review-page-round-${options.round}.html`, head,
    changeFolder: folder,
    message: `${prefix(options.round)} Review the page and answer with feedback or merge.`,
    state: stateLine(failures, data.red.length, blocked),
    status: 'current', time: new Date().toISOString(), run: options.run, archonUrl: options.archonUrl,
    ref: { repo, number: view.pr.number } };
  entries.push(newPage);
  try {
    updateDescription(tools, view, description(summary, entries, dir));
  } catch (error) {
    if (options.round === 1) throw error;
    recordStep(dir, 'description', { ok: false, problems: String(error), remaining: 'Retry publishing the pull request description.' });
    saveDescriptionPrint(dir, options.round);
    data = buildPageData(source, links, content);
    newPage.state = stateLine(stepFailures(dir), data.red.length, blocked);
  }
  const published = finalPageData(data, links, newPage, { ...options, mergeAllowed: blocked.length === 0, base: view.pr.base, title: view.title });
  saveJourneys(dir, options.round, [...data.red, ...data.orange, ...data.yellow]);
  const html = pageHtml(published);
  writeJson(join(dir, `review-page-round-${options.round}.json`), { ...published, leftOff: source.ranking.leftOff ?? [], blocked });
  writeText(join(dir, newPage.file), html);
  writeText(join(dir, 'review-page.html'), html);
  writeJson(pagesPath(dir), entries);
  writeText(join(dir, 'review-package.md'), description(summary, entries, dir));
  recordFactory(dir, options.round, data.factory);
  return { succeeded: stepFailures(dir).length === 0, page: newPage.file, message: newPage.message };
}

export function pageOffState(dir: string): { succeeded: boolean; message: string } {
  const steps = readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {});
  const failures = stepFailures(dir);
  const failed = new Set(Object.entries(steps).filter(([, result]) => !result.ok).map(([name]) => name));
  for (const item of failures) failed.add(item.source[0].slice('failure:'.length));
  const succeeded = failures.length === 0;
  const state = succeeded ? 'Run succeeded.' : 'Run needs attention.';
  const details = failed.size > 0 ? ` Failed steps: ${[...failed].join(', ')}.` : '';
  return { succeeded, message: state + details };
}

function publishWithoutPage(tools: Tools, view: PrView, links: LinkContext) {
  const { dir } = links;
  const state = pageOffState(dir);
  const summary = descriptionLinks(readText(join(dir, 'pr-body.md')), links);
  updateDescription(tools, view, description(summary, [], dir, state.message));
  return { ...state, page: '' };
}

function blockedSteps(dir: string) {
  const steps = readJson<Record<string, StepResult>>(join(dir, 'step-results.json'), {});
  return ['archive', 'finalize'].filter(step => !steps[step]?.ok);
}
function finalPageData(data: ReturnType<typeof buildPageData>, links: LinkContext, newPage: PageEntry,
  options: PublishOptions & { title: string; base: string; mergeAllowed: boolean }) {
  const { dir, head, exec } = links;
  const remote = remoteOf(exec);
  const size = changeSize(exec, `${remote.ok ? remote.value.name : 'origin'}/${options.base}`);
  return { title: options.title, repository: newPage.ref.repo.path, pullRequest: newPage.ref.number,
    pullRequestUrl: `${links.base}/pull/${newPage.ref.number}`, forgeBase: links.base,
    round: options.round, head, run: options.run,
    logs: { decisions: logUrl(links, 'decision'), disputes: logUrl(links, 'dispute') },
    acceptedHead: readText(join(dir, 'review/accepted-head.txt')).trim(), merge: options.mergeAllowed,
    size, ...data };
}

function saveJourneys(dir: string, round: number, items: Pick<Item, 'journeys' | 'source'>[]): void {
  const chosen = items.flatMap(item => (item.journeys ?? []).map(journey => ({
    ...journey, sources: item.source, coveredCommits: item.source.filter(code => /^[a-f0-9]{40,64}$/.test(code)),
  })));
  const known = journeys(dir);
  writeJson(join(dir, 'review', `journeys-round-${round}.json`),
    chosen.flatMap(item => {
      const journey = known.find(entry => entry.code === item.code);
      return journey ? [{ ...journey, ...item }] : [];
    }));
}
