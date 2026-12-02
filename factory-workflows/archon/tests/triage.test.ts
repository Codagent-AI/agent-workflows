import { mkdirSync } from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { endMaintenanceRun, endRun } from '../.archon/workflows/codagent/.shared/lib/finish-run.ts';
import { changeFolders, checkTriage } from '../.archon/workflows/codagent/.shared/lib/triage.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

let box: Sandbox;
let start: string;
beforeEach(() => {
  box = createSandbox();
  start = box.head();
});
afterEach(() => box.dispose());
const folder = 'openspec/changes/upgrade-vite';
const proceed = { verdict: 'proceed', reason: 'Locally verifiable', changeName: 'upgrade-vite' };
const stop = { verdict: 'stop', reason: 'Add the expected behavior.', changeName: '' };
const artifactDir = () => box.path('artifacts');
const checkout = () => ({ commit: start, dirtyPaths: new Set<string>(), changeFolders: changeFolders() });
const check = (result = proceed, before: ReturnType<typeof checkout> = { ...checkout(), changeFolders: [] }) =>
  checkTriage(box.exec, artifactDir(), before, result);

function writeDefinition(path = folder) {
  box.write(`${path}/.openspec.yaml`, 'schema: spec-driven\nskip_specs: true\n');
  for (const name of ['proposal', 'design', 'test-plan']) box.write(`${path}/${name}.md`, `# ${name}\n`);
}

test('accepts a new maintenance definition without prior OpenSpec setup and binds the generated name', () => {
  expect(box.exists('openspec')).toBe(false);
  writeDefinition();
  expect(check()).toMatchObject({
    ok: true,
    value: { verdict: 'proceed', change_name: 'upgrade-vite', change_dir: folder, artifact_validation_instruction: expect.stringContaining('"upgrade-vite"') },
  });
  expect(JSON.parse(box.read('artifacts/triage.json'))).toEqual({ verdict: 'proceed', reason: proceed.reason });
  expect(box.head()).toBe(start);
});

test('records a clean stop and leaves the checkout and change outputs empty', () => {
  expect(check(stop)).toEqual({
    ok: true, value: { verdict: 'stop', change_name: '', change_dir: '', artifact_validation_instruction: '' },
  });
  expect(JSON.parse(box.read('artifacts/triage.json'))).toEqual({ verdict: 'stop', reason: stop.reason });
  expect(box.head()).toBe(start);
  expect(box.exists('openspec')).toBe(false);
});

test.each(['open', 'archived'])('rejects a name used by an %s change', kind => {
  writeDefinition(kind === 'open' ? folder : 'openspec/changes/archive/2026-11-16-upgrade-vite');
  box.git('add', 'openspec');
  start = box.commit('existing work');
  writeDefinition();
  expect(check()).toMatchObject({ ok: false, problem: expect.stringContaining('already in use') });
});

test.each([
  ['a stray file', 'file.txt', 'outside its change folder'],
  ['an implementation task', `${folder}/tasks.md`, 'unexpected file'],
  ['a spec file', `${folder}/specs/widgets/spec.md`, 'unexpected file'],
  ['a missing skip marker', `${folder}/.openspec.yaml`, 'skip_specs: true'],
])('rejects %s without saving a proceed verdict', (_name, file, diagnostic) => {
  writeDefinition();
  box.write(file, 'schema: spec-driven\n');
  expect(check()).toMatchObject({ ok: false, problem: expect.stringContaining(diagnostic) });
  expect(box.exists('artifacts/triage.json')).toBe(false);
});

test('rejects an unstaged edit outside the change folder even when its path starts similarly', () => {
  const outside = `x${folder}/implementation.ts`;
  box.write(outside, 'original');
  box.git('add', '--', outside);
  start = box.commit('track file outside change folder');

  writeDefinition();
  box.write(outside, 'modified');
  expect(check()).toEqual({
    ok: false, problem: `triage changed a file outside its change folder: ${outside}`,
  });
  expect(box.exists('artifacts/triage.json')).toBe(false);
});

test('rejects an already dirty start rather than attributing existing paths to triage', () => {
  const dirtyStart = { ...checkout(), dirtyPaths: new Set(['file.txt']) };
  expect(checkTriage(box.exec, artifactDir(), dirtyStart, stop)).toMatchObject({
    ok: false, problem: expect.stringContaining('clean worktree'),
  });
});

test('rejects a commit made during triage', () => {
  box.commitFix();
  expect(check()).toMatchObject({ ok: false, problem: expect.stringContaining('HEAD moved') });
});

test('rejects invalid verdict, empty reason and invalid change name', () => {
  expect(check({ ...proceed, verdict: 'retry' }).ok).toBe(false);
  expect(check({ ...stop, reason: '' }).ok).toBe(false);
  expect(check({ ...proceed, changeName: '../wrong' }).ok).toBe(false);
});

test('rejects a stop that leaves changes', () => {
  writeDefinition();
  expect(check(stop)).toMatchObject({ ok: false, problem: expect.stringContaining('stop must leave no') });
});

test('rejects a stop that leaves a new empty change folder', () => {
  const before = checkout();
  mkdirSync(folder, { recursive: true });
  expect(box.git('status', '--porcelain', '--untracked-files=all')).toBe('');
  expect(check(stop, before)).toMatchObject({ ok: false, problem: expect.stringContaining('openspec/changes') });
  expect(box.exists('artifacts/triage.json')).toBe(false);
});

test('accepts a stop that preserves an already empty change folder', () => {
  mkdirSync(folder, { recursive: true });
  expect(check(stop, checkout()).ok).toBe(true);
  expect(box.exists(folder)).toBe(true);
});

test('maintenance finish publishes needs attention and preserves the full triage reason', () => {
  expect(endMaintenanceRun(artifactDir())).toEqual({ outcome: 'succeeded', succeeded: true, reason: '' });
  const reason = 'Add the expected behavior. '.repeat(12).trimEnd();
  expect(check({ ...stop, reason }).ok).toBe(true);
  expect(endMaintenanceRun(artifactDir())).toEqual({
    outcome: 'needs_attention', succeeded: false, reason: `TRIAGE_STOPPED: ${reason}`,
  });
  expect(endRun(artifactDir())).toEqual({ succeeded: true, reason: '' });
});

test('maintenance finish preserves an ordinary failed outcome and its reason', () => {
  box.write('artifacts/review/outcome.json', JSON.stringify({ mode: 'closed', reason: 'Closed without merge' }));
  expect(endMaintenanceRun(artifactDir())).toEqual({
    outcome: 'failed', succeeded: false, reason: 'Closed without merge',
  });
});
