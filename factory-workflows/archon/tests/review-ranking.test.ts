import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createSandbox, outputSchema, packNodes, type Sandbox, scriptPath, writeRecordedOutput } from './helpers.ts';
import { emptyRanking, inventory, type Item, type Ranking } from '../.shared/lib/review-inventory.ts';
import { retest, standardQuestion } from '../.shared/lib/review-questions.ts';
import { checkRanking, placeRanking } from '../.shared/lib/review-package.ts';
import { decodeRanking, fillOwnedFacts, stripCommitSources } from '../.shared/lib/review-ranking-fixes.ts';
import { rankingForPublication } from '../.shared/lib/finish-run.ts';

let box: Sandbox;
const folder = 'openspec/changes/demo';
const failed = { ok: false, problems: 'problem', remaining: 'repair' };
const passed = { ...failed, ok: true };
const input = () => ({ exec: box.exec, dir: box.path('artifacts'), changeFolder: folder });

beforeEach(() => {
  box = createSandbox();
  box.write('tests/feature.test.ts', 'export {};');
  box.write('tests/local-only.test.ts', 'export {};');
  box.write(`${folder}/decision-log.md`, '## DECIDE-1: Choice\nOpen.\n');
  box.write(`${folder}/checklist.md`, '| ID | Behavior | Evidence | Status |\n|---|---|---|---|\n| CHECK-1 | Covered feature | tests/feature.test.ts | not verified |\n| CHECK-2 | Missing feature | nothing | not verified |\n| CHECK-3 | Broken feature | failed check | failed |\n| CHECK-4 | Local-only feature | tests/local-only.test.ts is outside CI | not verified |\n');
  box.git('add', '.');
  const head = box.commit('definition and test');
  box.write('artifacts/pull-request.json', JSON.stringify({ head_revision: head, base_revision: head }));
  box.write('artifacts/step-results.json', JSON.stringify({ acceptance: failed, 'follow-up': failed, description: failed, finalize: passed }));
  box.write('artifacts/ci/latest.json', JSON.stringify({ status: 'passed', headSha: head, hadChecks: true, passedChecks: [{ name: 'test' }] }));
});
afterEach(() => box.dispose());

function run(op: string, ranking: unknown, review = true) {
  if (op === 'check-ranking') {
    const { required, context } = inventory(input());
    const decoded = decodeRanking(JSON.stringify(ranking));
    stripCommitSources(decoded, context.commits);
    return checkRanking(fillOwnedFacts(decoded, required), required, { ...context, review });
  }
  const result = Bun.spawnSync([process.execPath, scriptPath('finish')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: input().dir, INPUTS_OP: op, INPUTS_RESULT: JSON.stringify(ranking),
    INPUTS_CHANGE_FOLDER: folder, INPUTS_REVIEW: String(review),
  } });
  expect(result.exitCode).toBe(0);
  return JSON.parse(result.stdout.toString());
}

function ranked(acceptanceTier: 'red' | 'yellow' = 'yellow') {
  const ranking = emptyRanking();
  for (const row of inventory(input()).required) {
    if (row.tier === 'list') continue;
    const item = { ...row.item, questions: row.item.questions ?? [standardQuestion(row.item.type)] };
    if (row.tier === 'any' && acceptanceTier === 'yellow') item.questions = [];
    ranking[row.tier === 'any' ? acceptanceTier : row.tier].push(item);
  }
  ranking.notTriedLive.push({ feature: 'Covered feature', tests: 'tests/feature.test.ts', source: ['CHECK-1'] });
  return ranking;
}

const factory = (type: string, ...source: string[]): Item => ({
  type, source, title: 'A wasted round', summary: 'The run repeated a round.', links: [], questions: [],
});

