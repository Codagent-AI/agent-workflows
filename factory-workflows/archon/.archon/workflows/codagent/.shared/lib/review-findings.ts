import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { Exec } from './exec.ts';
import { resolveTarget, type LinkContext, type TargetLink } from './review-links.ts';
import type { Item, RequiredItem, Tier } from './review-inventory.ts';
import { readJson } from './run-files.ts';

export interface Finding { round: number; tier: Tier; item: Item }

export const findingsPath = (dir: string) => join(dir, 'review/findings.json');
export const readFindings = (dir: string) => readJson<Finding[]>(findingsPath(dir), []);
export const findingSource = (code: string) => code.startsWith('finding:');

function fileBasis(exec: Exec, target: string): unknown {
  const match = /^([^:#]+?)(?:#L(\d+)(?:-L(\d+))?)?$/.exec(target);
  if (!match) return [target, null];
  const [, file, start, end] = match;
  const text = exec('git', ['show', `HEAD:${file}`]);
  if (text.status !== 0) return [target, null];
  if (!start) return [target, text.stdout];
  const lines = text.stdout.replace(/\n$/, '').split('\n');
  if (Number(end ?? start) > lines.length) return [target, null];
  return [target, lines.slice(Number(start) - 1, Number(end ?? start))];
}

export function withFindingBasis(exec: Exec, item: Item): Item {
  const content = item.links.map(link => fileBasis(exec, link.target));
  const basis = createHash('sha256').update(JSON.stringify(content)).digest('hex');
  return { ...item, basis };
}

export function withMovedFindingBasis(context: LinkContext, item: Item, previousLinks: TargetLink[]): Item {
  const links = [...item.links];
  const seen = new Set(links.map(link => link.target));
  for (const link of previousLinks) {
    if (seen.has(link.target) || 'href' in resolveTarget(link.target, context)) continue;
    seen.add(link.target);
    links.push(link);
  }
  return withFindingBasis(context.exec, { ...item, links });
}

export function requiredFindings(context: LinkContext): RequiredItem[] {
  return readFindings(context.dir).map(({ tier, item }) => ({ tier, item: {
    ...withFindingBasis(context.exec, item),
    links: item.links.filter(link => 'href' in resolveTarget(link.target, context)),
  } }));
}
