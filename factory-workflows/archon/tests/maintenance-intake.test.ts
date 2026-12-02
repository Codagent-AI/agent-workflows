import { afterEach, beforeEach, expect, test } from 'bun:test';
import { join } from 'node:path';

import { checkForgeAccess } from '../.archon/workflows/codagent/.shared/lib/forge.ts';
import { maintenanceInputs, saveWorkItem } from '../.archon/workflows/codagent/.shared/lib/maintenance-intake.ts';
import { targetKind } from '../.archon/workflows/codagent/.shared/lib/params.ts';
import { createSandbox, failed, type FakeResponse, ok, REPO, requestOf, rule, type Sandbox } from './helpers.ts';

const url = 'https://github.com/owner/repo/issues/55';
const ref = { repo: REPO, number: 55 };
const issue = { kind: 'issue', ref, url, title: 'Upgrade dependencies', body: 'Keep the command working.', state: 'open', author: { login: 'maintainer' } };
const resolved = (kind: string) => ok('resolve', { kind: 'resolved', repo: REPO, subject: { kind, number: 55 } });
let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

const comments = [
  { id: 'C32', body: 'First comment', author: { login: 'contributor' } },
  { id: 'C3', body: 'Second comment', author: null },
  { id: 'C18', body: 'Third comment' },
];
const settings = {
  acceptanceRounds: '3',
  maxRounds: 10,
  acceptanceFixScope: 'local',
  reviewStrategy: 'builtin',
  stopAfter: 'finish',
};

test.each([
  ['', 'empty'], ['  \t\u00a0', 'empty'], [url, 'url'], ['http://example.com/issue', 'url'],
  ['#55', 'number'], ['#55 details', 'text'], ['Upgrade Vite to 7', 'text'],
] as const)('classifies target %p as %s', (target, kind) => {
  expect(targetKind(target)).toBe(kind);
});

test('aggregates missing target and invalid settings before intake', () => {
  expect(maintenanceInputs(' ', { ...settings, acceptanceRounds: '11' }).problems).toEqual([
    'target is required',
    expect.stringContaining('acceptance_rounds'),
  ]);
});

test('rejects an issue URL without a host', () => {
  expect(maintenanceInputs('https://', settings).problems).toEqual([expect.stringContaining('host')]);
});

function read(target: string, view: FakeResponse, history: FakeResponse, resolution?: FakeResponse) {
  const rules = [
    rule(['forge', 'workitem.view'], view),
    rule(['forge', 'workitem.comments'], history),
  ];
  if (resolution) rules.push(rule(['forge', 'resolve'], resolution));
  const { exec, forge } = box.forgeTools(rules);
  return saveWorkItem(exec, forge, box.path('artifacts'), target);
}

test.each([url, '#55'])('reads issue %s and saves ordered, attributed issue data', target => {
  const result = read(target, ok('workitem.view', issue), ok('workitem.comments', { comments }), target === url ? resolved('issue') : undefined);
  const expectedRequest = target === url ? { remote: url, web: true } : { remote: box.git('remote', 'get-url', 'origin') };
  expect(box.calls('archon').map(requestOf)).toEqual([expectedRequest, { ref }, { subject: { kind: 'issue', ref } }]);
  expect(result).toEqual({ ok: true, value: { source_url: url, work_item_file: box.path('artifacts/work-item.md') } });
  const report = box.read('artifacts/work-item.md');
  for (const value of [issue.title, issue.body, issue.state, issue.author.login, url]) expect(report).toContain(value);
  expect(report.match(/## Comment by (.+)\n\n(.+)/g)).toEqual([
    '## Comment by contributor\n\nFirst comment',
    '## Comment by unknown\n\nSecond comment',
    '## Comment by unknown\n\nThird comment',
  ]);
  expect(box.read('artifacts/work-item-url.txt').trim()).toBe(url);
});