test('INTEG-1 enforces inventory minima and requires the test-backed row on the list or in an item', () => {
  expect(inventory(input()).required.map(row => [row.item.source[0], row.tier])).toEqual([
    ['CHECK-1', 'list'], ['CHECK-2', 'red'], ['CHECK-3', 'red'], ['CHECK-4', 'red'], ['DECIDE-1', 'yellow'],
    ['failure:acceptance', 'any'], ['failure:follow-up', 'orange'], ['failure:description', 'orange'],
  ]);
  const ranking = ranked();
  expect(run('check-ranking', ranking).ok).toBe(true);
  const issue = ranking.orange.shift() as Item;
  ranking.yellow.push(issue);
  expect(run('check-ranking', ranking).problems).toContain('failure:follow-up');
  ranking.orange.push(ranking.yellow.pop() as Item);
  const other = structuredClone(ranking);
  other.notTriedLive[0].tests = '';
  expect(run('check-ranking', other).problems).toContain('Covered feature');
  other.notTriedLive[0] = { ...ranking.notTriedLive[0], source: ['DECIDE-1'] };
  const invalidSource = run('check-ranking', other).problems;
  expect(invalidSource).toContain('invalid Not tried live entry Covered feature');
  expect(invalidSource).toContain('CHECK-1');
  ranking.notTriedLive = [];
  expect(run('check-ranking', ranking).problems).toContain('CHECK-1');
  const coveredItem = inventory(input()).required[0].item;
  ranking.yellow.push(coveredItem);
  expect(run('check-ranking', ranking).ok).toBe(true);
});

test('INTEG-1 factory stand-ins satisfy required sources and invalid factory shapes fail', () => {
  const ranking = ranked();
  ranking.yellow = [];
  ranking.factory = [
    factory('Factory, Agent decision', 'factory:wasted-round', 'DECIDE-1'),
    factory('Factory, Failure', 'factory:external-cause', 'failure:acceptance'),
  ];
  expect(run('check-ranking', ranking).ok).toBe(true);
  expect(run('check-ranking', { ...ranking, factory: [factory('Factory', 'factory:wasted-round', 'DECIDE-1'), ranking.factory[1]] }).ok).toBe(true);
  const lateCommit = box.commitFix();
  const invalid: [Item, string][] = [
    [factory('Factory, Late commit', 'factory:wasted-round', lateCommit), lateCommit],
    [factory('Factory, Risk', 'factory:wasted-round', 'CHECK-1'), 'CHECK-1'],
    [factory('Factory, Failure', 'factory:wasted-round'), 'Unrepresented factory type Failure'],
    [factory('Factory, Agent decision, Failure', 'factory:wasted-round', 'DECIDE-1'), 'Unrepresented factory type Failure'],
    [factory('Factory, Agent decision', 'DECIDE-1'), 'A wasted round'],
    [factory('Factory, Agent decision', 'factory:one', 'factory:two', 'DECIDE-1'), 'A wasted round'],
    [{ ...ranking.factory[0], questions: [standardQuestion('Factory')] }, 'A wasted round'],
  ];
  for (const [item, problem] of invalid) {
    expect(run('check-ranking', { ...ranking, factory: [item, ranking.factory[1]] }).problems).toContain(problem);
  }
  expect(run('check-ranking', { ...ranking, yellow: [ranking.factory[0]] }).problems).toContain('Factory item in a tier');
});

test('INTEG-1 checks optional questions and fixes missing rows, overlong summaries and no-work questions', () => {
  const ranking = ranked();
  const decision = ranking.yellow[0];
  decision.summary = 'A'.repeat(450);
  decision.questions = [];
  expect(run('check-ranking', ranking).ok).toBe(true);
  const issue = ranking.orange[0];
  issue.questions = [];
  expect(run('check-ranking', ranking).problems).toContain(issue.title);
  decision.questions = [{ prompt: 'Choose', options: [{ id: 'keep', kind: 'accept' as const, label: 'Keep' }, { id: 'leave', kind: 'accept' as const, label: 'Leave' }] }];
  issue.questions = [standardQuestion(issue.type)];
  expect(run('check-ranking', ranking).problems).toBe(`invalid questions or journeys for ${decision.title}`);
  issue.questions = [];
  decision.summary = 'A sentence. '.repeat(60);
  ranking.notTriedLive = [];
  expect(run('check-ranking', ranking).problems).toContain(decision.title);
  expect(run('place-ranking', ranking).ok).toBe(true);
  const placed = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  expect(placed.yellow[0].summary.length).toBeLessThanOrEqual(400);
  expect(placed.yellow[0].details).toStartWith('A sentence.');
  expect(placed.yellow[0].questions).toEqual([]);
  expect(placed.yellow[1].source).toEqual(['failure:acceptance']);
  expect(placed.orange.some(item => item.source.includes(issue.source[0]) && item.questions?.[0].options[0].id === 'fix')).toBe(true);
  expect(placed.notTriedLive).toEqual([{ feature: 'Covered feature', tests: 'tests/feature.test.ts', source: ['CHECK-1'] }]);
  expect(placed.factory).toEqual([]);
});

