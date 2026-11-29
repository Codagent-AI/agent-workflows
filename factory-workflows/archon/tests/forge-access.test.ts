import { afterEach, beforeEach, expect, test } from 'bun:test';
import { join } from 'node:path';

import { checkForgeAccess, interpret } from '../.archon/workflows/codagent/.shared/lib/forge.ts';
import { createSandbox, failed, type FakeResponse, ok, REPO, requestOf, rule, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

const newOps = ['pr.threads', 'workitem.comments', 'pr.thread.reply', 'pr.thread.resolve', 'actor.self'];
const ready = ok('check', { plugin: { name: 'github', version: '0.15' }, credentialSource: 'test token' });
const actor = (fields: object) => ok('actor.self', { repo: REPO, actor: { host: REPO.host, id: '2', login: 'octocat', ...fields } });

function check(wait: boolean, access: FakeResponse, account: FakeResponse = actor({ type: 'user' })) {
  box.forgeTools([
    rule(['forge', 'check'], access),
    rule(['forge', 'metadata'], ok('metadata', { mutationConditions: { 'pr.merge': ['head'] } })),
    rule(['forge', 'actor.self'], account),
  ]);
  box.git('remote', 'set-url', 'origin', 'git@github.com:owner/repo.git');
  return checkForgeAccess(box.exec, { ARCHON_CLI_COMMAND: JSON.stringify([join(box.binDir, 'archon')]) }, wait);
}

test.each([true, false])('INTEG-2 preflight requests the thread capabilities with review wait %p', wait => {
  const result = check(wait, ready);
  expect(result).toMatchObject({ ok: true, message: 'forge ready: github 0.15 serves github.com, credential from test token' });
  const calls = box.calls('archon');
  const operations = requestOf(calls[0]).operations as string[];
  for (const op of newOps) expect(operations).toContain(op);
  expect(operations.includes('pr.merge')).toBe(wait);
  expect(operations.includes('workitem.create')).toBe(wait);
  const self = calls.find(call => call.args[1] === 'actor.self');
  expect(self && requestOf(self)).toEqual({ repo: REPO });
});

test.each([...newOps, 'pr.merge', 'workitem.create'])('INTEG-2 preflight names missing capability %s', op => {
  expect(check(true, failed('unsupported_op', `missing ${op}`))).toMatchObject({ ok: false, problems: expect.stringContaining(op) });
  expect(box.calls('archon').map(call => call.args[1])).toEqual(['check']);
});

test.each([
  ['null type', actor({ type: null }), true, ''],
  ['missing type', actor({}), false, 'archon plugin update'],
  ['GitHub App authorization refusal', failed('authorization', 'App token cannot read itself'), true, ''],
  ['other refusal', failed('forge_error', 'lookup failed'), false, 'lookup failed'],
  ['unpersisted authorization refusal', { ...failed('authorization', 'App token cannot read itself'), status: 2 }, false, 'audit could not be persisted'],
] as const)('INTEG-2 distinguishes %s from an old actor schema', (_name, account, passes, reason) => {
  const result = check(false, ready, account);
  expect(result.ok).toBe(passes);
  if (passes) expect(result.problems).toBe('');
  else expect(result.problems).toContain(reason);
});

test('preflight fails when the branch remote has no URL', () => {
  const result = checkForgeAccess(box.exec, { ARCHON_CLI_COMMAND: '["archon"]' });
  expect(result).toMatchObject({ ok: false, problems: expect.stringContaining("remote 'origin' has no URL") });
});

test.each(['refused', 'verification_failed', 'outcome_unknown'])('forge reports %s and its possible write effects', outcome => {
  const response = failed('forge_error', 'write failed', { outcome, leaveBehind: 'a reply' });
  expect(interpret('pr.thread.reply', 1, response.stdout ?? '', '')).toMatchObject({
    ok: false, kind: 'forge_error', problem: `forge pr.thread.reply ${outcome}: write failed (may remain on the forge: a reply)`,
  });
});

test('forge treats success with an unpersisted audit as a failure', () => {
  const response = ok('pr.thread.reply', {});
  expect(interpret('pr.thread.reply', 2, response.stdout ?? '', '')).toMatchObject({
    ok: false, problem: expect.stringContaining('audit could not be persisted; check the forge before retrying'),
  });
});
