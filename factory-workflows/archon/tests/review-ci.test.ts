import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { citesCiTest, testPlanIds } from '../.shared/lib/review-ci.ts';
import { emptyRanking, inventory } from '../.shared/lib/review-inventory.ts';
import { checkRanking } from '../.shared/lib/review-package.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

const plan = '### INTEG-1: Integration\n### E2E-1: End to end\n';

test('review CI reads only integration and end-to-end headings as plan definitions', () => {
  const otherText = 'See INTEG-2\n## INTEG-3: Wrong level\n### INTEG-4 without a colon\n### UNIT-1: Unit\n';
  expect([...testPlanIds(otherText + plan.replaceAll('\n', '\r\n')).ci]).toEqual(['INTEG-1', 'E2E-1']);
  expect(testPlanIds('').ci.size).toBe(0);
});

const committedBlob = () => ({ status: 0, stdout: 'blob\n', stderr: '' });

test('review CI vetoes a file-only citation for a live test excluded from CI', () => {
  const ids = testPlanIds([
    '### INTEG-1: External publish', '- Execution: bun test ./tests/live/Publish.test.ts', '- Live effects: publishes a record',
    '### E2E-1: Live in CI', '- Execution: bun test tests/live/ci.test.ts', '- Live effects: publishes a record', '- Live in CI: yes',
    '### INTEG-2: Local test', '- Execution: bun test tests/local.test.ts',
  ].join('\n'));
  expect(citesCiTest(committedBlob, ids, 'Allowance spent. See tests/live/Publish.test.ts.')).toBe(false);
  expect(citesCiTest(committedBlob, ids, 'INTEG-2', 'Run ./tests/live/Publish.test.ts')).toBe(false);
  expect(citesCiTest(committedBlob, ids, 'Run tests/live/ci.test.ts')).toBe(true);
  expect(citesCiTest(committedBlob, ids, 'Run tests/local.test.ts')).toBe(true);
});

test.each(['`', '~'])('review CI skips headings and fields inside %s fences', delimiter => {
  const ids = testPlanIds([
    '### E2E-1: Outside CI', `${delimiter.repeat(4)}sh`, '# start the server',
    delimiter.repeat(3), '### E2E-99: Example', '- Live in CI: yes', delimiter.repeat(5),
    '- Live effects: opens one record', '### INTEG-1: Local', '~~~', '- Live effects: example', '~~~',
  ].join('\r\n'));
  expect([...ids.ci]).toEqual(['INTEG-1']);
  expect([...ids.liveOutsideCi]).toEqual(['E2E-1']);
  expect(citesCiTest(committedBlob, ids, 'E2E-1')).toBe(false);
});

test('review CI vetoes a path named only in an excluded entry’s fenced commands', () => {
  const ids = testPlanIds([
    '### E2E-1: Outside CI', '- Execution:', '  ```sh', '# prepare the sandbox',
    'bun test ./tests/live/publish.test.ts', '  ```', '- Live effects: creates one record',
    '### E2E-2: Local', '- Execution:', '~~~sh', 'bun test tests/local.test.ts', '~~~',
  ].join('\n'));
  expect(citesCiTest(committedBlob, ids, 'Allowance spent for tests/live/publish.test.ts')).toBe(false);
  expect(citesCiTest(committedBlob, ids, 'tests/local.test.ts')).toBe(true);
});

test('review CI keeps live fields in a subsection attached to the numbered entry', () => {
  const ids = testPlanIds([
    '### INTEG-1: Publish a record', '#### Execution', '- Live effects: publishes a record',
    '### INTEG-2: Read locally',
  ].join('\n'));
  expect(citesCiTest(committedBlob, ids, 'INTEG-1 and INTEG-2')).toBe(false);
  expect(citesCiTest(committedBlob, ids, 'INTEG-2')).toBe(true);
});