test('INTEG-1 publication without saved ranking places acceptance red quietly', () => {
  box.write('artifacts/step-results.json', JSON.stringify({ acceptance: failed, finalize: failed }));
  const placed = rankingForPublication(input());
  expect(placed.red.flatMap(item => item.source)).toContain('failure:acceptance');
  expect(placed.red.flatMap(item => item.source)).toContain('failure:finalize');
  expect(placed.factory).toEqual([]);
});

test('INTEG-1 the late commit exception applies only with review off and no journeys or other sources', () => {
  const ranking = ranked();
  const sha = box.commitFix();
  const withCommit = inventory(input()).required.find(row => row.item.source.includes(sha));
  if (!withCommit) throw new Error('Missing late commit');
  ranking.notTriedLive = [];
  ranking.red.push({ ...inventory(input()).required[0].item, questions: [standardQuestion('Risk')] });
  ranking.orange.push({ ...withCommit.item, questions: [] });
  expect(run('check-ranking', ranking, false).ok).toBe(true);
  expect(run('check-ranking', ranking, true).problems).toContain(withCommit.item.title);
  expect(run('place-ranking', ranking, false).ok).toBe(true);
  const placed = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  expect(placed.orange.find(item => item.source.includes(sha))).toMatchObject({ source: [sha], questions: [] });
  const decision = ranking.yellow.shift() as Item;
  ranking.orange[2] = { ...withCommit.item, type: 'Late commit, Agent decision',
    source: [sha, ...decision.source], links: [...withCommit.item.links, ...decision.links] };
  expect(run('check-ranking', ranking, false).problems).toContain(withCommit.item.title);
});

test('INTEG-1 fallback splits an overlong first sentence at a word and preserves remaining details', () => {
  const ranking = ranked();
  const decision = ranking.yellow[0];
  decision.summary = `${'word '.repeat(139)}end`;
  decision.details = 'Previous details';
  expect(run('check-ranking', ranking).problems).toContain(decision.title);
  expect(run('place-ranking', ranking).ok).toBe(true);
  const placed = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  const repaired = [...placed.yellow, ...placed.orange].find(item => item.source.includes('DECIDE-1'));
  expect(repaired?.summary).toBe('word '.repeat(80).trim());
  expect(repaired?.details).toMatch(/^word .*end\n\nPrevious details$/);
});

test('INTEG-1 a factory stand-in cannot cover a required red finalize failure', () => {
  box.write('artifacts/step-results.json', JSON.stringify({ acceptance: failed, finalize: failed }));
  const ranking = ranked();
  ranking.notTriedLive = [];
  expect(run('check-ranking', ranking).ok).toBe(true);
  ranking.red = ranking.red.filter(item => !item.source.includes('failure:finalize'));
  ranking.factory = [factory('Factory, Failure', 'factory:finalize', 'failure:finalize')];
  expect(run('check-ranking', ranking).problems).toContain('Invalid factory source failure:finalize');
});

