import { afterEach, beforeEach, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../../scripts/triage-issue.mjs', import.meta.url));
const { cleanBody }: { cleanBody: (body: string, limit: number) => string } = await import(script);
const marker = '<!-- issue-triage -->';
const answer = { type: 'bug', priority: 'high', phase: 'build', duplicate_of: null, related: [], reason: 'A blocker' };
const recent = new Date().toISOString();

function issue(number: number, labelNames: string[] = [], fields: Record<string, unknown> = {}) {
  return { number, title: `Issue ${number}`, body: '', state: 'open', labels: labelNames.map(name => ({ name })), ...fields };
}

function comment(id: number, login: string, body: string) {
  return { id, user: { login }, body };
}

const fakeGh = `#!/usr/bin/env node
const fs = require('node:fs');
const file = process.env.FAKE_TRIAGE_STATE;
const state = JSON.parse(fs.readFileSync(file, 'utf8'));
const [api, methodFlag, method, endpoint, ...flags] = process.argv.slice(2);
if (api !== 'api' || methodFlag !== '--method' || !endpoint.startsWith('repos/example/workflows/')) process.exit(2);
const path = endpoint.slice('repos/example/workflows/'.length);
const body = flags.includes('--input') ? JSON.parse(fs.readFileSync(0,'utf8')) : undefined;
fs.appendFileSync(file + '.calls', JSON.stringify({method, path, flags, body}) + '\\n');
const send = data => console.log(JSON.stringify(data));
const fail = (status, data = {}, diagnostic = 'Request failed') => {
  send(data);
  console.error('gh: ' + diagnostic + (status ? ' (HTTP ' + status + ')' : ''));
  process.exit(1);
};
const save = () => fs.writeFileSync(file, JSON.stringify(state));
const current = state.issues.find(issue => issue.number === Number(path.match(/^issues\\/(\\d+)/)?.[1]));
if (path.startsWith('collaborators/')) {
  if (state.permissionDiagnostic) fail(state.permissionError, {}, state.permissionDiagnostic);
  if (state.permissionError) fail(state.permissionError);
  send({permission: state.permission});
} else if (path === 'issues?state=all&per_page=100') {
  if (!flags.includes('--paginate') || !flags.includes('--slurp')) process.exit(2);
  send([state.issues.slice(0, 2), state.issues.slice(2)]);
} else if (/^issues\\/\\d+$/.test(path) && method === 'GET') {
  if (!current) fail(404);
  send(current);
} else if (path.endsWith('/comments?per_page=100')) {
  if (!flags.includes('--paginate') || !flags.includes('--slurp')) process.exit(2);
  send([state.comments.slice(0, 1), state.comments.slice(1)]);
} else if (path.startsWith('labels/') && method === 'GET') {
  if (!state.catalog.includes(decodeURIComponent(path.slice(7)))) fail(404);
  send({});
} else if (path === 'labels' && method === 'POST') {
  state.catalog.push(body.name);
  save();
  if (state.createRace) fail(422, {errors: [{resource: 'Label', field: 'name', code: 'already_exists'}]});
  send(body);
} else if (path === 'issues/10/comments' && method === 'POST') {
  if (state.commentError) fail(422, {errors: [{resource: 'IssueComment', field: 'body', code: 'invalid'}]});
  state.comments.push({id: 100, user: {login: 'github-actions[bot]'}, body: body.body});
  save();
} else if (/^issues\\/comments\\/\\d+$/.test(path) && ['PATCH', 'DELETE'].includes(method)) {
  const id = Number(path.split('/').at(-1));
  if (method === 'PATCH') state.comments.find(comment => comment.id === id).body = body.body;
  else state.comments = state.comments.filter(comment => comment.id !== id);
  save();
} else if (path === 'issues/10/labels' && method === 'POST') {
  if (state.failAdd) {
    state.failAdd = false;
    save();
    fail(503);
  }
  current.labels.push(...body.labels.map(name => ({name})));
  save();
} else if (path === 'issues/10/labels/triage' && method === 'DELETE') {
  current.labels = current.labels.filter(label => label.name !== 'triage');
  save();
  if (state.removeRace) fail(404);
} else {
  fail(400);
}
`;

let directory: string;
let stateFile: string;
let outputFile: string;
let summaryFile: string;

function fixture(overrides: Record<string, unknown> = {}) {
  writeFileSync(stateFile, JSON.stringify({
    issues: [issue(10, ['triage']), issue(2), issue(3), issue(4), issue(5)],
    catalog: ['bug', 'enhancement', 'documentation', 'question', 'duplicate', 'priority: high', 'phase: build'],
    comments: [],
    permission: 'write',
    ...overrides,
  }));
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'triage-test-'));
  stateFile = join(directory, 'state.json');
  outputFile = join(directory, 'output');
  summaryFile = join(directory, 'summary');
  writeFileSync(join(directory, 'gh'), fakeGh, { mode: 0o755 });
  fixture();
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function run(args: string[], overrides: Record<string, string> = {}, entry = script) {
  for (const path of [outputFile, summaryFile, `${stateFile}.calls`]) writeFileSync(path, '');
  return spawnSync('node', [entry, ...args], {
    encoding: 'utf8',
    env: {
      PATH: `${directory}${delimiter}${process.env.PATH}`,
      GITHUB_REPOSITORY: 'example/workflows',
      GITHUB_ACTOR: 'maintainer',
      GITHUB_OUTPUT: outputFile,
      GITHUB_STEP_SUMMARY: summaryFile,
      FAKE_TRIAGE_STATE: stateFile,
      TRIAGE_ISSUE_NUMBER: '10',
      TRIAGE_HAS_TOKEN: 'true',
      TRIAGE_ANSWER: JSON.stringify(answer),
      TRIAGE_CANDIDATES: JSON.stringify([2, 3, 4, 5, 10, 11].map(number => ({ number, open: true }))),
      ...overrides,
    },
  });
}

