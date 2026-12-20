import type { CiResult } from './ci.ts';
import { type Exec, output } from './exec.ts';

function isTestPath(path: string): boolean {
  if (/\.(?:md|markdown|mdx|rst|adoc|txt)$/i.test(path)) return false;
  return /(?:^|\/)(?:tests?|__tests__)\//i.test(path) || /(?:^|\/)(?:test[_-]|spec[_-])|[._-](?:test|spec)\.[\w]+$/i.test(path);
}

export function passedFinalizeChecks(exec: Exec, ci: Partial<CiResult>): boolean {
  const head = output(exec, 'git', ['rev-parse', 'HEAD']);
  return Boolean(head && ci.headSha === head && ci.status === 'passed' && ci.hadChecks && ci.passedChecks?.length);
}

interface PlanIds { ci: Set<string>; liveOutsideCi: Set<string>; livePathsOutsideCi: Set<string> }

function testPaths(text: string): string[] {
  return (text.match(/[\w./-]+\.[\w]+/g) ?? [])
    .map(path => path.replace(/^(?:\.\/)+/, '')).filter(isTestPath);
}

function nextFence(fence: string, marker = '', trailing = ''): string {
  if (!fence) return marker;
  return marker.startsWith(fence) && !trailing.trim() ? '' : fence;
}

interface PlanBlock { prose: string[]; raw: string[] }
interface EntryHeading { depth: number; numbered: boolean }

const planHeading = /^ {0,3}(#{1,6})[ \t]+(\S.*)/;
const testEntryId = /^((?:INTEG|E2E)-\d+):/;
const entryDetailHeading = /^(?:execution|setup|teardown|cleanup|(?:live(?:[ -]test)? )?allowance)(?:[ \t]+#+)?$/i;

function nextEntryHeading(line: string, current?: EntryHeading): EntryHeading | undefined {
  const heading = planHeading.exec(line);
  if (!heading) return;
  const [, level, title] = heading;
  const numbered = testEntryId.test(title);
  const depth = level.length;
  // Unnumbered plans also use nested headings for distinct tests in a group.
  const detail = current?.numbered || entryDetailHeading.test(title.trim());
  if (!numbered && current && depth > current.depth && detail) return;
  return { depth, numbered };
}

function planBlocks(plan: string): PlanBlock[] {
  let fence = '';
  let entry: EntryHeading | undefined;
  let block: PlanBlock = { prose: [], raw: [] };
  const blocks = [block];
  for (const line of plan.split(/\r?\n/)) {
    const [, marker, trailing] = /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(line) ?? [];
    if (!(fence || marker)) {
      const heading = nextEntryHeading(line, entry);
      if (heading) {
        block = { prose: [], raw: [] };
        blocks.push(block);
        entry = heading;
      }
      block.prose.push(line);
    }
    block.raw.push(line);
    fence = nextFence(fence, marker, trailing);
  }
  return blocks;
}

function planField(block: string, label: string): string | undefined {
  const pattern = new RegExp(String.raw`^[ \t]*(?:[-*+][ \t]+)?(?:\*\*)?${label}(?:\*\*)?[ \t]*:(?:\*\*)?([^\r\n]*)`, 'im');
  return block.match(pattern)?.[1].trim().toLowerCase();
}

function liveTestOutsideCi(block: string): boolean {
  const effects = planField(block, 'Live effects');
  return effects !== undefined && !/^none[.]?$/.test(effects) && !/^yes\b/.test(planField(block, 'Live in CI') ?? '');
}

function indexPlanBlock(result: PlanIds, { prose, raw }: PlanBlock): void {
  const block = prose.join('\n');
  const heading = planHeading.exec(block);
  if (!heading) return;
  const [, level, title] = heading;
  const id = testEntryId.exec(title)?.[1];
  if (liveTestOutsideCi(block)) {
    if (id) result.liveOutsideCi.add(id);
    for (const path of testPaths(raw.join('\n'))) result.livePathsOutsideCi.add(path);
  } else if (id && level === '###') result.ci.add(id);
}

export function testPlanIds(plan: string): PlanIds {
  const result: PlanIds = { ci: new Set(), liveOutsideCi: new Set(), livePathsOutsideCi: new Set() };
  for (const block of planBlocks(plan)) indexPlanBlock(result, block);
  return result;
}

export function citesCiTest(exec: Exec, planIds: PlanIds, evidence = '', howToVerify = ''): boolean {
  const citations = [evidence, howToVerify];
  const tokens = citations.flatMap(text => text.split(/[^\w-]+/));
  if (tokens.some(token => planIds.liveOutsideCi.has(token))) return false;
  if (citations.some(text => /\b(?:outside CI|not run (?:by|in) CI|excluded from CI)\b/i.test(text))) return false;
  const paths = citations.flatMap(testPaths);
  if (paths.some(path => planIds.livePathsOutsideCi.has(path))) return false;
  if (tokens.some(token => planIds.ci.has(token))) return true;
  return paths.some(path => output(exec, 'git', ['cat-file', '-t', `HEAD:${path}`]) === 'blob');
}
