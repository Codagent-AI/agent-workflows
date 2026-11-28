import { commands, reviewMedia, roundProblems } from '../.archon/workflows/codagent/.shared/lib/review-media.ts';
import { humanChecks } from '../.archon/workflows/codagent/.shared/lib/review-inventory.ts';
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { checkEvidence, evidenceRows, manualTestIds } from '../.archon/workflows/codagent/.shared/lib/evidence.ts';
import { planProblems, namedByFinding } from '../.archon/workflows/codagent/.shared/lib/checklist-plan.ts';
import { rawCells } from '../.archon/workflows/codagent/.shared/lib/checklist.ts';
import { displayExcerpt } from '../.archon/workflows/codagent/.shared/lib/review-send.ts';
import { type Sandbox, createSandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => {
  box = createSandbox();
});
afterEach(() => box.dispose());

const HEADER = '| ID | Behavior | How to verify | Evidence | Status |\n|----|----|----|----|----|\n';
const PLAN_HEADER = '| ID | Behavior | How to verify |\n|----|----|----|\n';

describe('evidenceRows', () => {
  test('reads id, status, cited files and whether the evidence has text', () => {
    const rows = evidenceRows(`${HEADER}| L-1 | x | y | Ran it: \`export.log\`, pass | **Verified** |\n| I-2 | x | y | | Not  Verified |\n`);
    expect(rows).toEqual([
      { id: 'L-1', status: 'verified', cited: ['export.log'], hasText: true },
      { id: 'I-2', status: 'not verified', cited: [], hasText: false },
    ]);
  });

  test('returns undefined without Status and Evidence columns', () => {
    expect(evidenceRows('| ID | Behavior |\n|--|--|\n| L-1 | x |\n')).toBeUndefined();
  });

  test('drops cited paths that climb out of the evidence directory', () => {
    const rows = evidenceRows(`${HEADER}| L-1 | x | y | \`../checklist.md\` \`a/../b\` \`ok.log\` | verified |\n`);
    expect(rows?.[0].cited).toEqual(['ok.log']);
  });

  test('numbers rows that have no ID', () => {
    const rows = evidenceRows('| Evidence | Status |\n|--|--|\n| a | open |\n');
    expect(rows?.[0].id).toBe('row 1');
  });
});

describe('manualTestIds and namedByFinding', () => {
  test('a finding names a new checklist row without also naming a longer number', () => {
    expect(namedByFinding('CHECK-2', 'CHECK-2 needs evidence')).toBe(true);
    expect(namedByFinding('CHECK-2', 'CHECK-20 needs evidence')).toBe(false);
  });
  test('manualTestIds lists new and legacy manual IDs once, sorted', () => {
    expect(manualTestIds('AT-003, HT-1, JOURNEY-2, HUMAN-3, AT-003 again; XAT-9 and NAT-2-1 are not ids')).toEqual(['AT-003', 'HT-1', 'HUMAN-3', 'JOURNEY-2']);
  });

  test('a finding names a row by any of its ids', () => {
    expect(namedByFinding('L-1, I-1', '1. I-1: the e2e test never exports')).toBe(true);
  });

  test('an id is not named by a longer or prefixed id', () => {
    expect(namedByFinding('L-1', 'No findings. L-10 and XL-1 are fine.')).toBe(false);
  });

  test('a row without an id-shaped cell is named by its text', () => {
    expect(namedByFinding('new', 'the new row is wrong')).toBe(true);
    expect(namedByFinding('', 'anything')).toBe(false);
  });
});