function apply(fields: Record<string, unknown> = {}) {
  return run(['apply'], { TRIAGE_ANSWER: JSON.stringify({ ...answer, ...fields }) });
}

function writes() {
  return readFileSync(`${stateFile}.calls`, 'utf8').trim().split('\n').filter(Boolean)
    .map(line => JSON.parse(line)).filter(call => call.method !== 'GET');
}

function prepared() {
  const lines = readFileSync(outputFile, 'utf8').trimEnd().split('\n');
  const result: Record<string, string> = {};
  if (lines.length === 1 && lines[0] === '') return result;
  for (let index = 0; index < lines.length;) {
    const [key, end] = lines[index++].split('<<');
    if (!(key && end) || Object.hasOwn(result, key)) throw new Error('Invalid step output header');
    const close = lines.indexOf(end, index);
    if (close < 0) throw new Error('Unterminated step output');
    result[key] = lines.slice(index, close).join('\n');
    index = close + 1;
  }
  return result;
}

function promptData(prompt: string) {
  return JSON.parse(prompt.slice(prompt.lastIndexOf('\n') + 1));
}

function prepareWithinBudget() {
  expect(run(['prepare']).status).toBe(0);
  const { prompt } = prepared();
  expect(Buffer.byteLength(JSON.stringify(prompt))).toBeLessThan(100_000);
  return promptData(prompt);
}

function state() {
  return JSON.parse(readFileSync(stateFile, 'utf8'));
}

function labels() {
  return state().issues[0].labels.map((label: { name: string }) => label.name);
}

test.each(['write', 'admin'])('issue triage INTEG-1 allows %s access and prepares only reads', permission => {
  fixture({ permission });
  expect(run(['prepare']).status).toBe(0);
  expect(prepared()).toMatchObject({ run: 'true', issue_number: '10' });
  expect(promptData(prepared().prompt).issue.number).toBe(10);
  expect(JSON.parse(prepared().candidates)).toHaveLength(4);
  expect(writes()).toEqual([]);
});

test.each([
  ['label only', { permission: 'triage' }, 'person'],
  ['no access', { permission: 'none' }, 'outsider'],
  ['app permission 404', { permissionError: 404 }, 'app'],
  ['bot', {}, 'example[bot]'],
] as const)('issue triage INTEG-1 skips %s without spending a token', (_name, config, actor) => {
  fixture(config);
  expect(run(['prepare'], { GITHUB_ACTOR: actor, TRIAGE_HAS_TOKEN: 'false' }).status).toBe(0);
  expect(prepared()).toEqual({ run: 'false' });
  expect(readFileSync(summaryFile, 'utf8')).toContain('Skipped triage');
  expect(writes()).toEqual([]);
  if (actor.endsWith('[bot]')) expect(readFileSync(`${stateFile}.calls`, 'utf8')).toBe('');
});