test('INTEG-1 fallback preserves valid ranker factory stand-ins and Not tried live lines', () => {
  const ranking = ranked();
  const standIn = factory('Factory, Agent decision', 'factory:wasted-round', 'DECIDE-1');
  const list = { feature: 'Whole feature', tests: 'tests/feature.test.ts', source: ['CHECK-1'] };
  ranking.factory = [standIn];
  ranking.notTriedLive = [list];
  ranking.yellow = ranking.yellow.filter(item => !item.source.includes('DECIDE-1'));
  ranking.red = [];
  expect(run('check-ranking', ranking).problems).toContain('CHECK-2');
  expect(run('place-ranking', ranking).ok).toBe(true);
  const placed = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  expect(placed.factory).toContainEqual({ ...standIn, links: [{ label: 'How the agent decided', target: 'log:DECIDE-1' }] });
  expect(placed.notTriedLive).toEqual([list]);
  expect([...placed.red, ...placed.orange, ...placed.yellow].flatMap(item => item.source)).not.toContain('DECIDE-1');
});

test('INTEG-4 strips covered commit sources, keeps late ones and accepts a new finding', () => {
  const covered = box.head();
  const late = box.commitFix();
  const ranking = ranked('red');
  ranking.notTriedLive = [];
  const finding = { title: 'New defect', summary: 'A fix is needed', type: 'New finding',
    source: [covered, 'finding:new'], links: [{ label: 'Code', target: 'file.txt#L1' }], questions: [standardQuestion('Risk')] };
  ranking.orange.push(finding);
  ranking.yellow.push({ ...finding, title: 'Reviewed commit', source: [covered], questions: [] });
  expect(run('place-ranking', ranking)).toMatchObject({ ok: true, problems: '' });
  const saved = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  expect(saved.orange.map(item => item.source)).toContainEqual([late]);
  expect(saved.orange.map(item => item.source)).toContainEqual(['finding:new']);
  expect(saved.yellow.some(item => item.title === 'Reviewed commit')).toBe(false);
  expect(saved.factory.at(-1)?.details).toBe('Dropped Reviewed commit because no listed sources remained.');
});

test('INTEG-4 checks left-off reasons and raises required tiers quietly', () => {
  const ranking = ranked();
  const decision = ranking.yellow.find(item => item.source.includes('DECIDE-1'));
  if (!decision) throw new Error('Expected an open decision');
  decision.questions = [];
  decision.type = '';
  decision.links = [];
  expect(run('place-ranking', ranking).ok).toBe(true);
  const read = (): Ranking => JSON.parse(box.read('artifacts/review-attention.json'));
  expect(read().yellow.find(item => item.source.includes('DECIDE-1'))).toMatchObject({
    type: 'Agent decision', links: [{ target: 'log:DECIDE-1' }],
  });
  expect(read().factory).toEqual([]);

  ranking.yellow = ranking.yellow.filter(item => item !== decision);
  ranking.leftOff = [{ source: 'DECIDE-1', reason: 'Definition settled it' }];
  expect(run('check-ranking', ranking).ok).toBe(true);
  ranking.leftOff[0].reason = '  ';
  expect(run('check-ranking', ranking).problems).toContain('DECIDE-1');
  ranking.leftOff.push({ source: 'DISPUTE-1', reason: 'Not eligible' });
  expect(run('check-ranking', ranking).problems).toContain('DISPUTE-1');
  const failedRow = ranking.red.shift();
  if (!failedRow) throw new Error('Expected a red item');
  ranking.yellow.push(failedRow);
  expect(run('place-ranking', ranking).ok).toBe(true);
  const repaired = read();
  expect(repaired.leftOff).toEqual([]);
  expect(repaired.red.flatMap(item => item.source)).toContain(failedRow.source[0]);
  expect(repaired.yellow.flatMap(item => item.source)).toContain('DECIDE-1');
  expect(repaired.factory).toEqual([]);
});

test.each(['factory:page-review', 'factory:archive-links'])('INTEG-4 rejects a ranker-owned %s', code => {
  const ranking = ranked();
  ranking.factory.push(factory('Factory', code));
  expect(run('check-ranking', ranking).problems).toContain(code);
});

