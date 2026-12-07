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

export function testPlanIds(plan: string): ReadonlySet<string> {
  return new Set(Array.from(plan.matchAll(/^### ((?:INTEG|E2E)-\d+):/gm), ([, id]) => id));
}

export function citesCiTest(exec: Exec, planIds: ReadonlySet<string>, evidence = '', howToVerify = ''): boolean {
  const citations = [evidence, howToVerify];
  if (citations.some(text => /\b(?:outside CI|not run (?:by|in) CI|excluded from CI)\b/i.test(text))) return false;
  if (citations.some(text => text.split(/[^\w-]+/).some(token => planIds.has(token)))) return true;
  const paths = citations.flatMap(text => text.match(/[\w./-]+\.[\w]+/g) ?? []);
  return paths.map(path => path.replace(/^\.\//, '')).some(path =>
    isTestPath(path) && output(exec, 'git', ['cat-file', '-t', `HEAD:${path}`]) === 'blob');
}