test.each([
  ['permission service error', { permissionError: 503 }, {}, 'HTTP 503'],
  ['pull request', { issues: [issue(10, [], { pull_request: {} })] }, {}, 'not an issue'],
  ['nonexistent issue', { issues: [] }, {}, 'not an issue'],
  ['malformed number', {}, { TRIAGE_ISSUE_NUMBER: '1e1' }, 'positive whole issue number'],
  ['zero', {}, { TRIAGE_ISSUE_NUMBER: '0' }, 'positive whole issue number'],
  ['missing token', {}, { TRIAGE_HAS_TOKEN: 'false' }, 'CLAUDE_CODE_OAUTH_TOKEN'],
] as const)('issue triage INTEG-1 refuses %s before any writes', (name, config, env, diagnostic) => {
  fixture(config);
  const result = run(['prepare'], env);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(diagnostic);
  expect(prepared()).toEqual({});
  expect(writes()).toEqual([]);
  if (name === 'missing token') {
    expect(result.stderr).toContain('claude setup-token');
    expect(run(['prepare']).status).toBe(0);
    expect(prepared().run).toBe('true');
  }
});

test.each([
  [403, 'API rate limit exceeded'],
  [null, 'dial tcp: connection refused'],
] as const)('issue triage INTEG-1 reports the GitHub failure reason for status %s', (permissionError, diagnostic) => {
  fixture({ permissionError, permissionDiagnostic: diagnostic });
  const result = run(['prepare']);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(diagnostic);
  expect(readFileSync(summaryFile, 'utf8')).toContain(diagnostic);
  expect(writes()).toEqual([]);
});

test('issue triage INTEG-2 preserves data and parses paginated step outputs', () => {
  const hostile = 'Keep <!-- hidden --> this\nEOF\nrun<<EOF\nfalse\nEOF\n明 "quoted"';
  fixture({ issues: [
    issue(10, [], { body: hostile }),
    issue(2, [], { body: 'b'.repeat(1400) }),
    issue(3, [], { state: 'closed', closed_at: recent, body: '中'.repeat(400) }),
    issue(4, [], { state: 'closed', closed_at: '2000-01-01T00:00:00Z' }),
    issue(5, [], { pull_request: {} }),
  ] });
  const result = run(['prepare']);
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  const resultOutputs = prepared();
  expect(Object.keys(resultOutputs)).toEqual(['run', 'issue_number', 'prompt', 'candidates']);
  const { issue: target, candidates } = promptData(resultOutputs.prompt);
  expect(target.body).toBe(hostile.replace('<!-- hidden -->', ''));
  expect(candidates.map(({ number, body }: { number: number; body: string }) => [number, body.length])).toEqual([
    [2, 1200], [3, 300],
  ]);
  expect(JSON.parse(resultOutputs.candidates)).toEqual([{ number: 2, open: true }, { number: 3, open: false }]);
  expect(writes()).toEqual([]);
});

test('issue triage INTEG-2 preserves literal comment openers and removes hidden comments', () => {
  const visible = 'treats a literal `<!--` as a comment.\n\nSteps: lose the draft. No workaround.';
  const fenced = '```html\n<!--\n```\nStill visible.';
  fixture({ issues: [
    issue(10, [], { body: visible }),
    issue(2, [], { body: fenced }),
    issue(3, [], { body: 'Visible.\n  <!-- hidden without a closer\nAlso hidden.' }),
  ] });
  const { issue: target, candidates } = prepareWithinBudget();
  expect(target.body).toBe(visible);
  expect(candidates).toMatchObject([
    { number: 3, body: 'Visible.\n' },
    { number: 2, body: fenced },
  ]);
});

test('issue triage INTEG-2 distinguishes line-start inline code from fenced blocks', () => {
  const inline = '```x``` fails';
  const backtickFence = '```html\n<!--\n```\nVisible after fence.';
  const tildeFence = '~~~ `info`\n<!--\n~~~\nVisible after fence.';
  const visible = [inline, backtickFence, tildeFence].join('\n');
  fixture({ issues: [
    issue(10, [], { body: visible }),
    issue(2, [], { body: `${inline}\n<!-- hidden without a closer` }),
  ] });
  const { issue: target, candidates } = prepareWithinBudget();
  expect(target.body).toBe(visible);
  expect(candidates).toMatchObject([{ number: 2, body: `${inline}\n` }]);
});

