import { afterEach, beforeEach, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { pageAnswerItems } from '../.shared/lib/review-page-data.ts';
import { factoryItem } from '../.shared/lib/review-factory.ts';
import { emptyRanking, inventory, type Item, type Ranking, TIERS } from '../.shared/lib/review-inventory.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { placeRanking } from '../.shared/lib/review-package.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { createSandbox, reply, reviewPublisher, rule, type Sandbox, writeRecordedOutput } from './helpers.ts';
import { render } from './review-dom.ts';

let box: Sandbox;
let forge: ReturnType<typeof reviewPublisher>;
const folder = 'openspec/changes/demo';
const saved = 'artifacts/review-answers-round-1.json';
const archive = { ok: true };
const factory = factoryItem('factory:duplicate', 'Duplicate step', 'The step ran twice.', 'Two duplicate invocations.');
const mainQuestion = { prompt: 'How should the default work?', options: [
  { id: 'accept-default', label: 'Accept the default', kind: 'accept' },
  { id: 'defer', label: 'File a follow-up issue', kind: 'follow-up' },
  { id: 'alter', label: 'Change it', detail: 'Adjust the default.', kind: 'work' },
] } satisfies NonNullable<Item['questions']>[number];
const item: Item = { type: 'Dispute', source: ['DISPUTE-1'], title: 'Change the default', summary: 'The default is under discussion.',
  links: [], questions: [mainQuestion] };
const followUp = { item: 'DISPUTE-1', question: 0, option: 'defer' };
const file = { item: 'factory:duplicate', question: 0, option: 'file-issue' };

beforeEach(() => {
  box = createSandbox();
  forge = reviewPublisher(box);
  box.write(`${folder}/dispute-log.md`, '## DISPUTE-1: Change the default\nInclude the reasoning.\n');
});
afterEach(() => box.dispose());

function publish(blocked?: 'archive' | 'finalize') {
  const steps = { archive, finalize: archive, ...(blocked && { [blocked]: { ok: false, problems: 'retry needed' } }) };
  box.write('artifacts/step-results.json', JSON.stringify(steps));
  publishPackage(forge.tools, { dir: box.path('artifacts'), folder,
    ranking: { ...emptyRanking(), orange: [item], factory: [factory] } }, { round: 1, run: 'run', archonUrl: '' });
  return JSON.parse(/id="page-data">([^<]*)/.exec(box.read('artifacts/review-page.html'))?.[1] ?? '{}');
}

function start(text: string) {
  return startRound(forge.tools, { dir: box.path('artifacts'), folder, text });
}

function answer(action: 'feedback' | 'merge', answers: object[], extra = {}) {
  return JSON.stringify({ action, round: 1, head: box.head(), answers, screenshotComments: [], ...extra });
}

function requests() {
  return forge.seen.filter(call => ['pr.merge', 'workitem.create'].includes(call.op));
}

test('INTEG-2 refuses no-work feedback even if choices claim work, and accepts the same choices with comments', () => {
  publish();
  for (const choices of [[followUp], [file], [{ ...followUp, kind: 'work' }], [{ ...followUp, option: 'accept-default' }]]) {
    expect(start(answer('feedback', choices))).toMatchObject({ mode: 'stale', reason: expect.stringContaining('asks for no work') });
    expect(box.exists(saved)).toBe(false);
  }
  const comments = { commandComments: [{ ref: 'proof.txt', round: 1, comment: 'Check the second line.' }] };
  expect(start(answer('feedback', [followUp], comments)).mode).toBe('feedback');
  expect(requests().map(request => request.op)).toEqual(['workitem.create']);
});

test.each(['archive', 'finalize'] as const)('INTEG-2 allows no-work feedback on both boundaries when %s failed', async step => {
  const data = publish(step);
  const page = render({ ...data, red: [] });
  const input = page('main').byTag('input').find(element => element.value === 'accept-default');
  if (!input) throw new Error('Missing accept option');
  input.checked = true;
  page('#send-actions').find('send')?.onclick?.();
  await Bun.sleep(0);
  expect(page('#send-status').byTag('textarea')).toHaveLength(1);
  expect(start(answer('feedback', [followUp])).mode).toBe('feedback');
});

test('INTEG-2 the page refuses no-work sends and confirms both issue counts before sending Merge', async () => {
  const page = render(publish());
  const main = page('main');
  const option = main.byTag('input').find(element => element.value === 'defer');
  if (!option) throw new Error('Missing follow-up option');
  option.checked = true;
  const boxes = main.byTag('input').filter(input => input.type === 'checkbox');
  for (const boxInput of boxes) boxInput.checked = true;
  page('#send-actions').find('send')?.onclick?.();
  expect(page('#send-status').textContent).toContain('asks for no work');
  expect(page('#send-status').byTag('textarea')).toHaveLength(0);
  page('#send-actions').find('merge')?.onclick?.();
  const dialog = page('body').find('confirm');
  expect(dialog?.textContent).toContain('1 follow-up issue and 1 factory issue');
  expect(page('#send-status').byTag('textarea')).toHaveLength(0);
  dialog?.byTag('button').find(button => button.textContent === 'Merge')?.onclick?.();
  await Bun.sleep(0);
  const payload = page('#send-status').byTag('textarea')[0].value.split('\n')[0];
  expect(JSON.parse(payload)).toMatchObject({ action: 'merge', head: box.head(), round: 1, answers: [file, followUp] });
  expect(start(payload).mode).toBe('merged');
  expect(requests().map(request => request.op)).toEqual(['pr.merge', 'workitem.create', 'workitem.create']);
});

test.each(['conflict', 'approval', 'filing refused', 'external'])('INTEG-2 carries follow-ups through %s', scenario => {
  publish();
  if (scenario === 'conflict') forge.refused('refused: merge conflict');
  if (scenario === 'approval') forge.refused('refused: approval required');
  if (scenario === 'filing refused') forge.refuseIssues('permission denied');
  if (scenario === 'external') forge.merged();
  const result = start(answer('merge', [{ ...followUp, note: 'Include rollout notes.' }]));
  const expected = ({ conflict: 'refused', approval: 'stale' } as const)[scenario as 'conflict' | 'approval'] ?? 'merged';
  expect(result.mode).toBe(expected);
  if (scenario === 'approval') {
    forge.refused('');
    expect(start('merge').mode).toBe('merged');
  }
  expect(requests().filter(entry => entry.op === 'workitem.create')).toHaveLength(1);
  if (scenario === 'filing refused') {
    expect(result.reason).toContain(item.title);
    expect(box.read('artifacts/review/unfiled-issues.md')).toContain('Include rollout notes.');
  }
});

test.each([false, true])('INTEG-2 a factory note sends feedback with filing selected only when checked (%s)', checked => {
  const page = render({ ...publish(), orange: [] });
  const card = page('main').byTag('article')[0];
  card.byTag('input')[0].checked = checked;
  const note = card.byTag('textarea')[0];
  note.value = 'Investigate why the checks ran twice.';
  page('#send-actions').find('send')?.onclick?.();
  return Bun.sleep(0).then(() => {
    const payload = page('#send-status').byTag('textarea')[0].value.split('\n')[0];
    expect(JSON.parse(payload).answers).toEqual([{ ...file, option: checked ? 'file-issue' : 'note', note: note.value }]);
    expect(start(payload).mode).toBe('feedback');
    expect(requests()).toHaveLength(checked ? 1 : 0);
  });
});

const sender = new URL('../../../human-workflows/archon/plugin/skills/review-run/send-answer.sh', import.meta.url).pathname;
const publishedPath = (round: number) => `artifacts/review-page-round-${round}.json`;
const screenshot = 'acceptance-screenshots/round-2/settings.png';
const command = 'acceptance-commands/round-3/check.txt';
const leftOff = { source: 'DECIDE-99', reason: 'The rollout is already complete.' };

const concern = (source: string, questions: Item['questions'] = []): Item => ({
  ...item, type: 'Agent decision', source: [source], questions,
});
const high = concern('DECIDE-1', [mainQuestion]);
const medium = { ...concern('DECIDE-2', [mainQuestion, { ...mainQuestion, source: 'DECIDE-3' }]),
  source: ['DECIDE-3', 'DECIDE-2'] };
const unlinked = { ...concern('DECIDE-5', [mainQuestion]), source: ['DECIDE-4', 'DECIDE-5'], unlinkedSources: ['DECIDE-4'] };
const low = { ...concern('DECIDE-6', [mainQuestion]), title: 'Accepted Low question' };
const noteCard = { ...concern('DECIDE-7'), title: 'Accepted Low note' };
const highNote = { ...concern('DECIDE-8'), title: 'High note only' };
const ranking = { ...emptyRanking(), red: [high, highNote], orange: [medium, unlinked], yellow: [low, noteCard],
  factory: [factory], leftOff: [leftOff] };

type Picked = { item: string; question?: number; option: string; note?: string; other?: string };
const pick = (itemCode: string, option = 'accept-default', question = 0): Picked => ({ item: itemCode, question, option });
const required = [pick('DECIDE-1'), pick('DECIDE-2'), pick('DECIDE-3', 'accept-default', 1), pick('DECIDE-5')];
const wait = { message: 'Review round 1: answer the page', pauseId: 'pause-1', nodeId: 'review' };
const ready = { status: 'paused', metadata: { wait } };

function publishFixture(round = 1, blocked?: 'archive' | 'finalize', placement: Ranking = ranking) {
  const steps = { archive, finalize: archive, ...(blocked && { [blocked]: { ok: false, problems: 'retry needed' } }) };
  box.write('artifacts/step-results.json', JSON.stringify(steps));
  publishPackage(forge.tools, { dir: box.path('artifacts'), folder, ranking: placement }, { round, run: 'run', archonUrl: '' });
}

function addEvidence() {
  box.write(`artifacts/${screenshot}`, 'image fixture');
  box.write('artifacts/acceptance-screenshots/round-2/manifest.json', JSON.stringify([{
    file: 'settings.png', title: 'Settings', revision: box.head(), alt: 'Settings', shows: 'Panel',
  }]));
  writeRecordedOutput(box, `artifacts/${command}`, 'all checks passed\n');
  box.write('artifacts/acceptance-commands/round-3/manifest.json', JSON.stringify([{
    output: 'check.txt', title: 'Checks', excerpt: 'all checks passed', shows: 'Checks passed',
  }]));
}

function fakeSender(run: object = ready, data = reply(box.read(publishedPath(1))), response = reply('{"ok":true}')) {
  box.forgeTools([
    rule(['workflow', 'get', 'run', '--cwd', box.dir, '--json'], reply(JSON.stringify(run))),
    rule(['workflow', 'artifacts', 'run', 'review-page-round-1.json', '--cwd', box.dir], data),
    rule(['workflow', 'answer', '--data-file'], response),
  ]);
}

function invoke(input: object, check = false) {
  box.write('choices.json', JSON.stringify(input));
  return Bun.spawnSync(['bash', sender, 'run', box.dir, box.path('choices.json'), ...(check ? ['--check'] : [])],
    { env: { ...process.env, TMPDIR: box.dir } });
}

function submitted() {
  return box.calls('archon').filter(call => call.args[1] === 'answer');
}

function sentPayload(ref = 'run:pause-1') {
  const [call] = submitted();
  expect(submitted()).toHaveLength(1);
  expect(call.args.slice(4)).toEqual(['--cwd', box.dir, '--json']);
  expect(existsSync(call.args[3])).toBe(false);
  const payload = JSON.parse(call.files.data);
  expect(payload).toEqual({ ref, text: expect.any(String) });
  return payload.text as string;
}

function choosePageOptions(page: ReturnType<typeof render>, choices: Picked[]) {
  const fieldsets = page('main').byTag('fieldset');
  choices.forEach(({ option, other }, index) => {
    const field = fieldsets[index];
    for (const input of field.byTag('input')) input.checked = input.value === option;
    if (other) field.byTag('textarea')[0].value = other;
  });
}

test('INTEG-1 publishes the same final data and preserves numbered round files after answering', () => {
  publishFixture(1, 'finalize');
  const before = box.read(publishedPath(1));
  const { leftOff: omitted, blocked, ...data } = JSON.parse(before);
  const page = JSON.parse(/id="page-data">([^<]*)/.exec(box.read('artifacts/review-page.html'))?.[1] ?? '{}');
  expect(data).toEqual(page);
  expect(data).toMatchObject({ head: box.head(), round: 1, merge: false });
  expect(omitted).toEqual([leftOff]);
  expect(blocked).toEqual(['finalize']);
  expect(start('Please fix finalize.').mode).toBe('feedback');
  expect(box.read(publishedPath(1))).toBe(before);

  publishFixture(2);
  expect(box.read(publishedPath(1))).toBe(before);
  expect(box.read('artifacts/review-page-round-1.html')).toContain('feedback');
  expect(box.read('artifacts/review-page.html')).toBe(box.read('artifacts/review-page-round-2.html'));
  expect(JSON.parse(box.read(publishedPath(2))).round).toBe(2);
  expect(box.exists(saved)).toBe(true);
});

test('computes question, standalone and factory answer codes with source fallbacks', () => {
  const questions = [{ ...mainQuestion, source: 'own' }, mainQuestion];
  const entry = { source: ['own', 'unlinked', 'shared'], unlinkedSources: ['unlinked'], questions };
  const questionCodes = (candidate: typeof entry) => pageAnswerItems(candidate, 'orange').questions
    .map(question => ('answerItem' in question ? question.answerItem : undefined));
  expect(questionCodes(entry)).toEqual(['own', 'shared']);
  expect(questionCodes({ ...entry, source: ['own', 'unlinked'] })).toEqual(['own', 'own']);
  const standalone = { source: ['unlinked', 'linked'], unlinkedSources: ['unlinked'] };
  expect(pageAnswerItems(standalone, 'red').answerItem).toBe('linked');
  expect(pageAnswerItems({ ...standalone, source: ['unlinked'] }, 'yellow').answerItem).toBe('unlinked');
  expect(pageAnswerItems({ source: ['DECIDE-1', factory.source[0]] }, 'factory').answerItem).toBe(factory.source[0]);
});

function seedReviewRecords() {
  box.write(`${folder}/checklist.md`, '| ID | Status |\n|---|---|\n');
  const logs = TIERS.flatMap(tier => ranking[tier].flatMap(entry => entry.source.map(code => `## ${code}: ${entry.title}\n`)));
  box.write(`${folder}/decision-log.md`, logs.join('\n'));
  box.git('add', folder);
  box.write('artifacts/review/accepted-head.txt', box.commit('record the review sources'));
}

function checkNextPage() {
  const dir = box.path('artifacts');
  const { required: open, context } = inventory({ exec: box.exec, dir, changeFolder: folder });
  const accepted = ['DECIDE-3', 'DECIDE-5', 'DECIDE-6', 'DECIDE-7'];
  expect(context.dismissed).toEqual(expect.arrayContaining(accepted));
  publishFixture(2, undefined, placeRanking(ranking, open, context));
  const next = JSON.parse(box.read(publishedPath(2)));
  const visible = [...TIERS, 'factory'].flatMap(tier => next[tier].flatMap((entry: Item) => entry.source));
  for (const code of accepted) expect(visible).not.toContain(code);
  expect(visible).toContain('DECIDE-1');
}

test('INTEG-1 sends feedback with matching page codes, defaults, notes and acceptance-round comments', async () => {
  seedReviewRecords();
  addEvidence();
  publishFixture();
  fakeSender();
  const selections = [pick('DECIDE-1', 'alter'), { ...pick('DECIDE-2', 'other'), other: 'Use a smaller default.' }, ...required.slice(2)];
  const choices = [...selections, { item: 'DECIDE-8', option: 'note', note: 'Adjust the guide.' }, file];
  const comments = [{ file: screenshot, comment: 'Crop the margin.' }, { file: command, comment: 'Show the warning.' }];
  const note = 'Cover the missing case.';
  const input = { round: 1, action: 'feedback', choices, comments, note };
  expect(invoke(input).exitCode).toBe(0);
  const text = sentPayload();
  const payload = JSON.parse(text);
  expect(payload).toMatchObject({ action: 'feedback', round: 1, head: box.head(),
    screenshotComments: [{ ...comments[0], round: 2 }],
    commandComments: [{ ref: command, comment: comments[1].comment, round: 3 }] });
  expect(payload.answers).toEqual([
    ...choices.map(choice => ({ question: 0, note: '', ...choice })),
    { ...pick('DECIDE-6'), note: '' }, { ...pick('DECIDE-7', 'note'), note: '' },
    { item: 'note', question: 0, option: '', note },
  ]);

  const pageData = JSON.parse(/id="page-data">([^<]*)/.exec(box.read('artifacts/review-page.html'))?.[1] ?? '{}');
  const page = render(pageData);
  choosePageOptions(page, selections);
  const cards = page('main').byTag('article');
  const highCard = cards.find(card => card.textContent.includes(highNote.title));
  const factoryCard = cards.find(card => card.textContent.includes(factory.title));
  if (!(highCard && factoryCard)) throw new Error('Missing note or factory card');
  highCard.byTag('textarea')[0].value = 'Adjust the guide.';
  factoryCard.byTag('input')[0].checked = true;
  page('#send-actions').find('send')?.onclick?.();
  await Bun.sleep(0);
  const fromPage = JSON.parse(page('#send-status').byTag('textarea')[0].value.split('\n')[0]);
  const codes = (entries: Picked[]) => entries.map(({ item: code, question, option }) => `${code}:${question}:${option}`).sort();
  expect(codes(fromPage.answers)).toEqual(codes(payload.answers.filter((entry: Picked) => entry.item !== 'note')));
  expect(start(text)).toMatchObject({ mode: 'feedback', round: 2 });
  const recorded = JSON.parse(box.read(saved));
  expect(codes(recorded.answers)).toEqual(codes(payload.answers));
  expect(recorded.answers).toContainEqual(expect.objectContaining({ item: 'DECIDE-1', label: 'Change it' }));
  checkNextPage();
});

test('INTEG-1 checks without sending and sends only issue choices and their notes on merge', () => {
  publishFixture();
  fakeSender();
  const follow = { ...pick('DECIDE-1', 'defer'), note: 'Include deployment guidance.' };
  const issue = { item: file.item, option: file.option, note: 'Include both invocations.' };
  const input = { round: 1, action: 'merge', choices: [follow, issue, ...required.slice(1), { item: 'DECIDE-8', option: 'note' }] };
  const checked = invoke(input, true);
  expect(checked.exitCode).toBe(0);
  expect(submitted()).toEqual([]);
  expect(invoke(input).exitCode).toBe(0);
  const text = sentPayload();
  expect(JSON.parse(text)).toEqual(JSON.parse(checked.stdout.toString()));
  expect(JSON.parse(text).answers).toEqual([follow, { ...issue, question: 0 }]);
  expect(start(text).mode).toBe('merged');
  const bodies = requests().filter(entry => entry.op === 'workitem.create').map(entry => JSON.stringify(entry.request));
  expect(bodies).toHaveLength(2);
  expect(bodies.some(body => body.includes(follow.note))).toBe(true);
  expect(bodies.some(body => body.includes(issue.note))).toBe(true);
});

test('INTEG-1 merge matches the page for omitted Low choices and honors explicit overrides', async () => {
  const deferFirst = { ...mainQuestion, options: [mainQuestion.options[1], mainQuestion.options[0]] };
  const workFirst = { ...mainQuestion, options: [mainQuestion.options[2], mainQuestion.options[0]] };
  const deferred = { ...concern('DECIDE-10', [deferFirst]), title: 'Deferred rollout' };
  publishFixture(1, undefined, { ...emptyRanking(), yellow: [deferred, concern('DECIDE-11', [workFirst])] });
  fakeSender();

  const input = { round: 1, action: 'merge', choices: [] };
  const expected = { ...pick('DECIDE-10', 'defer'), note: '' };
  const preview = invoke(input, true);
  expect(preview.exitCode).toBe(0);
  expect(JSON.parse(preview.stdout.toString()).answers).toEqual([expected]);
  const override = invoke({ ...input, choices: [pick('DECIDE-10')] }, true);
  expect(override.exitCode).toBe(0);
  expect(JSON.parse(override.stdout.toString()).answers).toBeUndefined();
  expect(submitted()).toEqual([]);

  const pageData = JSON.parse(/id="page-data">([^<]*)/.exec(box.read('artifacts/review-page.html'))?.[1] ?? '{}');
  const page = render(pageData);
  page('#send-actions').find('merge')?.onclick?.();
  await Bun.sleep(0);
  const fromPage = JSON.parse(page('#send-status').byTag('textarea')[0].value.split('\n')[0]);
  expect(fromPage.answers).toMatchObject([expected]);

  expect(invoke(input).exitCode).toBe(0);
  const text = sentPayload();
  expect(JSON.parse(text)).toEqual(JSON.parse(preview.stdout.toString()));
  expect(start(text).mode).toBe('merged');
  const filings = requests().filter(entry => entry.op === 'workitem.create');
  expect(filings).toHaveLength(1);
  expect(filings[0].request).toMatchObject({ title: deferred.title });
});

function assertRefused(input: object, ...reasons: string[]) {
  const result = invoke(input);
  expect(result.exitCode).not.toBe(0);
  for (const reason of reasons) expect(result.stderr.toString()).toContain(reason);
  expect(submitted()).toEqual([]);
  expect(box.exists(saved)).toBe(false);
}

test('INTEG-1 refuses invalid item, question, option, Other text and evidence, and names duplicates', () => {
  addEvidence();
  publishFixture();
  fakeSender();
  const invalid = [
    ...required, pick('red-1', 'alter'), pick('DECIDE-3', 'alter'), pick('DECIDE-5', 'invented'),
    { ...pick('DECIDE-1', 'other'), other: ' \t\uFEFF' }, pick('DECIDE-2', 'note'), pick('DECIDE-8', 'file-issue'),
    pick(file.item, 'alter'), { item: 'DECIDE-5', option: 'accept-default' },
  ];
  const comments = [{ file: 'outside.txt', comment: 'Unknown' }, ...[1, 2].map(i => ({ file: command, comment: String(i) }))];
  assertRefused({ round: 1, action: 'feedback', choices: invalid, comments },
    'red-1', 'DECIDE-3, question 0', 'invented', 'Other needs text', 'Unknown option note for DECIDE-2',
    'Unknown option file-issue for DECIDE-8', 'Unknown option alter for factory:duplicate',
    'Duplicate choice for DECIDE-5', 'outside.txt', `Duplicate comment on ${command}`);
});

test('INTEG-1 refuses both High and Medium questions left unanswered', () => {
  publishFixture();
  fakeSender();
  assertRefused({ round: 1, action: 'feedback', choices: required.slice(2), note: 'More testing.' },
    'Missing answer for DECIDE-1, question 0', 'Missing answer for DECIDE-2, question 0', mainQuestion.prompt);
});

test.each([
  ['a working run', { status: 'running' }],
  ['another round', { status: 'paused', metadata: { wait: { ...wait, message: 'Review round 2: answer' } } }],
  ['an answered pause', { status: 'paused', metadata: { wait: { ...wait, answeredAt: '2026-12-01T10:00:00Z' } } }],
  ['a different wait', { status: 'paused', metadata: { wait: { ...wait, message: 'Needs attention' } } }],
])('INTEG-1 refuses %s before reading the round artifact', (_description, record) => {
  publishFixture();
  fakeSender(record);
  assertRefused({ round: 1, action: 'merge', choices: [] }, 'no longer waiting');
  expect(box.calls('archon').filter(call => call.args[0] === 'workflow').map(call => call.args[1])).toEqual(['get']);
});

test.each([['step', 'legacy:review'], ['loop_group', 'legacy:review.body']])(
  'INTEG-1 uses the old pause fallback for %s',
  (owner, ref) => {
    publishFixture();
    fakeSender({ status: 'paused', metadata: { wait: { ...wait, pauseId: undefined, owner, bodyWaitId: 'body' } } });
    expect(invoke({ round: 1, action: 'merge', choices: [] }).exitCode).toBe(0);
    expect(JSON.parse(sentPayload(`run:${ref}`))).toEqual({ round: 1, action: 'merge', head: box.head() });
  },
);

test('INTEG-1 stops when the round data is missing and does not submit', () => {
  fakeSender(ready, reply('', 1, 'artifact not found'));
  assertRefused({ round: 1, action: 'merge', choices: [] }, 'artifact not found', 'Could not read the published data');
});

test('INTEG-1 a concurrent answer or failed send reports the CLI error and preserves choices for retry', () => {
  publishFixture();
  fakeSender(ready, undefined, reply('', 1, 'Pause pause-1 was answered and is no longer current.'));
  const input = { round: 1, action: 'merge', choices: [] };
  const result = invoke(input);
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr.toString()).toContain('Pause pause-1 was answered');
  expect(box.read('choices.json')).toBe(JSON.stringify(input));
  expect(box.exists(saved)).toBe(false);
  sentPayload();
});