describe('checkEvidence (check-evidence.sh)', () => {
  const evidenceDir = (): string => box.path('output/evidence');
  const checklistFile = (): string => box.path('checklist.md');
  const planFile = (): string => box.path('output/planned-checklist.md');
  const problemsFile = (): string => box.path('output/problems.txt');

  /** The checklist as it was planned: the same rows without Evidence and Status. */
  function planFrom(checklist: string): string {
    const isTable = (line: string): boolean => line.trimStart().startsWith('|');
    const lines = checklist.split('\n');
    const start = lines.findIndex(line => {
      const names = isTable(line) ? rawCells(line).map(name => name.toLowerCase()) : [];
      return names.includes('status') && names.includes('evidence');
    });
    if (start < 0) return '\n';
    const table: string[] = [];
    for (const line of lines.slice(start)) {
      if (!isTable(line)) break;
      table.push(line);
    }
    const keep = rawCells(table[0]).flatMap((name, index) =>
      ['evidence', 'status'].includes(name.toLowerCase()) ? [] : [index]
    );
    const out = table.map(line => {
      if (/^[ \t]*\|[ \t:|-]*$/.test(line)) return `|${keep.map(() => '----').join('|')}|`;
      const row = rawCells(line);
      return `| ${keep.map(index => (row[index] ?? '').replaceAll('|', '\\|')).join(' | ')} |`;
    });
    return `${out.join('\n')}\n`;
  }

  interface Setup {
    checklist?: string;
    evidence?: Record<string, string>;
    /** The planned checklist; derived from the checklist when omitted. */
    plan?: string;
    findings?: string;
  }
  function check({ checklist, evidence = {}, plan, findings }: Setup) {
    box.write('output/evidence/.keep', '');
    for (const [name, content] of Object.entries(evidence)) box.write(`output/evidence/${name}`, content);
    if (checklist !== undefined) {
      const text = checklist.replaceAll('{{evidence}}', evidenceDir());
      box.write('checklist.md', text);
      box.write('output/planned-checklist.md', plan ?? planFrom(text));
    } else if (plan !== undefined) {
      box.write('output/planned-checklist.md', plan);
    }
    return checkEvidence({
      checklistFile: checklistFile(),
      evidenceDir: `${evidenceDir()}/`,
      problemsFile: problemsFile(),
      planFile: planFile(),
      findings,
    });
  }
  const passes = (setup: Setup): void => {
    const result = check(setup);
    expect(result.problems).toBe('');
    expect(result.ok).toBe(true);
  };
  const failsWith = (setup: Setup, ...wants: string[]): void => {
    const result = check(setup);
    expect(result.ok).toBe(false);
    for (const want of wants) expect(result.problems).toContain(want);
  };

  test('a complete record passes', () => {
    passes({
      checklist: `# Checklist\n\n${HEADER}| L-1 | Export works | e2e | Ran it: \`export.log\`, pass | **Verified** |\n| I-2 | Rejects bad input | unit | Fails: empty input accepted | failed |\n| I-3 | Prints on paper | manual | No printer in the sandbox | Not Verified |\n\nNotes after the table.\n`,
      evidence: { 'export.log': 'PASS\n' },
    });
  });

  test('an absolute path inside the evidence directory counts', () => {
    passes({ checklist: `${HEADER}| L-1 | Export works | e2e | \`{{evidence}}/export.log\` | verified |\n`, evidence: { 'export.log': 'PASS\n' } });
  });

  test('an escaped pipe stays inside its cell', () => {
    passes({ checklist: `${HEADER}| L-1 | Reads a \\| b | e2e | \`export.log\` | verified |\n`, evidence: { 'export.log': 'PASS\n' } });
  });

  test('a glob is not expanded against the working directory', () => {
    failsWith(
      { checklist: `${HEADER}| L-1 | Export works | e2e | \`*\` | verified |\n`, evidence: { 'checklist.md': 'not evidence\n' } },
      'L-1 is verified but cites no non-empty file'
    );
  });

  test('a cited path may contain spaces', () => {
    passes({
      checklist: `${HEADER}| L-1 | Export works | e2e | \`browser journey.log\` | verified |\n| L-2 | Import works | e2e | \`{{evidence}}/browser journey.log\` | verified |\n`,
      evidence: { 'browser journey.log': 'PASS\n' },
    });
  });

  test('an open row fails', () => {
    failsWith({ checklist: `${HEADER}| L-1 | Export works | e2e | | open |\n` }, "L-1 has status 'open'");
  });

  test('a cited acceptance or human-only test fails', () => {
    failsWith(
      {
        checklist: `${HEADER}| L-1 | Export works | AT-003 | \`export.log\` | verified |\n| L-2 | Prints | HT-1 | Needs a printer | not verified |\n`,
        evidence: { 'export.log': 'PASS\n' },
      },
      'cites manual tests, which are not checklist checks: AT-003, HT-1'
    );
  });

  test('a verified row without an evidence file fails', () => {
    failsWith(
      { checklist: `${HEADER}| L-1 | Export works | e2e | Ran \`npm test\`, see \`missing.log\` | verified |\n` },
      'L-1 is verified but cites no non-empty file'
    );
  });

  test('an empty evidence file does not count', () => {
    failsWith(
      { checklist: `${HEADER}| L-1 | Export works | e2e | \`export.log\` | verified |\n`, evidence: { 'export.log': '' } },
      'L-1 is verified but cites no non-empty file'
    );
  });

  test('paths outside the evidence directory do not count', () => {
    failsWith(
      { checklist: `${HEADER}| L-1 | Export works | e2e | \`../checklist.md\` and \`/etc/hosts\` | verified |\n` },
      'L-1 is verified but cites no non-empty file'
    );
  });

  test('a failed or unverified row must say why', () => {
    failsWith(
      { checklist: `${HEADER}| L-1 | Export works | e2e | | failed |\n| L-2 | Import works | e2e |  | not verified |\n` },
      'L-1 is failed but its Evidence cell does not say why',
      'L-2 is not verified but its Evidence cell does not say why'
    );
  });

  test('a list without Status and Evidence columns fails', () => {
    failsWith(
      { checklist: '| ID | Behavior |\n|----|----|\n| L-1 | Export works |\n', plan: PLAN_HEADER },
      'no Markdown table with Status and Evidence columns'
    );
  });

  test('a table without rows fails', () => {
    failsWith({ checklist: HEADER }, 'the checklist table has no rows');
  });

  test('filled-in planned rows match the plan, including repeated rows', () => {
    passes({
      plan: `${PLAN_HEADER}| L-1 | Export works | e2e |\n| L-1 | Export  works | e2e |\n`,
      checklist: `${HEADER}| L-1 | Export works | e2e | \`export.log\` | verified |\n| L-1 | Export works | e2e | \`export.log\` | verified |\n`,
      evidence: { 'export.log': 'PASS\n' },
    });
  });

  test('an annotated ID column header still matches the plan', () => {
    passes({
      plan: '| ID (merged; original IDs) | Behavior | How to verify |\n|----|----|----|\n| M-1 (L-1, I-1) | Export works | e2e |\n',
      checklist:
        '| ID (merged; original IDs) | Behavior | How to verify | Evidence | Status |\n|----|----|----|----|----|\n| M-1 (L-1, I-1) | Export works | e2e | `export.log` | verified |\n',
      evidence: { 'export.log': 'PASS\n' },
    });
  });

  test('an earlier ID table without Status and Evidence is not compared with the plan', () => {
    passes({
      plan: `${PLAN_HEADER}| L-1 | Export works | e2e |\n`,
      checklist: `| ID | Source |\n|----|----|\n| L-1 | spec |\n\n${HEADER}| L-1 | Export works | e2e | \`export.log\` | verified |\n`,
      evidence: { 'export.log': 'PASS\n' },
    });
  });

  test('a changed, removed, or added row fails before the audit', () => {
    failsWith(
      {
        plan: `${PLAN_HEADER}| L-1 | Export works | e2e |\n| L-2 | Import works | unit |\n`,
        checklist: `${HEADER}| L-1 | Export works | build | \`export.log\` | verified |\n| I-9 | Extra | unit | \`export.log\` | verified |\n`,
        evidence: { 'export.log': 'PASS\n' },
      },
      'L-1 was changed or removed',
      'L-2 was changed or removed',
      'I-9 is not in the planned checklist'
    );
  });

  test('a lost planned column fails', () => {
    failsWith(
      {
        plan: '| ID | Behavior | Spec reference | How to verify |\n|----|----|----|----|\n| L-1 | Export works | spec | e2e |\n',
        checklist: `${HEADER}| L-1 | Export works | e2e | \`export.log\` | verified |\n`,
        evidence: { 'export.log': 'PASS\n' },
      },
      'lost the planned column(s) spec reference'
    );
  });

  test('after the audit, named rows may change and rows may be added', () => {
    passes({
      plan: `${PLAN_HEADER}| L-1, I-1 | Export works | e2e |\n`,
      findings: '1. I-1: the e2e test never exports',
      checklist: `${HEADER}| L-1, I-1 | Export works | stronger e2e | \`export.log\` | verified |\n| new | Cleans up | unit | \`export.log\` | verified |\n`,
      evidence: { 'export.log': 'PASS\n' },
    });
  });

  test('after the audit, an unnamed row still may not change', () => {
    failsWith(
      {
        plan: `${PLAN_HEADER}| L-1 | Export works | e2e |\n`,
        findings: 'No findings. L-10 and XL-1 are fine.',
        checklist: `${HEADER}| L-1 | Export works | build | \`export.log\` | verified |\n`,
        evidence: { 'export.log': 'PASS\n' },
      },
      'L-1 was changed or removed',
      'only a row an audit finding names may change them'
    );
  });

  test('a missing list fails', () => {
    failsWith({}, 'is missing or empty');
  });

  test('an unreadable plan fails', () => {
    box.write('checklist.md', `${HEADER}| L-1 | x | y | \`export.log\` | verified |\n`);
    box.write('output/evidence/export.log', 'PASS\n');
    const result = checkEvidence({
      checklistFile: checklistFile(),
      evidenceDir: evidenceDir(),
      problemsFile: problemsFile(),
      planFile: planFile(),
    });
    expect(result.ok).toBe(false);
    expect(result.problems).toContain('cannot read');
  });

  test('the problems file records each failure and is removed on success', () => {
    const input = { checklistFile: checklistFile(), evidenceDir: evidenceDir(), problemsFile: problemsFile(), planFile: planFile() };
    box.write('output/evidence/.keep', '');
    box.write('output/planned-checklist.md', `${PLAN_HEADER}| L-1 | Export works | e2e |\n`);

    expect(checkEvidence(input).ok).toBe(false);
    expect(box.read('output/problems.txt')).toContain('is missing or empty');

    box.write('checklist.md', `${HEADER}| L-1 | Export works | e2e | \`export.log\` | verified |\n`);
    expect(checkEvidence(input).ok).toBe(false);
    expect(box.read('output/problems.txt')).toContain('L-1 is verified but cites no non-empty file');
    expect(box.read('output/problems.txt')).toStartWith('- ');

    box.write('output/evidence/export.log', 'PASS\n');
    expect(checkEvidence(input).ok).toBe(true);
    expect(box.exists('output/problems.txt')).toBe(false);
  });

  test('planProblems reports an unreadable checklist', () => {
    box.write('output/planned-checklist.md', `${PLAN_HEADER}| L-1 | x | y |\n`);
    expect(planProblems(box.path('nope.md'), planFile(), undefined)[0]).toContain('cannot read');
  });
});