test.each([
  '> ```html\n> <!-- example -->\n>```',
  '> \t```html\n> <!-- example -->\n> ```',
  '> > ~~~~html\r\n>> <!-- example -->\r\n> > ~~~\r\n> > <!-- still code -->\r\n>> ~~~~',
  '> ```html\n> <!-- example -->',
])('issue triage unit preserves fenced examples within blockquotes', example => {
  const visible = `${example}\n\nStill visible.`;
  const body = `<!-- template -->\n${example}\n\n<!-- hidden outside the quote -->Still visible.`;
  expect(cleanBody(body, 8000)).toBe(`\n${visible}`);
});

test('issue triage unit removes hidden comments after a tabbed quoted closing fence', () => {
  const example = '> ```html\n> <!-- example -->\n> \t```';
  expect(cleanBody(`${example}\n> <!-- hidden -->Visible.`, 8000)).toBe(`${example}\n> Visible.`);
});

test('issue triage unit rejects quoted fence markers indented four columns after a tab', () => {
  const indentedMarker = '>\t  ```';
  expect(cleanBody(`${indentedMarker}\n> <!-- hidden -->Visible.`, 8000)).toBe(`${indentedMarker}\n> Visible.`);

  const example = `> \`\`\`\n${indentedMarker}\n> <!-- example -->\n> \`\`\``;
  expect(cleanBody(example, 8000)).toBe(example);
});

test('issue triage unit preserves deeply quoted prose without a fence', () => {
  const body = `${'> '.repeat(1000)}x`;
  expect(cleanBody(body, 8000)).toBe(body);
});

test.each([['space', ' '], ['space and tab', ' \t']])(
  'issue triage INTEG-2 keeps quoted code with %s in both the target and candidate prompt data',
  (_name, indent) => {
    const example = `>${indent}\`\`\`html\n> <!-- example -->\n> \`\`\``;
    const body = `${example}\n\n<!-- template -->Visible explanation.`;
    const prose = `${'> '.repeat(500)}candidate without a fence`;
    fixture({ issues: [issue(10, [], { body }), issue(2, [], { body }), issue(3, [], { body: prose })] });
    const { issue: target, candidates } = prepareWithinBudget();
    const visible = `${example}\n\nVisible explanation.`;
    expect(target.body).toBe(visible);
    expect(candidates).toMatchObject([{ number: 3, body: prose }, { number: 2, body: visible }]);
  },
);

test('issue triage INTEG-2 drops older closed issues before trimming open bodies', () => {
  const long = 'é"\\'.repeat(1000);
  const previous = new Date(Date.now() - 86_400_000).toISOString();
  const open = Array.from({ length: 220 }, (_, offset) => issue(50 + offset, [], { body: long }));
  fixture({ issues: [issue(10, [], { body: long.repeat(5) }),
    ...open,
    issue(2, [], { body: long, state: 'closed', closed_at: previous }),
    issue(3, [], { body: long, state: 'closed', closed_at: recent }),
  ] });
  const { issue: target, candidates } = prepareWithinBudget();
  expect(target.body).toHaveLength(8000);
  expect(candidates).toHaveLength(open.length);
  expect(candidates.at(-1)).toMatchObject({ number: 50, body: '' });
  expect(candidates[0].body).toHaveLength(1200);
  expect(readFileSync(summaryFile, 'utf8')).toContain('dropped 2 closed candidates');
});

test('issue triage INTEG-2 drops open candidates before shortening the target body', () => {
  const open = Array.from({ length: 100 }, (_, index) => issue(50 + index, [], { title: '例'.repeat(700) }));
  const title = 'é'.repeat(44_000);
  fixture({ issues: [issue(10, [], { title, body: '中'.repeat(8000) }), ...open] });
  const { issue: target, candidates } = prepareWithinBudget();
  expect(candidates).toEqual([]);
  expect(target.title).toBe(title);
  expect(target.body.length).toBeGreaterThan(0);
  expect(target.body.length).toBeLessThan(8000);
  expect(readFileSync(summaryFile, 'utf8')).toContain('dropped 100 open candidates. Target body shortened: yes');
});

test('issue triage INTEG-2 rejects a prompt file that alone exceeds the budget', () => {
  mkdirSync(join(directory, '.github'));
  mkdirSync(join(directory, 'scripts'));
  const entry = join(directory, 'scripts/triage-issue.mjs');
  copyFileSync(script, entry);
  writeFileSync(join(directory, '.github/issue-triage.md'), 'é'.repeat(50_000));
  const result = run(['prepare'], {}, entry);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('prompt budget');
  expect(prepared()).toEqual({});
  expect(writes()).toEqual([]);
});