test('INTEG-1 refuses accept-only and issue-only feedback when Merge is available', () => {
  publishFixture();
  fakeSender();
  for (const extra of [[], [file], [{ item: 'DECIDE-8', option: 'note', note: ' \t' }]]) {
    assertRefused({ round: 1, action: 'feedback', choices: [...required, ...extra], note: '  ' }, 'asks for no work');
  }
  assertRefused({ round: 1, action: 'feedback', choices: [pick('DECIDE-1', 'defer'), ...required.slice(1)] }, 'asks for no work');
});

test.each([
  ['work option', [pick('DECIDE-1', 'alter'), ...required.slice(1)], {}, true],
  ['Other text', [{ ...pick('DECIDE-1', 'other'), other: 'Fix export.' }, ...required.slice(1)], {}, true],
  ['item note', [...required, { item: 'DECIDE-8', option: 'note', note: 'Fix export.' }], {}, true],
  ['factory filing note', [...required, { ...file, note: 'Check the second invocation.' }], {}, true],
  ['evidence comment', required, { comments: [{ file: command, comment: 'Check the second line.' }] }, true],
  ['general note', required, { note: 'Fix export.' }, false],
] as const)('INTEG-1 accepts feedback when the only work is %s', (_description, choices, extra, noGeneralNote) => {
  addEvidence();
  publishFixture();
  fakeSender();
  const result = invoke({ round: 1, action: 'feedback', choices, note: ' \t', ...extra }, true);
  expect(result.exitCode).toBe(0);
  const data = JSON.parse(result.stdout.toString());
  expect(data.screenshotComments).toEqual([]);
  expect(data.commandComments).toHaveLength('comments' in extra ? 1 : 0);
  expect(data.answers.some((entry: Picked) => entry.item === 'note')).toBe(!noGeneralNote);
});