test('the ranking inventory extracts only checks in the human-only section', () => {
  const folder = 'openspec/changes/test';
  box.write(`${folder}/test-plan.md`, '## Human-Only Testing\n### HUMAN-2: Inspect the layout\n## End-to-End Tests\n### E2E-1: Submit\n');
  expect(humanChecks(folder)).toEqual([{ code: 'HUMAN-2', title: 'Inspect the layout' }]);
});

test('command manifests validate whole lines, normalize excerpts, and reach ranking preparation', () => {

  const start = box.head();
  const input = { start, dir: box.path('artifacts'), changeFolder: 'openspec/changes/demo' };
  box.write('artifacts/pull-request.json', JSON.stringify({ head_revision: start }));
  box.write(`${input.changeFolder}/checklist.md`, '| ID | Behavior | Status |\n|---|---|---|\n| C-1 | Export | verified |\n');
  const base = 'artifacts/acceptance-commands/round-1';
  const entry = { title: 'Check export', shows: 'Rejects input', revision: input.start, command: 'tool verify', excerpt: '  invalid\n  detail', output: 'ok.txt' };
  box.write(`${base}/ok.txt`, '\u001b[31m  invalid\u001b[0m\r\n  detail\r\nfull only\r\n');
  const twenty = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n');
  box.write(`${base}/long.txt`, `${twenty}\nline 20\n`);
  const bad = [{ ...entry, excerpt: 'invalid' }, { ...entry, output: 'missing.txt' },
    { ...entry, output: 'long.txt', excerpt: `${twenty}\nline 20` }, { output: 'bad.txt' }, { ...entry, excerpt: '' }];
  box.write(`${base}/manifest.json`, JSON.stringify([entry, { ...entry, output: 'long.txt', excerpt: twenty }, ...bad]));
  box.write('artifacts/acceptance-screenshots/round-2/screen.png', 'example');
  box.write('artifacts/acceptance-screenshots/round-2/manifest.json', JSON.stringify([
    { file: 'screen.png', title: 'Screen', shows: 'Shows export', revision: input.start, alt: 'Export' }, null,
  ]));
  const media = reviewMedia(input.dir);
  expect(media.commands.map(command => command.excerpt)).toEqual([entry.excerpt, twenty]);
  expect(media.commands[0]).toMatchObject({ file: 'acceptance-commands/round-1/ok.txt', round: 1 });
  expect(media.problems).toHaveLength(6);
  expect(media.problems.map(problem => problem.path)).toEqual(expect.arrayContaining([
    box.path(`${base}/missing.txt`), box.path(`${base}/long.txt`), box.path(`${base}/manifest.json`),
  ]));
  const script = '../.archon/workflows/codagent/implement-change/scripts/finish.ts';
  const result = Bun.spawnSync([process.execPath, new URL(script, import.meta.url).pathname], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: input.dir, INPUTS_OP: 'prepare-ranking', INPUTS_CHANGE_FOLDER: input.changeFolder,
  } });
  expect(result.exitCode).toBe(0);
  const evidence = JSON.parse(box.read('artifacts/review/evidence.json'));
  expect(evidence.map((value: { round: number }) => value.round)).toEqual([2, 1, 1]);
  expect(JSON.parse(box.read('artifacts/review/media-problems.json'))).toHaveLength(6);
  expect(reviewMedia(box.path('empty'))).toMatchObject({ commands: [], shots: [], problems: [] });
});