test('INTEG-5 parsed schema options drive ranking and keep custom kinds', () => {
  const ranker = packNodes('implement-change').find(entry => entry.id === 'rank-review');
  const editor = packNodes('implement-change').find(entry => entry.id === 'review-page');
  if (!(ranker && editor)) throw new Error('Missing agent schemas');
  const rankSchema = outputSchema(ranker) as { properties: { yellow: { items: { properties: Record<string, unknown> } } } };
  const fields = rankSchema.properties.yellow.items.properties;
  expect(fields.type).toMatchObject({ type: 'array', minItems: 1, items: { enum: [
    'Risk', 'Failure', 'Agent decision', 'Dispute', 'Late commit', 'Human check', 'New finding', 'Factory',
  ] } });
  expect(fields.questions).toMatchObject({ items: { properties: { options: { items: {
    required: expect.arrayContaining(['kind']), properties: { kind: { enum: ['accept', 'follow-up', 'work'] } },
  } } } } });
  expect(fields).not.toHaveProperty('repeats');
  expect(outputSchema(editor)).toMatchObject({ properties: { edits: { items: { properties: { item: { properties: {
    title: { type: ['string', 'null'] }, questions: { anyOf: expect.arrayContaining([{ type: 'null' }]) },
  } } } } } } });

  const ranking = ranked();
  const decision = ranking.yellow.find(item => item.source.includes('DECIDE-1'));
  if (!decision) throw new Error('Missing decision');
  const types = fields.type as { items: { enum: string[] } };
  const [decisionType] = types.items.enum.filter(value => value === 'Agent decision');
  const custom = { ...decision, type: [decisionType], questions: [{ prompt: 'Keep this choice?', options: [
    { id: 'keep', label: 'Keep the earlier decision', kind: 'accept' },
    { id: 'fix', label: 'Incorrect wording', kind: 'accept', detail: 'Fix the edge case.' },
    { id: 'defer', label: 'Later', kind: 'follow-up' },
  ] }] };
  expect(run('place-ranking', { ...ranking, yellow: ranking.yellow.map(item => item === decision ? custom : item) }).ok).toBe(true);
  const saved = JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
  expect(saved.yellow.find(item => item.source.includes('DECIDE-1'))?.questions?.[0].options).toMatchObject([
    { id: 'keep', kind: 'accept', label: 'Keep the earlier decision' },
    { id: 'fix', kind: 'work', label: 'Fix it in the next round', detail: 'Fix the edge case.' },
    { id: 'defer', kind: 'follow-up', label: 'File a follow-up issue' },
  ]);
});

test('overlapping ranked sources are rejected and fallback keeps unique optional work', () => {
  const sources = ['DECIDE-1', 'DECIDE-2', 'DECIDE-3'];
  const question = standardQuestion('Agent decision');
  const concern = { type: 'Agent decision', title: 'Related choices', summary: 'Decisions to review.',
    links: [{ label: 'Decision', target: 'log:DECIDE-1' }], questions: [question] };
  const required = sources.map(source => ({ tier: 'yellow' as const, item: { ...concern, source: [source] } }));
  const rank = { ...emptyRanking(), red: [{ ...concern, source: sources.slice(0, 2) }],
    orange: [{ ...concern, title: 'Optional finding', summary: 'An unread finding still needs a choice.',
      source: [...sources.slice(1), 'REVIEW-2'], questions: [{ ...question, source: 'DECIDE-2' },
        { ...question, prompt: 'Check the optional finding?' }] }], yellow: [{ ...concern, source: ['DECIDE-2'] }] };
  expect(checkRanking(rank, required).problems).toContain('duplicate ranked source DECIDE-2');
  const placed = placeRanking(rank, required);
  expect(placed.red[0].source).toEqual(sources.slice(0, 2));
  expect(placed.orange).toMatchObject([{ source: ['DECIDE-3', 'REVIEW-2'],
    summary: 'An unread finding still needs a choice.', questions: [{ prompt: 'Check the optional finding?' }] }]);
  expect(placed.orange[0].questions).toHaveLength(1);
  expect(placed.yellow).toEqual([]);
  expect(checkRanking(placed, required, undefined, true).ok).toBe(true);
});