test('saves plain text verbatim without forge calls or an issue URL artifact', () => {
  const target = 'Upgrade Vite to 7\nKeep the existing config.';
  const { exec, forge } = box.forgeTools([]);
  const result = saveWorkItem(exec, forge, box.path('artifacts'), target);
  expect(result).toMatchObject({ ok: true, value: { source_url: '' } });
  expect(box.read('artifacts/work-item.md')).toContain(target);
  expect(box.exists('artifacts/work-item-url.txt')).toBe(false);
  expect(box.calls('archon')).toEqual([]);
});

const noComments = ok('workitem.comments', { comments: [] });
const viewIssue = ok('workitem.view', issue);
test.each([
  ['PR URL', { target: url, resolution: resolved('pr') }, 'not an issue'],
  ['repo URL', { target: url, resolution: ok('resolve', { kind: 'resolved', repo: REPO }) }, 'not an issue'],
  ['unknown URL', { target: url, resolution: ok('resolve', { kind: 'none' }) }, 'not an issue'],
  ['PR number', { view: ok('workitem.view', { ...issue, kind: 'pr' }) }, 'not an issue'],
  ['missing issue', { view: failed('not_found', 'issue 55 disappeared') }, 'issue 55 disappeared'],
  ['unreadable comments', { history: failed('authorization', 'cannot read comments') }, 'cannot read comments'],
] as const)('fails and leaves no work item after %s', (_name, response, diagnostic) => {
  const { target = '#55', resolution, view = viewIssue, history = noComments } = {
    target: undefined, resolution: undefined, view: undefined, history: undefined, ...response,
  };
  box.write('artifacts/work-item.md', 'stale');
  box.write('artifacts/work-item-url.txt', 'stale');
  expect(read(target, view, history, resolution)).toMatchObject({ ok: false, problem: expect.stringContaining(diagnostic) });
  expect(box.exists('artifacts/work-item.md')).toBe(false);
  expect(box.exists('artifacts/work-item-url.txt')).toBe(false);
});

function check(target: string, ...replies: FakeResponse[]) {
  box.forgeTools([
    rule(['forge', 'check'], ...replies),
    rule(['forge', 'actor.self'], ok('actor.self', { actor: { type: 'user' } })),
  ]);
  box.git('remote', 'set-url', 'origin', 'git@github.com:owner/repo.git');
  const { output } = maintenanceInputs(target, settings);
  const operations = output.extra_operations.split(',').filter(Boolean);
  return checkForgeAccess(
    box.exec,
    { ARCHON_CLI_COMMAND: JSON.stringify([join(box.binDir, 'archon')]) },
    false,
    operations.length > 0 ? { host: output.issue_host, operations } : undefined
  );
}

const access = ok('check', { plugin: { name: 'test', version: '1' } });
const checkRequests = () => box.calls('archon').filter(call => call.args[1] === 'check').map(requestOf);

test.each([url, '#55', 'Upgrade Vite to 7'])('checks delivery and only applicable issue operations for %s', target => {
  expect(check(target, access).ok).toBe(true);
  const requests = checkRequests();
  expect(requests).toHaveLength(1);
  expect(requests[0].host).toBe('github.com');
  const operations = requests[0].operations as string[];
  expect(operations).toContain('pr.create');
  expect(operations.filter(op => op === 'workitem.comments')).toHaveLength(1);
  expect(operations.includes('workitem.view')).toBe(!target.startsWith('Upgrade'));
  expect(operations.includes('resolve:subject')).toBe(target === url);
});

test('checks issue capabilities on the issue host and reports missing web resolution before intake', () => {
  expect(check('https://tracker.example/project/55', access, failed('unsupported_op', 'missing resolve:subject')))
    .toMatchObject({ ok: false, problems: expect.stringContaining('resolve:subject') });
  expect(checkRequests()).toEqual([
    { host: 'github.com', operations: expect.arrayContaining(['pr.create']) },
    { host: 'tracker.example', operations: ['workitem.view', 'workitem.comments', 'resolve:subject'] },
  ]);
  expect(box.calls('archon').map(call => call.args[1])).toEqual(['check', 'check']);
  expect(box.exists('artifacts/work-item.md')).toBe(false);
});