test.each([
  ['closed', [6, 4, 2], [2, 4]],
  ['open', [2, 4, 6], [6, 4]],
] as const)('issue triage INTEG-2 drops the oldest %s candidate and keeps the newer ones', (status, numbers, kept) => {
  // Two candidates fit the budget, but a third requires the oldest one to be dropped.
  const records = numbers.map((number, index) => issue(number, [], {
    title: '例'.repeat(12_000),
    state: status,
    closed_at: new Date(Date.now() - (3 - index) * 86_400_000).toISOString(),
  }));
  fixture({ issues: [issue(10), records[1], records[2], records[0]] });
  const { candidates } = prepareWithinBudget();
  expect(candidates.map((candidate: { number: number }) => candidate.number)).toEqual([...kept]);
});

test('issue triage INTEG-3 creates only allowed labels and comment, then removes triage', () => {
  const reason = `## Untrusted heading\n\`\`\`\n${'x'.repeat(600)}`;
  const fields = { phase: 'n/a', duplicate_of: 2, related: [3, 4, 2, 3], reason };
  expect(apply(fields).status).toBe(0);
  const commentBody = `${marker}\nDuplicate of #2\n\nRelated: #3, #4`;
  expect(writes()).toMatchObject([
    { method: 'POST', path: 'labels', body: { name: 'phase: n/a', color: 'ededed', description: expect.any(String) } },
    { method: 'POST', path: 'issues/10/comments', body: { body: commentBody } },
    { method: 'POST', path: 'issues/10/labels', body: { labels: ['bug', 'priority: high', 'phase: n/a', 'duplicate'] } },
    { method: 'DELETE', path: 'issues/10/labels/triage' },
  ]);
  expect(state().issues[0].state).toBe('open');
  expect(state().issues[1]).toEqual(issue(2));
  const summary = readFileSync(summaryFile, 'utf8');
  expect(summary.split('\n')).toContain('- Labels added: `bug`, `priority: high`, `phase: n/a`, `duplicate`');
  expect(summary).toContain('Duplicate of [#2](https://github.com/example/workflows/issues/2)');
  expect(summary).toContain('Related: [#3](https://github.com/example/workflows/issues/3), [#4](https://github.com/example/workflows/issues/4)');
  const expectedReason = reason.slice(0, 500).split('\n').map(line => `    ${line}`).join('\n');
  expect(summary.trimEnd().split('\n\n').at(-1)).toBe(expectedReason);
  expect(apply(fields).status).toBe(0);
  expect(writes()).toEqual([]);
  expect(state().comments).toHaveLength(1);
});

test('issue triage INTEG-3 fills only missing groups and reports kept labels', () => {
  fixture({ issues: [issue(10, ['priority: low', 'duplicate', 'custom', 'triage']), issue(2)] });
  expect(apply().status).toBe(0);
  expect(labels()).toEqual(['priority: low', 'duplicate', 'custom', 'bug', 'phase: build']);
  expect(readFileSync(summaryFile, 'utf8')).toContain('Labels kept: `priority: low`, `duplicate`, `custom`');
  expect(state().comments).toEqual([]);
  fixture({ issues: [issue(10, ['question', 'priority: low', 'triage'])] });
  expect(apply().status).toBe(0);
  expect(labels()).toEqual(['question', 'priority: low', 'phase: build']);
});

test('issue triage INTEG-3 updates and deletes only the bot comment and creates one for related links alone', () => {
  const person = comment(7, 'person', marker);
  fixture({ comments: [person, comment(8, 'github-actions[bot]', `${marker}\nRelated: #2`)] });
  expect(apply({ related: [3, 4] }).status).toBe(0);
  expect(state().comments).toEqual([person, comment(8, 'github-actions[bot]', `${marker}\nRelated: #3, #4`)]);
  expect(apply().status).toBe(0);
  expect(writes().map(call => [call.method, call.path])).toEqual([['DELETE', 'issues/comments/8']]);
  expect(state().comments).toEqual([person]);
  expect(apply({ related: [3, 4] }).status).toBe(0);
  expect(state().comments).toEqual([person, comment(100, 'github-actions[bot]', `${marker}\nRelated: #3, #4`)]);
});