test('fallback merges overlapping required findings and decisions at the highest tier', () => {
  const decision: Item = { type: 'Agent decision', title: 'Recorded choice', summary: 'Keep the decision context.',
    source: ['DECIDE-1'], links: [{ label: 'Decision', target: 'log:DECIDE-1' }] };
  const finding: Item = { type: 'New finding, Agent decision', title: 'Promoted finding',
    summary: 'Fix the underlying defect.', details: 'The defect also affects the next round.',
    source: ['finding:promoted', 'DECIDE-1'], links: [{ label: 'Code', target: 'file.txt#L1' }],
    questions: [standardQuestion('New finding')] };
  const required = [{ tier: 'yellow' as const, item: decision }, { tier: 'red' as const, item: finding }];
  const placed = placeRanking(emptyRanking(), required);
  expect(placed.red).toMatchObject([{ type: 'New finding, Agent decision', source: ['finding:promoted', 'DECIDE-1'],
    title: finding.title, summary: finding.summary, links: [...finding.links, ...decision.links], questions: finding.questions }]);
  expect(placed.red[0].details).toContain(finding.details as string);
  expect(placed.red[0].details).toContain(decision.title);
  expect(placed.red[0].details).toContain(decision.summary);
  expect(placed.yellow).toEqual([]);
  expect(checkRanking(placed, required, undefined, true).ok).toBe(true);
});

function readPlaced(): Ranking {
  return JSON.parse(box.read('artifacts/review-attention.json')) as Ranking;
}

test('INTEG-3 placement saves a passing ranking with the author’s decision in orange', () => {
  const ranking = ranked();
  const [decision] = ranking.yellow.splice(0, 1);
  ranking.orange.push(decision);
  expect(run('place-ranking', ranking).ok).toBe(true);
  const saved = readPlaced();
  expect(saved.orange.find(item => item.source.includes('DECIDE-1'))).toEqual(decision);
  expect(saved.factory).toEqual([]);
  expect(run('prepare-page-review', {}).ok).toBe(true);
  const page = JSON.parse(box.read('artifacts/review-page-data.json')) as Ranking;
  expect(page.orange.find(item => item.source.includes('DECIDE-1'))).toMatchObject({
    title: decision.title, summary: decision.summary, questions: decision.questions,
  });
});

test('INTEG-3 placement keeps a concern while mending its evidence, retest option and broken link', () => {
  box.addBareOrigin();
  const output = 'acceptance-commands/round-1/proof.txt';
  writeRecordedOutput(box, `artifacts/${output}`, 'test passed\n', 'verify feature');
  box.write('artifacts/acceptance-commands/round-1/manifest.json', JSON.stringify([
    { title: 'Test result', shows: 'The check passed', excerpt: 'test passed', output: 'proof.txt' },
  ]));
  const ranking = ranked();
  const [decision] = ranking.yellow.splice(0, 1);
  const row = ranking.red.find(item => item.source.includes('CHECK-3')) as Item;
  const questions = [standardQuestion('Risk')];
  const merged = { ...row, title: 'An authored concern', summary: 'Authored summary', source: [...row.source, ...decision.source],
    questions: [{ ...questions[0], options: [...questions[0].options, retest] }],
    links: [{ label: 'Missing record', target: 'missing.txt' }], evidence: 'This is a sentence.' };
  ranking.red = ranking.red.filter(item => item !== row).concat(merged);
  ranking.orange.push({ ...merged, title: 'Unlinked optional finding', source: ['finding:unlinked'], links: [], evidence: '', basis: undefined });
  ranking.keyEvidence = [{ file: output }];
  expect(run('place-ranking', ranking).ok).toBe(true);
  const saved = readPlaced();
  expect(saved.red.find(item => item.title === merged.title)).toMatchObject({
    type: 'Failure, Agent decision', summary: merged.summary, evidence: '', questions,
    links: [...row.links, ...decision.links],
  });
  expect(saved.orange.some(item => item.source.includes('finding:unlinked'))).toBe(false);
  const details = saved.factory.find(item => item.source.includes('factory:placed'))?.details;
  expect(details).toBe('Dropped Unlinked optional finding because the item had no usable link or source record to link to.');
  expect(run('prepare-page-review', {}).ok).toBe(true);
  const page = JSON.parse(box.read('artifacts/review-page-data.json')) as Ranking;
  expect(page.red.find(item => item.title === merged.title)).toMatchObject({ summary: merged.summary, questions });
  expect(page.factory.find(item => item.source.includes('factory:placed'))?.details).toBe(details);
});