test.each(['archive', 'finalize'] as const)('INTEG-1 allows a no-work retry after %s fails and refuses Merge', step => {
  publishFixture(1, step);
  fakeSender();
  assertRefused({ round: 1, action: 'merge', choices: [] }, 'Merge is unavailable', step);
  const { red } = JSON.parse(box.read(publishedPath(1)));
  const failure = red.find((entry: Item) => entry.source.includes(`failure:${step}`));
  const accept = failure.questions[0].options.find((option: { kind: string }) => option.kind === 'accept');
  const choices = [...required, pick(failure.questions[0].answerItem, accept.id)];
  expect(invoke({ round: 1, action: 'feedback', choices }).exitCode).toBe(0);
  expect(start(sentPayload()).mode).toBe('feedback');
});

test('INTEG-1 refuses Merge that would discard work, Other text, notes or evidence comments', () => {
  addEvidence();
  publishFixture();
  fakeSender();
  const choices = [pick('DECIDE-1', 'alter'), { ...pick('DECIDE-2', 'other'), other: 'Adjust the default.' },
    { ...pick('DECIDE-3', 'accept-default', 1), note: 'Keep the migration working.' },
    { item: 'DECIDE-8', option: 'note', note: 'Fill in the missing example.' },
    { item: file.item, option: 'note', note: 'Investigate without filing.' }];
  const comments = [{ file: screenshot, comment: 'Crop the margin.' }, { file: command, comment: 'Show the warning.' }];
  assertRefused({ round: 1, action: 'merge', choices, comments, note: 'Please revisit the docs.' },
    'choice alter on DECIDE-1', 'choice other on DECIDE-2', 'the note on DECIDE-3',
    'the note on DECIDE-8', 'the note on factory:duplicate', screenshot, command, 'general note');
});

test('INTEG-1 blank evidence comments and notes carry no request in feedback or merge', () => {
  addEvidence();
  publishFixture();
  fakeSender();
  const emptyText = { round: 1, choices: required, note: '  \uFEFF', comments: [{ file: screenshot, comment: ' \t\uFEFF' }] };
  assertRefused({ ...emptyText, action: 'feedback' }, 'asks for no work');
  const result = invoke({ ...emptyText, action: 'merge' }, true);
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout.toString())).toEqual({ action: 'merge', round: 1, head: box.head() });
});