test("a round's evidence problems name only that round's bad records, and the check reports them", () => {
  const dir = box.path('artifacts');
  const entry = { title: 'Check', shows: 'Exit', revision: 'abc', command: 'test', excerpt: 'reworded', output: 'run.txt' };
  for (const round of [1, 10]) {
    box.write(`artifacts/acceptance-commands/round-${round}/run.txt`, 'printed\n');
    box.write(`artifacts/acceptance-commands/round-${round}/manifest.json`, JSON.stringify([entry]));
    box.write(`artifacts/acceptance-journeys/round-${round}.json`, '{}');
  }
  const problems = [
    `- ${box.path('artifacts/acceptance-commands/round-1/run.txt')}: Error: excerpt must match up to 20 whole lines of the saved output`,
    `- ${box.path('artifacts/acceptance-journeys/round-1.json')}: Error: expected an array`,
  ].join('\n');
  expect(roundProblems(dir, 1)).toBe(problems);
  expect(roundProblems(dir, 2)).toBe('none');
  const script = '../.archon/workflows/codagent/implement-change/scripts/check-round-evidence.ts';
  const result = Bun.spawnSync([process.execPath, new URL(script, import.meta.url).pathname], {
    cwd: box.dir, env: { ...process.env, ARTIFACTS_DIR: dir, INPUTS_ROUND: '1' },
  });
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout.toString())).toEqual({ problems });
});

