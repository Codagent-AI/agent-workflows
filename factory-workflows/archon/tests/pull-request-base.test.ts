import { afterEach, beforeEach, expect, test } from 'bun:test';
import { publishDraftPr } from '../.shared/lib/pull-request.ts';
import { type Sandbox, createSandbox, ok, requestOf, rule } from './helpers.ts';

let box: Sandbox;
beforeEach(() => {
  box = createSandbox();
});
afterEach(() => box.dispose());

test("a new pull request targets the run's base branch, without reading the remote's default", () => {
  process.env.BASE_BRANCH = 'integration';
  const tools = box.forgeTools([
    rule(['forge', 'pr.view'], ok('pr.view', null)),
    rule(['forge', 'pr.create'], ok('pr.create', { outcome: 'applied', changed: true })),
  ]);
  box.git('remote', 'set-url', 'origin', box.path('missing.git'));
  expect(publishDraftPr(tools, { title: 'Add greeting', block: 'Summary\n' })).toEqual({ ok: true, problems: '' });
  const created = box.calls('archon').find(call => call.args[1] === 'pr.create');
  expect(created && requestOf(created).base).toBe('integration');
});