test('INTEG-3 placement raises a spec dispute and restores a failed row and a left-off finding', () => {
  box.write(`${folder}/dispute-log.md`, '## DISPUTE-1: Policy\nStatus: spec-change\n**Spec edit:** Permit this choice.\n');
  box.git('add', folder); box.commit('add dispute record');
  const finding: Item = { type: 'New finding', title: 'Missing test', summary: 'Add coverage.',
    links: [{ label: 'Test target', target: 'file.txt#L1' }], source: ['finding:missing'] };
  box.write('artifacts/review/findings.json', JSON.stringify([{ round: 1, tier: 'orange', item: finding }]));
  const ranking = ranked();
  const dispute = ranking.orange.find(item => item.source.includes('DISPUTE-1')) as Item;
  ranking.orange = ranking.orange.filter(item => !(item.source.includes('DISPUTE-1') || item.source.includes('finding:missing')));
  ranking.yellow.push(dispute);
  ranking.red = ranking.red.filter(item => !item.source.includes('CHECK-3'));
  ranking.leftOff = [{ source: 'finding:missing', reason: 'Omitted by the ranker' }];
  expect(run('place-ranking', ranking).ok).toBe(true);
  const saved = readPlaced();
  expect(saved.leftOff).toEqual([]);
  expect(saved.red.flatMap(item => item.source)).toContain('CHECK-3');
  expect(saved.orange.flatMap(item => item.source)).toContain('finding:missing');
  const placedDispute = saved.orange.find(item => item.source.includes('DISPUTE-1'));
  expect(placedDispute?.questions?.[0]?.options.map(option => option.id)).toEqual(['spec-edit', 'follow-up', 'drop']);
  expect(saved.factory).toEqual([]);
});

test('fallback limits key evidence to five valid picks and permits none', () => {
  const media = Array.from({ length: 6 }, (_, number) => `evidence-${number}`);
  const context = { media, commands: [], journeys: [], commits: [], dismissed: [] };
  const ranking = { ...emptyRanking(), keyEvidence: ['absent', ...media].map(file => ({ file })) };
  const placed = placeRanking(ranking, [], context);
  expect(placed.keyEvidence?.map(pick => pick.file)).toEqual(media.slice(0, 5));
  expect(placed.factory).toEqual([]);
  const allInvalid = placeRanking({ ...ranking, keyEvidence: [{ file: 'absent' }] }, [], context);
  expect(allInvalid.keyEvidence).toEqual([]);
  expect(allInvalid.factory).toEqual([]);
});

test('placement quietly drops invalid Not tried live lines', () => {
  const valid = { feature: 'Covered feature', tests: 'CI test', source: ['CHECK-1'] };
  const ranking = { ...emptyRanking(), notTriedLive: [
    valid, { ...valid, tests: '' }, { ...valid, source: ['DECIDE-1'] },
  ] };
  const { required, context } = inventory(input());
  const list = required.filter(row => row.tier === 'list');
  expect(checkRanking(ranking, list, context).ok).toBe(false);
  const placed = placeRanking(ranking, list, context);
  expect(placed.notTriedLive).toEqual([valid]);
  expect(placed.factory).toEqual([]);
});