test('a wide line of JSON is shown indented after its label, and every other line as printed', () => {
  const wide = JSON.stringify({ final: { status: 'succeeded', reviewers: [{ cli: 'claude', response: 'x'.repeat(100) }] } });
  const spaced = { status: 'failed', error: `\u2014${'y'.repeat(100)}` };
  const printed = `CALL 2 ${JSON.stringify(spaced, null, 1).replaceAll('\n', '').replace('\u2014', '\\u2014')}`;
  const text = `MCP error -32602: ${'z'.repeat(100)}`;
  const precise = `{"id": 12345678901234567890, "note": "${'w'.repeat(100)}"}`;
  const cut = `{"results":[{"note":"${'v'.repeat(100)}"},{"id":2}`;
  const small = `${'u'.repeat(100)} exit codes [0]`;
  const deep = `${' '.repeat(60)}{"step":"proposal","status":"done","rounds":[1,2,3]}`;
  const indented = JSON.stringify(JSON.parse(wide), null, 2).split('\n').map(line => `  ${line}`);
  const labelled = `CALL 2 ${JSON.stringify(spaced, null, 2)}`.split('\n');
  const nested = JSON.stringify(JSON.parse(deep), null, 2).split('\n').map(line => `${' '.repeat(60)}${line}`);
  expect(displayExcerpt(['{"ok":true}', `  ${wide}`, printed, text, precise, cut, small, deep].join('\n')).split('\n'))
    .toEqual(['{"ok":true}', ...indented, ...labelled, text, precise, cut, small, ...nested]);
});

