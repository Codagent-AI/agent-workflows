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

function planProse(plan: string): string {
  let fence = '';
  const lines: string[] = [];
  for (const line of plan.split(/\r?\n/)) {
    const [, marker, trailing] = /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(line) ?? [];
    if (!fence && !marker) lines.push(line);
    else if (!fence) fence = marker;
    else if (marker?.startsWith(fence) && !trailing.trim()) fence = '';
  }
  return lines.join('\n');
}

function planField(block: string, label: string): string | undefined {
  const pattern = new RegExp(String.raw`^[ \t]*(?:[-*+][ \t]+)?(?:\*\*)?${label}(?:\*\*)?[ \t]*:(?:\*\*)?([^\r\n]*)`, 'im');
  return block.match(pattern)?.[1].trim().toLowerCase();
}

export function testPlanIds(plan: string): PlanIds {
  const result: PlanIds = { ci: new Set(), liveOutsideCi: new Set(), livePathsOutsideCi: new Set() };
  const blocks = planProse(plan).split(/(?=^#{1,3} )/m);
  for (const block of blocks) {
    const id = block.match(/^### ((?:INTEG|E2E)-\d+):/)?.[1];
    if (!id) continue;
    const effects = planField(block, 'Live effects');
    const live = effects !== undefined && !/^none[.]?$/.test(effects);
    const excluded = live && !/^yes\b/.test(planField(block, 'Live in CI') ?? '');
    (excluded ? result.liveOutsideCi : result.ci).add(id);
    if (excluded) for (const path of testPaths(block)) result.livePathsOutsideCi.add(path);
  }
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