test('INTEG-3 placement creates source links for a linkless merged concern and replaces an unusable retest question', () => {
  const files = ['proof.txt', 'other.txt'];
  const ids = files.map(file => `acceptance-commands/round-1/${file}`);
  for (const path of ids) writeRecordedOutput(box, `artifacts/${path}`, 'test passed\n');
  box.write('artifacts/acceptance-commands/round-1/manifest.json', JSON.stringify(files.map(output =>
    ({ title: 'Test result', outcome: 'The check passed', excerpt: 'test passed', output }))));
  expect(inventory(input()).context.commands).toEqual(ids);
  const ranking = ranked();
  const [decision] = ranking.yellow.splice(0, 1);
  const row = ranking.red.find(item => item.source.includes('CHECK-3')) as Item;
  const merged = { ...row, title: 'Authored overlap', summary: 'The decision affects this check.',
    source: [...row.source, ...decision.source], links: [], evidence: ids.join(' '),
    questions: [{ prompt: 'Try it?', options: [retest, standardQuestion('Risk').options[1]] }] };
  ranking.red = ranking.red.filter(item => item !== row).concat(merged);
  expect(run('place-ranking', ranking).ok).toBe(true);
  const saved = readPlaced();
  expect(saved.red.find(item => item.title === merged.title)).toMatchObject({
    summary: merged.summary, evidence: '', links: [...row.links, ...decision.links], questions: [standardQuestion('Risk')],
  });
  expect(saved.factory).toEqual([]);
});

test('INTEG-3 placement keeps a concern whose valid target has an empty link label', () => {
  const ranking = ranked();
  ranking.orange.push({ type: 'Risk', title: 'Authored risk with a link', summary: 'Explain the impact.',
    source: ['risk:authored'], links: [{ label: '', target: 'file.txt#L1' }], questions: [standardQuestion('Risk')] });
  expect(run('place-ranking', ranking).ok).toBe(true);
  const saved = readPlaced();
  expect(saved.orange.find(item => item.source.includes('risk:authored'))).toMatchObject({
    title: 'Authored risk with a link', summary: 'Explain the impact.', links: [{ label: 'Source', target: 'file.txt#L1' }],
  });
  expect(saved.factory).toEqual([]);
});

test('INTEG-3 placement terminates when the only required decision link cannot be recovered', () => {
  box.write(`${folder}/decision-log.md`, '## DECIDE-1: Choice\nOpen.\n\n## DECIDE-2: Uncommitted record\nOpen.\n');
  const result = Bun.spawnSync([process.execPath, scriptPath('finish')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: input().dir, INPUTS_OP: 'place-ranking',
    INPUTS_CHANGE_FOLDER: folder, INPUTS_RESULT: JSON.stringify(emptyRanking()),
  } });
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain('deterministic ranking failed: missing links for Uncommitted record');
  expect(box.exists('artifacts/review-attention.json')).toBe(false);
});

test('placement quietly merges two reports of one finalize failure', () => {
  box.write('artifacts/step-results.json', JSON.stringify({ finalize: failed }));
  const ranking = ranked();
  const final = ranking.red.find(item => item.source.includes('failure:finalize')) as Item;
  ranking.orange.push({ ...final, title: 'CI symptom', summary: 'The same check failed after the push.' });
  expect(run('place-ranking', ranking).ok).toBe(true);
  const saved = readPlaced();
  const all = [...saved.red, ...saved.orange, ...saved.yellow].filter(item => item.source.includes('failure:finalize'));
  expect(all).toHaveLength(1);
  expect(saved.red).toContainEqual(all[0]);
  expect(all[0].details).toContain('The same check failed after the push.');
  expect(saved.factory).toEqual([]);
  expect(run('prepare-page-review', {}).ok).toBe(true);
  const page = JSON.parse(box.read('artifacts/review-page-data.json')) as Ranking;
  expect([...page.red, ...page.orange].filter(item => item.source.includes('failure:finalize'))).toHaveLength(1);
  expect(page.red.find(item => item.source.includes('failure:finalize'))?.details).toContain('The same check failed after the push.');
});