test('duplicate command outputs keep the first valid entry and report the colliding ID', () => {
  const folder = 'artifacts/acceptance-commands/round-0';
  const entry = { title: 'Original', shows: 'Export', revision: 'abc', command: 'test', excerpt: 'first', output: 'run.txt' };
  box.write(`${folder}/run.txt`, 'first\nsecond\n');
  box.write(`${folder}/manifest.json`, JSON.stringify([entry, { ...entry, title: 'Duplicate', excerpt: 'second' }]));
  const problems: Parameters<typeof commands>[1] = [];
  expect(commands(box.path('artifacts'), problems).map(command => command.excerpt)).toEqual(['first']);
  expect(problems.map(problem => problem.detail)).toEqual([expect.stringContaining('Duplicate command output run.txt')]);
});

test('acceptance journey manifests keep scenario and multiline repeat steps and flag entries without repeat', () => {
  const journey = { code: 'JOURNEY-1', title: 'Save settings', scenario: 'A reviewer changes a preference.', repeat: '1. Save.\n2. Reload and verify.' };
  const path = 'acceptance-journeys/round-0.json';
  box.write(`artifacts/${path}`, JSON.stringify([journey, { code: 'JOURNEY-2', title: 'Export settings', scenario: 'A reviewer exports settings.' }]));
  const media = reviewMedia(box.path('artifacts'));
  expect(media.journeys).toEqual([{ ...journey, artifact: path }]);
  expect(media.problems).toEqual([{ path: box.path(`artifacts/${path}`), detail: expect.stringContaining('entry 2') }]);
});