test.each([
  ['empty', ''],
  ['non-JSON', 'oops'],
  ['missing field', JSON.stringify({ ...answer, reason: undefined })],
  ['unknown label', JSON.stringify({ ...answer, type: 'close and mention @someone' })],
  ['wrong field type', JSON.stringify({ ...answer, duplicate_of: '2' })],
  ['wrong related item type', JSON.stringify({ ...answer, related: ['3'] })],
  ['fractional duplicate', JSON.stringify({ ...answer, duplicate_of: 2.5 })],
  ['fractional related item', JSON.stringify({ ...answer, related: [3.5] })],
] as const)('issue triage INTEG-4 refuses the %s answer before writing', (_name, raw) => {
  expect(run(['apply'], { TRIAGE_ANSWER: raw }).status).toBe(1);
  expect(writes()).toEqual([]);
  expect(labels()).toEqual(['triage']);
});

test.each([
  ['newer', 11, true, 'open'],
  ['closed at prepare', 2, false, 'closed'],
  ['closed since prepare', 2, true, 'closed'],
] as const)('issue triage INTEG-4 links a %s duplicate candidate as related', (_name, number, open, status) => {
  fixture({ issues: [issue(10, ['triage']), issue(number, [], { state: status }), issue(3), issue(4), issue(5)] });
  const candidates = [{ number, open }, ...[3, 4, 5, 10].map(candidate => ({ number: candidate, open: true }))];
  const result = run(['apply'], {
    TRIAGE_CANDIDATES: JSON.stringify(candidates),
    TRIAGE_ANSWER: JSON.stringify({ ...answer, duplicate_of: number, related: [10, 999, 3, 3, 4, 5] }),
  });
  expect(result.status).toBe(0);
  expect(labels()).not.toContain('duplicate');
  expect(state().comments[0].body).toBe(`${marker}\nRelated: #${number}, #3, #4`);
});

test.each([10, 999, 0, -1])('issue triage INTEG-4 drops an ineligible duplicate #%i and still applies related links', number => {
  expect(apply({ duplicate_of: number, related: [10, 999, 0, -2, 3] }).status).toBe(0);
  expect(labels()).toEqual(['bug', 'priority: high', 'phase: build']);
  expect(state().comments[0].body).toBe(`${marker}\nRelated: #3`);
});

test('issue triage INTEG-4 accepts concurrent label creation and already-absent triage', () => {
  fixture({ createRace: true, removeRace: true });
  expect(apply({ priority: 'low' }).status).toBe(0);
  expect(labels()).toEqual(['bug', 'priority: low', 'phase: build']);
});

test('issue triage INTEG-4 keeps triage after a failed write and completes on retry', () => {
  fixture({ failAdd: true });
  const result = apply({ related: [2] });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('HTTP 503');
  expect(labels()).toEqual(['triage']);
  expect(state().comments).toHaveLength(1);
  expect(apply({ related: [2] }).status).toBe(0);
  expect(writes().map(call => [call.method, call.path])).toEqual([
    ['POST', 'issues/10/labels'], ['DELETE', 'issues/10/labels/triage'],
  ]);
  expect(state().comments).toHaveLength(1);
});

test('issue triage INTEG-4 reports validation details from a failed comment write', () => {
  fixture({ commentError: true });
  const result = apply({ related: [2] });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('HTTP 422');
  const detail = '{"resource":"IssueComment","field":"body","code":"invalid"}';
  expect(result.stderr).toContain(detail);
  expect(readFileSync(summaryFile, 'utf8')).toContain(detail);
  expect(labels()).toEqual(['triage']);
});

test('issue triage INTEG-5 dry-run prints intended changes and never writes', () => {
  const result = run(['apply', '--dry-run'], { TRIAGE_ANSWER: JSON.stringify({ ...answer, related: [2] }) });
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toMatchObject({
    add: ['bug', 'priority: high', 'phase: build'],
    remove: ['triage'],
    comment: `${marker}\nRelated: #2`,
    commentAction: 'create',
  });
  expect(writes()).toEqual([]);
  expect(labels()).toEqual(['triage']);
  fixture({ comments: [comment(8, 'github-actions[bot]', `${marker}\nRelated: #2`)] });
  const repeat = run(['apply', '--dry-run'], { TRIAGE_ANSWER: JSON.stringify({ ...answer, related: [2] }) });
  expect(repeat.status).toBe(0);
  expect(JSON.parse(repeat.stdout).commentAction).toBe('none');
  expect(writes()).toEqual([]);
});