describe('review CI inventory', () => {
  const folder = 'openspec/changes/demo';
  let box: Sandbox;

  beforeEach(() => { box = createSandbox(); });
  afterEach(() => box.dispose());

  function finalize(ok = true) {
    box.write('artifacts/step-results.json', JSON.stringify({ finalize: { ok } }));
  }

  function ci(headSha: string, status = 'passed') {
    box.write('artifacts/ci/latest.json', JSON.stringify({ status, headSha, hadChecks: true, passedChecks: [{ name: 'test' }] }));
  }

  function setup(rows: string[], { testPlan = plan, legacy = false }: { testPlan?: string | null; legacy?: boolean } = {}) {
    const header = legacy ? '| ID | Behavior | Evidence | Status |' : '| ID | Behavior | How to verify | Evidence | Status |';
    const separator = legacy ? '|---|---|---|---|' : '|---|---|---|---|---|';
    box.write(`${folder}/checklist.md`, [header, separator, ...rows].join('\n'));
    if (testPlan !== null) box.write(`${folder}/test-plan.md`, testPlan);
    box.git('add', '.');
    const head = box.commit('definition and tests');
    box.write('artifacts/pull-request.json', JSON.stringify({ head_revision: head }));
    finalize();
    ci(head);
  }

  const required = () => inventory({ exec: box.exec, dir: box.path('artifacts'), changeFolder: folder })
    .required.filter(row => row.item.source[0].startsWith('CHECK-'));
  const tiers = () => required().map(row => row.tier);

  test('credits defined INTEG and E2E IDs from either checklist column', () => {
    setup([
      '| CHECK-1 | Integration | | Ran `INTEG-1`. | not verified |',
      '| CHECK-2 | End to end | | Deferred (E2E-1). | not verified |',
      '| CHECK-3 | Integration | Run INTEG-1. | Deferred | not verified |',
      '| CHECK-4 | End to end | Run `E2E-1`. | | not verified |',
    ]);
    expect(tiers()).toEqual(['list', 'list', 'list', 'list']);
    expect(required()[2].tests).toBe('Deferred');
  });

  test('INTEG-8 excludes live tests outside CI before other citations can supply credit', () => {
    const testPlan = [
      '### INTEG-1: Shared record', '- Live effects: Creates a record.',
      '### INTEG-2: On push', '- Live effects: Creates another record.', '- **Live in CI:** Yes, on each push',
      '### E2E-1: Local', '',
    ].join('\n');
    box.write('tests/on-head.test.ts', 'export {};');
    setup([
      '| CHECK-1 | Live | INTEG-1 | | not verified |',
      '| CHECK-2 | Live with file | INTEG-1 | tests/on-head.test.ts | not verified |',
      '| CHECK-3 | Live plus CI | INTEG-1 | E2E-1 | not verified |',
      '| CHECK-4 | Live in CI | INTEG-2 | | not verified |',
      '| CHECK-5 | Local | E2E-1 | | not verified |',
    ], { testPlan });
    expect(tiers()).toEqual(['red', 'red', 'red', 'list', 'list']);
  });

  test('INTEG-8 live effects can start with punctuation or appear on a following line', () => {
    const effects = ['`gh issue create` opens one issue', '"Creates one record"', '(one record per run)', '\n  - Creates one record', 'None until it opens a record', 'None.'];
    const testPlan = effects.map((value, index) => `### INTEG-${index + 1}: Example\n- **Live effects:** ${value}`).join('\n');
    setup(effects.map((_, index) => `| CHECK-${index + 1} | Behavior | INTEG-${index + 1} | | not verified |`), { testPlan });
    expect(tiers()).toEqual(['red', 'red', 'red', 'red', 'red', 'list']);
  });

  test.each([false, true])('INTEG-8 honors explicit live settings under unnumbered headings (with subsections: %s)', subsections => {
    const testPlan = [
      '## Maintenance checks',
      '#### Publish a record',
      ...(subsections ? ['##### Execution', '```sh', 'bun test ./tests/live/publish.test.ts', '```', '##### Allowance']
        : ['- Execution: bun test ./tests/live/publish.test.ts']),
      '- Live effects: publishes a record',
      '### Read a record', '- Execution: bun test tests/read.test.ts', '- Live effects: publishes a record', '- **Live in CI:** Yes, on each push',
      '### Validate locally', '- Execution: bun test tests/local.test.ts',
    ].join('\n');
    for (const path of ['tests/live/publish.test.ts', 'tests/read.test.ts', 'tests/local.test.ts']) box.write(path, 'export {};');
    setup([
      '| CHECK-1 | Outside CI | tests/live/publish.test.ts | Allowance spent | not verified |',
      '| CHECK-2 | In CI | tests/read.test.ts | | not verified |',
      '| CHECK-3 | Local | tests/local.test.ts | | not verified |',
    ], { testPlan });
    expect(tiers()).toEqual(['red', 'list', 'list']);
  });

  test('rejects undefined IDs and partial tokens', () => {
    setup([
      '| CHECK-1 | Unknown ID | | INTEG-9 | not verified |',
      '| CHECK-2 | Prefix of a defined ID | INTEG-1 | | not verified |',
      '| CHECK-3 | Longer than a defined ID | INTEG-123 | | not verified |',
      '| CHECK-4 | Part of another token | prefix-INTEG-12 | | not verified |',
    ], { testPlan: '### INTEG-12: Integration\n' });
    expect(tiers()).toEqual(['red', 'red', 'red', 'red']);
  });

  test('rejects a plan citation when the plan is missing', () => {
    setup(['| CHECK-1 | Feature | | INTEG-1 | not verified |'], { testPlan: null });
    expect(tiers()).toEqual(['red']);
  });

  test.each(['finalize failed', 'CI failed', 'CI passed on an earlier head'])('rejects a defined test when %s', reason => {
    const earlier = box.head();
    setup(['| CHECK-1 | Feature | INTEG-1 | | not verified |']);
    if (reason === 'finalize failed') finalize(false);
    if (reason === 'CI failed') ci(box.head(), 'failed');
    if (reason === 'CI passed on an earlier head') ci(earlier);
    expect(tiers()).toEqual(['red']);
  });

  test('outside-CI phrases in either column veto plan IDs and committed test paths', () => {
    box.write('tests/on-head.test.ts', 'export {};');
    setup([
      '| CHECK-1 | Feature | INTEG-1 | outside CI | not verified |',
      '| CHECK-2 | Feature | not run by CI | E2E-1 | not verified |',
      '| CHECK-3 | Feature | tests/on-head.test.ts | not run in CI | not verified |',
      '| CHECK-4 | Feature | excluded from CI | tests/on-head.test.ts | not verified |',
    ]);
    expect(tiers()).toEqual(['red', 'red', 'red', 'red']);
  });

  test('file citations in How to verify still require a test blob at HEAD', () => {
    box.write('tests/on-head.test.ts', 'export {};');
    box.write('tests/notes.md', '# Notes');
    setup([
      '| CHECK-1 | Committed test | Run `./tests/on-head.test.ts`. | | not verified |',
      '| CHECK-2 | Test outside HEAD | tests/untracked.test.ts | | not verified |',
      '| CHECK-3 | Markdown | tests/notes.md | | not verified |',
    ]);
    box.write('tests/untracked.test.ts', 'export {};');
    expect(tiers()).toEqual(['list', 'red', 'red']);
  });

  test('keeps inspection and unlisted command rows red', () => {
    setup([
      '| CHECK-1 | Inspect | Inspect the source | | not verified |',
      '| CHECK-2 | Command | bun run manual-check | | not verified |',
    ]);
    expect(tiers()).toEqual(['red', 'red']);
  });

  test('CI credit leaves failed and verified statuses alone', () => {
    setup([
      '| CHECK-1 | Failure | INTEG-1 | | failed |',
      '| CHECK-2 | Verified | INTEG-1 | | verified |',
    ]);
    expect(required().map(row => [row.item.source[0], row.tier])).toEqual([['CHECK-1', 'red']]);
  });

  test('credits Evidence in a checklist with no How to verify column', () => {
    setup(['| CHECK-1 | Feature | INTEG-1 | not verified |'], { legacy: true });
    expect(tiers()).toEqual(['list']);
  });

  test('ranking requires a credited plan test row and accepts it on Not tried live', () => {
    setup(['| CHECK-1 | Feature | | INTEG-1 | not verified |']);
    const items = required();
    const ranking = emptyRanking();
    expect(checkRanking(ranking, items)).toMatchObject({ ok: false });
    expect(checkRanking(ranking, items).problems).toContain('CHECK-1');
    ranking.notTriedLive.push({ feature: 'Feature', tests: 'INTEG-1', source: ['CHECK-1'] });
    expect(checkRanking(ranking, items).ok).toBe(true);
  });
});
