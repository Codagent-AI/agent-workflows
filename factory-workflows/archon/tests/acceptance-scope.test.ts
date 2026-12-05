import { afterEach, beforeEach, expect, test } from 'bun:test';
import { rmSync } from 'node:fs';
import { createSandbox, type Sandbox, scriptPath } from './helpers.ts';
import { acceptanceChanges } from '../.archon/workflows/codagent/.shared/lib/review-revisions.ts';

let box: Sandbox;
let start: string;
const folder = 'openspec/changes/demo';
const artifacts = () => box.path('artifacts');
const tested = 'artifacts/acceptance-tested-revision.txt';

beforeEach(() => {
  box = createSandbox();
  start = box.head();
  box.write('artifacts/pull-request.json', JSON.stringify({ base: 'main' }));
  box.write(tested, start);
  box.git('init', '--bare', box.path('origin.git'));
  box.git('remote', 'add', 'origin', box.path('origin.git'));
  box.git('push', 'origin', 'HEAD:refs/heads/main');
  box.git('fetch', 'origin');
});
afterEach(() => box.dispose());

function script(name: string, input: Record<string, string>) {
  const env = { ...process.env, ARTIFACTS_DIR: artifacts(), ...input };
  const result = Bun.spawnSync([process.execPath, scriptPath(name)], { cwd: box.dir, env });
  expect(result.exitCode).toBe(0);
  return JSON.parse(result.stdout.toString());
}

const reset = (previous: string) =>
  script('reset-round-evidence', { INPUTS_PREVIOUS_ROUND: previous, INPUTS_ROUNDS: '4' });

function prepare(mode: string) {
  box.write('artifacts/review/state.json', JSON.stringify({ last_reviewed: start, cycles: [], findings: [], next_id: 1 }));
  return script('prepare-review', { INPUTS_MODE: mode, INPUTS_PLACE: mode, INPUTS_START: start, INPUTS_CHANGE_DIR: folder });
}

function baseCommit(conflict = false) {
  box.git('checkout', '-qb', 'main', start);
  box.write('docs.md', 'new base docs');
  if (conflict) box.write('file.txt', 'base conflict');
  box.git('add', 'docs.md', 'file.txt');
  const base = box.commit('base changes');
  box.git('push', 'origin', 'main');
  box.git('update-ref', 'refs/remotes/origin/main', start);
  box.git('checkout', 'feature');
  return base;
}

test('INTEG-5 scopes later acceptance and round reviews around a stale base merge', () => {
  const feature = box.commitFix('feature conflict');
  const base = baseCommit(true);
  expect(box.exec('git', ['merge', '--no-ff', base]).status).not.toBe(0);
  box.write('file.txt', 'merged resolution');
  box.git('add', 'file.txt');
  const merge = box.commit('resolve conflict');
  box.write('product.ts', 'committed');
  box.git('add', 'product.ts');
  const product = box.commit('change product');
  const changes = reset('1').own_changes.split('\n');
  expect(changes.map((line: string) => line.split(' ')[0])).toEqual([feature, merge, product]);
  expect(changes[2]).toContain('change product');
  box.write('product.ts', 'working change');
  box.write('file.txt', 'working conflict resolution');
  box.write(`${folder}/proposal.md`, 'tracked definition');
  box.git('add', `${folder}/proposal.md`);
  for (const mode of ['acceptance', 'feedback']) {
    const result = prepare(mode);
    expect(result.revisions.split('\n')).toEqual([feature, merge, product]);
    expect(result.files.split('\n').sort()).toEqual(['file.txt', 'product.ts']);
  }
});

test('INTEG-5 clean merge alone needs no review and tracked uncommitted product code does', () => {
  const base = baseCommit();
  box.git('merge', '--no-ff', '--no-edit', base);
  expect(prepare('acceptance')).toMatchObject({ files: '', needed: false });
  box.write('file.txt', 'working change');
  expect(prepare('acceptance')).toMatchObject({ files: 'file.txt', needed: true });
});

test('INTEG-5 first round and unusable tested revisions start successfully without revisions', () => {
  expect(reset('')).toMatchObject({ round: 1, own_changes: '' });
  rmSync(box.path(tested));
  for (const value of [undefined, '', 'missing-revision']) {
    if (value !== undefined) box.write(tested, value);
    const result = reset('1');
    expect(result).toMatchObject({ round: 2, own_changes: '' });
    expect(result.scope_reason).toContain('unreadable');
  }
});

test('INTEG-5 unreachable base uses the cached ref', () => {
  const base = baseCommit();
  box.git('fetch', 'origin');
  box.git('merge', '--no-ff', '--no-edit', base);
  const feature = box.commitFix('own product change');
  box.git('remote', 'set-url', 'origin', box.path('missing.git'));
  const scope = acceptanceChanges(box.exec, artifacts(), 2);
  expect(scope.own_changes).toContain(feature);
  expect(scope.own_changes.split('\n').map(line => line.split(' ')[0])).not.toContain(base);
  expect(JSON.parse(box.read('artifacts/review/base-refresh.json')).ok).toBe(false);
});

test('retest numbering starts at one and remains stable on resume', () => {
  const retest = (reviewRound: string) => script('prepare-retest', { INPUTS_REVIEW_ROUND: reviewRound });
  expect(retest('2')).toEqual({ round: 1 });
  expect(retest('2')).toEqual({ round: 1 });
  expect(retest('3')).toEqual({ round: 2 });
  expect(box.read('artifacts/acceptance-round-number.txt')).toBe('2');
});
