import { placeRanking } from '../.archon/workflows/codagent/.shared/lib/review-package.ts';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import type { Exec } from '../.archon/workflows/codagent/.shared/lib/exec.ts';
import { endRun } from '../.archon/workflows/codagent/.shared/lib/finish-run.ts';
import { pageOffState } from '../.archon/workflows/codagent/.shared/lib/publish-review.ts';
import { withFindingBasis, withMovedFindingBasis } from '../.archon/workflows/codagent/.shared/lib/review-findings.ts';
import { emptyRanking, inventory, type Item } from '../.archon/workflows/codagent/.shared/lib/review-inventory.ts';
import { itemPrints } from '../.archon/workflows/codagent/.shared/lib/review-prints.ts';
import { createSandbox, scriptPath, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(false); });
afterEach(() => box.dispose());

function write(file: string, value: unknown) {
  box.write(`artifacts/${file}`, JSON.stringify(value));
}

const initial = ['Original defect', 'Old deferred line', 'Same deferred line'];
const updated = ['Defect fixed', 'Changed deferred line', 'Same deferred line'];
const gitAt = (lines: string[]): Exec => (_command, args) => {
  const results: Record<string, string> = { 'rev-parse': 'head', 'rev-list': '', show: lines.join('\n'), 'cat-file': 'blob' };
  return { status: Object.hasOwn(results, args[0]) ? 0 : 1, stdout: results[args[0]] ?? '', stderr: '' };
};

function finding(code: string, line: number): Item {
  return { type: 'New finding', source: [code], title: code, summary: 'Finding details',
    links: [{ label: 'Code', target: `file.txt#L${line}` }] };
}

test('a recorded fix closes a finding whose answered lines changed, while changed no-work findings reopen', () => {
  const codes = ['finding:fixed', 'finding:changed', 'finding:unchanged'];
  const items = codes.map((code, index) => withFindingBasis(gitAt(initial), finding(code, index + 1)));
  const dir = box.path('artifacts');
  box.write('artifacts/review/accepted-head.txt', 'accepted');
  box.write('change/checklist.md', '| ID | Behavior | Status |\n|---|---|---|\n| CHECK-1 | Example | verified |\n');
  write('review/findings.json', items.map(item => ({ round: 1, tier: 'orange', item })));
  write('review/prints-round-1.json', itemPrints(dir, items));
  write('review/pages.json', [{ round: 1, file: 'review-page-round-1.html' }]);
  box.write('artifacts/review-page-round-1.html', `<script type="application/json" id="page-data">${JSON.stringify({ orange: items })}</script>`);
  write('review-answers-round-1.json', { answers: codes.map((item, index) => ({ item, option: index === 0 ? 'fix' : 'leave' })) });
  write('review-response-round-1.json', [{ item: codes[0], status: 'fixed' }]);

  const current = inventory({ exec: gitAt(updated), dir, changeFolder: 'change' });
  expect(current.required.map(row => row.item.source[0])).toEqual([codes[1]]);
  expect(current.context.dismissed).toEqual(expect.arrayContaining([codes[0], codes[2]]));
});

test('a tier-only finding move keeps current links and retains only unavailable older targets', () => {
  const current = { label: 'Current', target: 'current.txt#L1' };
  const superseded = { label: 'Previous', target: 'previous.txt#L1' };
  const missing = { label: 'Deleted', target: 'deleted.txt#L1' };
  const previous = [superseded, missing, { ...current, label: 'Old label' }, missing];
  const item = { ...finding('finding:moved', 1), links: [current] };
  const git = (line: string): Exec => (_command, args) => {
    if (args.at(-1)?.includes('deleted.txt')) return { status: 1, stdout: '', stderr: '' };
    return { status: 0, stdout: args[0] === 'cat-file' ? 'blob' : line, stderr: '' };
  };
  const context = { base: '', head: 'head', dir: '', folder: '' };
  const moved = withMovedFindingBasis({ ...context, exec: git('Before') }, item, previous);
  expect(moved.links).toEqual([current, missing]);
  expect(item.links).toEqual([current]);
  expect(withMovedFindingBasis({ ...context, exec: git('After') }, item, previous).basis).not.toBe(moved.basis);
});

test('page-off state and end-run agree when a log commit failed', () => {
  write('step-results.json', { acceptance: { ok: true }, archive: { ok: true }, finalize: { ok: true }, logs: { ok: false } });
  const dir = box.path('artifacts');
  expect(endRun(dir).succeeded).toBe(true);
  expect(pageOffState(dir)).toEqual({ succeeded: true, message: 'Run succeeded. Failed steps: logs.' });
});

test('page-off state names terminal failures and the log failure together', () => {
  write('step-results.json', { finalize: { ok: false }, logs: { ok: false } });
  const dir = box.path('artifacts');
  expect(endRun(dir).succeeded).toBe(false);
  expect(pageOffState(dir)).toEqual({ succeeded: false, message: 'Run needs attention. Failed steps: finalize, logs.' });
});

test('page-off state names a failure inferred from the acceptance preparation status', () => {
  box.write('artifacts/acceptance-preparation-status.txt', 'ACCEPTANCE_FAILED\n');
  const dir = box.path('artifacts');
  expect(pageOffState(dir)).toEqual({ succeeded: false, message: 'Run needs attention. Failed steps: acceptance.' });
  expect(endRun(dir).succeeded).toBe(false);
});


test('placement drops optional linkless non-findings even when they have a basis', () => {
  const item = { ...finding('CHECK-2', 1), type: 'Risk', basis: 'old print', links: [] };
  const placed = placeRanking({ ...emptyRanking(), yellow: [item] }, []);
  expect(placed.yellow).toEqual([]);
  expect(placed.factory[0].details).toContain('Dropped CHECK-2');
});

test('a blocked draft push repair stops before it invokes Git', () => {
  box.fake('git', []);
  const result = Bun.spawnSync([process.execPath, scriptPath('push-draft-branch')], { cwd: box.dir, env: {
    ...process.env, ARTIFACTS_DIR: box.path('artifacts'), INPUTS_STRICT: 'true',
    INPUTS_BLOCKED: 'true', INPUTS_REASON: 'Need a decision on the draft branch',
  } });
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain('REPAIR_BLOCKED: Need a decision on the draft branch');
  expect(box.calls('git')).toEqual([]);
});
