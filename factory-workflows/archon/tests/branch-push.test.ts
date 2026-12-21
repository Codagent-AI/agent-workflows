import { afterEach, beforeEach, expect, test } from 'bun:test';
import { chmodSync } from 'node:fs';
import { acceptancePush, checkPush } from '../.shared/lib/pull-request.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

let box: Sandbox;
let main: string;
let origin: string;
beforeEach(() => {
  box = createSandbox();
  origin = box.addBareOrigin();
  main = box.head();
});
afterEach(() => box.dispose());

function push() {
  return acceptancePush(box.exec, 'draft branch', () => {}, box.path('artifacts'));
}
const remoteHead = (branch: string) => box.gitIn(origin, 'rev-parse', branch);

test('INTEG-7 replaces the base upstream with the pushed feature and leaves main alone', () => {
  box.git('branch', '--set-upstream-to=origin/main', 'feature');
  const head = box.commitFix();
  expect(push().ok).toBe(true);
  expect(box.git('rev-parse', '--abbrev-ref', '@{upstream}')).toBe('origin/feature');
  expect(remoteHead('feature')).toBe(head);
  expect(remoteHead('main')).toBe(main);
});

test('INTEG-7 uses origin when no upstream is configured', () => {
  expect(push().ok).toBe(true);
  expect(box.git('rev-parse', '--abbrev-ref', '@{upstream}')).toBe('origin/feature');
  expect(remoteHead('feature')).toBe(main);
});

test('INTEG-7 refuses the default branch or the recorded PR base', () => {
  box.git('checkout', '-qb', 'main');
  expect(push()).toMatchObject({ ok: false, person: true, problems: expect.stringContaining("base branch 'main'") });
  box.git('checkout', 'feature');
  box.write('artifacts/pull-request.json', '{"base":"feature"}');
  expect(push()).toMatchObject({ ok: false, person: true, problems: expect.stringContaining("base branch 'feature'") });
  expect(remoteHead('main')).toBe(main);
  expect(box.exec('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/feature']).status).toBe(2);
});

test("before the pull request exists, a push refuses the run's base branch and the default branch", () => {
  process.env.BASE_BRANCH = 'feature';
  expect(push()).toMatchObject({ ok: false, person: true, problems: expect.stringContaining("base branch 'feature'") });
  process.env.BASE_BRANCH = 'integration';
  box.git('checkout', '-qb', 'main');
  expect(push()).toMatchObject({ ok: false, person: true, problems: expect.stringContaining("base branch 'main'") });
  expect(remoteHead('main')).toBe(main);
  box.git('checkout', 'feature');
  expect(push().ok).toBe(true);
  expect(remoteHead('feature')).toBe(main);
});

test('INTEG-7 refuses a remote with an unreadable default branch', () => {
  box.gitIn(origin, 'symbolic-ref', 'HEAD', 'refs/heads/missing');
  expect(push()).toMatchObject({ ok: false, person: true, problems: expect.stringContaining('could not read the default branch') });
  expect(box.exec('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/feature']).status).toBe(2);
});

test('INTEG-7 distinguishes a failing hook from rejected credentials', () => {
  box.write('.git/hooks/pre-push', '#!/bin/sh\necho hook failed >&2\nexit 1\n');
  chmodSync(box.path('.git/hooks/pre-push'), 0o755);
  box.git('config', 'core.hooksPath', '.git/hooks');
  const rejected = push();
  expect(rejected).toMatchObject({ ok: false, person: false, problems: expect.stringContaining('hook failed') });
  expect(checkPush(rejected, false).ok).toBe(false);
  expect(() => checkPush(push(), true)).toThrow('hook failed');
  const result = acceptancePush((command, args, options) => args[0] === 'push'
    ? { status: 128, stdout: '', stderr: 'Authentication failed' }
    : box.exec(command, args, options), 'draft branch', () => {});
  expect(result).toMatchObject({ ok: false, person: true, problems: expect.stringContaining('Log in again') });
});

test.each([true, false])('INTEG-7 retries a transient default-branch lookup (recovers: %s)', recovers => {
  const delays: number[] = [];
  const operations: string[] = [];
  let attempts = 0;
  const head = box.commitFix();
  const result = acceptancePush((program, args, options) => {
    operations.push(args[0]);
    if (args[0] === 'ls-remote') {
      attempts++;
      if (!recovers || attempts <= 2) return { status: 128, stdout: '', stderr: 'could not resolve host' };
    }
    return box.exec(program, args, options);
  }, 'draft branch', delay => delays.push(delay), box.path('artifacts'));
  expect(remoteHead('main')).toBe(main);
  if (recovers) {
    expect(attempts).toBe(3);
    expect(delays).toEqual([10_000, 30_000]);
    expect(result.ok).toBe(true);
    expect(remoteHead('feature')).toBe(head);
  } else {
    expect(attempts).toBe(4);
    expect(delays).toEqual([10_000, 30_000, 90_000]);
    expect(result).toMatchObject({ ok: false, person: true, problems: expect.stringContaining('after 3 retries') });
    expect(operations).not.toContain('fetch');
    expect(operations).not.toContain('push');
    expect(box.exec('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/feature']).status).toBe(2);
  }
});
