import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { readState, recordLogCodes, saveHandoff, saveState } from '../.shared/lib/review-files.ts';
import { emptyRanking, inventory, type Item } from '../.shared/lib/review-inventory.ts';
import { publishPackage } from '../.shared/lib/publish-review.ts';
import { startRound } from '../.shared/lib/review-round.ts';
import { addFindings, emptyState, startCycle, type Defect } from '../.shared/lib/review.ts';
import { createSandbox, reviewPublisher, scriptPath, type Sandbox } from './helpers.ts';

const folder = 'openspec/changes/demo';
const defect = (title: string, severity: Defect['severity']): Defect => ({
  title, severity, category: 'error-handling', file: 'file.txt', line: 1, problem: 'Edge case fails.', fix: 'Handle it.',
});
const request = (source: string[]) => ({
  type: 'New finding', title: 'Address the edge case', summary: 'An edge case fails.',
  source, links: [{ label: 'Code', target: 'file.txt#L1' }],
  questions: [{ prompt: 'How should this case work?', options: [
    { id: 'handle-empty', kind: 'work', label: 'Handle the edge case' }, { id: 'leave', kind: 'accept', label: 'Keep it' },
  ] }],
} satisfies Item);

function run(box: Sandbox, name: string, input: Record<string, string>) {
  const env = Object.fromEntries(Object.entries(input).map(([key, value]) => [`INPUTS_${key.toUpperCase()}`, value]));
  const result = Bun.spawnSync([process.execPath, scriptPath(name)], { cwd: box.dir,
    env: { ...process.env, ...env, ARTIFACTS_DIR: box.path('artifacts') } });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return JSON.parse(result.stdout.toString());
}

function setup(box: Sandbox) {
  const dir = box.path('artifacts');
  const head = box.head();
  const state = emptyState();
  startCycle(state, { place: 'before-pr', round: 1, start: head, end: head });
  addFindings(state, [defect('Logged fix', 'high'), defect('Requested low', 'low'), defect('Unrequested low', 'low'),
    defect('Declined fix', 'medium')]);
  saveState(dir, state);
  box.write(`${folder}/decision-log.md`, '## DECIDE-1: Share the question\nRationale\n');
  box.write(`${folder}/checklist.md`, '| ID | Behavior | Status |\n|---|---|---|\n| CHECK-1 | Edge case | verified |\n');
  saveHandoff(dir, state, box.path(folder));
  const sources = ['DECIDE-1', 'REVIEW-2', 'DISPUTE-2'];
  const ranking = { ...emptyRanking(), orange: [request([sources[0], 'DISPUTE-1']), request([sources[1]]), request([sources[2]])] };
  const forge = reviewPublisher(box);
  box.write('artifacts/step-results.json', '{"archive":{"ok":true},"finalize":{"ok":true}}');
  box.write('artifacts/review/accepted-head.txt', head);
  publishPackage(forge.tools, { dir, folder, ranking }, { round: 1, run: 'run', archonUrl: '' });
  const answers = sources.map(item => ({ item, question: 0, option: 'handle-empty' }));
  const text = JSON.stringify({ action: 'feedback', round: 1, head, answers, screenshotComments: [] });
  expect(startRound(forge.tools, { dir, folder, text }).mode).toBe('feedback');
  box.write('artifacts/review-response-round-1.json', JSON.stringify([
    { item: 'DECIDE-1', status: 'fixed' }, { item: 'REVIEW-2', status: 'fixed' },
    { item: 'DISPUTE-2', status: 'declined', note: 'That rule is intentional.' },
  ]));
  return { dir, head };
}

function inventorySources(box: Sandbox) {
  return inventory({ exec: box.exec, dir: box.path('artifacts'), changeFolder: box.path(folder) }).required.flatMap(row => row.item.source);
}

test.each(['accepted', 'contested', 'no review', 'no result'] as const)('INTEG-4 follows a direct low request, shared finding and %s decline', verdict => {
  const box = createSandbox();
  try {
    const { dir, head } = setup(box);
    if (verdict === 'no review') {
      expect(inventorySources(box)).not.toContain('DISPUTE-1');
      expect(inventorySources(box)).toContain('DISPUTE-2');
      return;
    }
    const prepared = run(box, 'prepare-review', { mode: 'feedback', place: 'feedback', change_dir: folder, start: head,
      round: '2', answers_file: join(dir, 'review-answers-round-1.json') });
    expect(prepared.needed).toBe(true);
    const state = readState(dir);
    expect(state.findings.map(finding => [finding.id, finding.state, finding.logged_as])).toEqual([
      ['REVIEW-1', 'fixed', 'DISPUTE-1'], ['REVIEW-2', 'fixed', undefined], ['REVIEW-3', 'open', undefined],
      ['REVIEW-4', 'declined', 'DISPUTE-2'],
    ]);
    expect(state.findings[3]).toMatchObject({ contested: false, history: [{ note: 'That rule is intentional.' }] });
    if (verdict === 'no result') {
      expect(inventorySources(box)).not.toContain('DISPUTE-1');
      expect(inventorySources(box)).toContain('DISPUTE-2');
      expect(inventorySources(box)).not.toContain('DISPUTE-3');
      return;
    }
    run(box, 'record-review', { mode: 'feedback', place: 'feedback', review_name: 'review-feedback', end: prepared.end,
      result: JSON.stringify({ findings: [], verdicts: [
        { id: 'REVIEW-1', verdict: 'confirmed', reason: 'Fixed.' },
        { id: 'REVIEW-2', verdict: 'rejected', reason: 'Still open.' },
        { id: 'REVIEW-4', verdict, reason: 'Checked the decline.' },
      ] }) });
    if (verdict === 'contested') {
      run(box, 'record-review-fixes', { review_name: 'fix-feedback', result: JSON.stringify({
        blocked: false, reason: '', actions: [{ id: 'REVIEW-4', action: 'fixed', note: 'Fixed after reply.' }],
      }) });
      run(box, 'end-review-round', { place: 'feedback', blocked: 'false', end: box.head(), review_name: 're-review-feedback',
        result: JSON.stringify({ findings: [], verdicts: [{ id: 'REVIEW-4', verdict: 'confirmed', reason: 'Now fixed.' }] }) });
    }
    saveHandoff(dir, readState(dir), box.path(folder));
    expect(inventorySources(box)).toEqual(expect.arrayContaining(['DISPUTE-3']));
    expect(inventorySources(box)).not.toContain('DISPUTE-1');
    expect(inventorySources(box)).not.toContain('DISPUTE-2');
    expect(inventorySources(box).includes('DECIDE-2')).toBe(verdict === 'accepted');
    expect(box.read(`${folder}/dispute-log.md`)).toContain('DISPUTE-3: Review finding REVIEW-2');
    const ledger = box.read(`${folder}/dispute-log.md`);
    expect(ledger).not.toContain('REVIEW-3');
    expect(ledger).toContain('Still open.');
    if (verdict === 'accepted') {
      expect(box.read(`${folder}/decision-log.md`)).toContain('That rule is intentional.');
      const recorded = readState(dir);
      expect(recorded.findings[3].logged_as).toBe('DECIDE-2');
      recordLogCodes(recorded, ledger);
      expect(recorded.findings[3].logged_as).toBe('DECIDE-2');
    }
  } finally {
    box.dispose();
  }
});
