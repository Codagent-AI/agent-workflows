import { expect, test } from 'bun:test';
import { renderReport, roundCiEffect } from '../.shared/lib/ci-report.ts';
import { blank, type Check, type CiResult, type CiStatus } from '../.shared/lib/ci.ts';

const greenCheck = (name: string, detail: string): Check => ({
  name,
  detail,
  state: 'green',
  unit: { kind: 'check', id: name, name },
});

const passedResult = (...passedChecks: Check[]) => ({ ...blank(''), status: 'passed' as const, hadChecks: true, passedChecks });
const skipped = greenCheck('tests', 'skipped');
const neutral = greenCheck('advisory', 'neutral');

test('mixed checks report counts skips and lists each check only in its section', () => {
  const report = renderReport(passedResult(greenCheck('build', 'success'), skipped, greenCheck('integration', 'skipped')));
  const [header, ...sections] = report.trimEnd().split('\n\n');
  expect(header).toBe('## CI Status: passed, 2 skipped');
  expect(sections.filter(section => section.startsWith('### ')).sort()).toEqual([
    '### Passing Checks\n- build (success)',
    '### Skipped Checks\n- tests (skipped)\n- integration (skipped)',
  ]);
});

test('all-skipped report includes the count and only the skipped section', () => {
  const report = renderReport(passedResult(skipped));
  expect(report.split('\n')[0]).toBe('## CI Status: passed, 1 skipped');
  expect(report).toContain('### Skipped Checks\n- tests (skipped)');
  expect(report).not.toContain('### Passing Checks');
});

test('neutral checks remain passing when there are no skips', () => {
  const report = renderReport(passedResult(neutral));
  expect(report.split('\n')[0]).toBe('## CI Status: passed');
  expect(report).toContain('### Passing Checks\n- advisory (neutral)');
  expect(report).not.toContain('### Skipped Checks');
});

test('neutral checks remain passing alongside skips and do not add to the count', () => {
  const report = renderReport(passedResult(neutral, skipped));
  expect(report.split('\n')[0]).toBe('## CI Status: passed, 1 skipped');
  expect(report).toContain('### Passing Checks\n- advisory (neutral)\n\n');
  expect(report).toContain('### Skipped Checks\n- tests (skipped)');
});

test.each<CiStatus>(['passed', 'failed', 'pending', 'comments', 'error'])('status %s renders a skip count and preserves the verdict', status => {
  expect(renderReport({ ...passedResult(), status }).split('\n')[0]).toBe(`## CI Status: ${status}`);
  const result = { ...passedResult(skipped), status };
  expect(renderReport(result).split('\n')[0]).toBe(`## CI Status: ${status}, 1 skipped`);
  expect(result.status).toBe(status);
});

test.each([
  ['passed checks', passedResult(), 'does not hold the round back'],
  ['no checks', { ...passedResult(), hadChecks: false }, 'no CI checks, so CI does not hold the round back'],
  ['failed check', { ...passedResult(), status: 'failed' }, 'holds the round back because a check failed'],
  ['conflict without checks', { ...passedResult(), status: 'failed', hadChecks: false, mergeable: 'conflict' }, 'holds the round back because the pull request conflicts with its base'],
  ['blocking review', { ...passedResult(), status: 'failed' }, 'a review blocks the pull request'],
  ['read error', blank('offline'), 'because its result could not be read'],
  ['comments', { ...passedResult(), status: 'comments' }, 'because the pull request has comments'],
  ['pending checks', { ...passedResult(), status: 'pending' }, 'because it had not finished'],
  ['moved head with checks', { ...passedResult(), headMoved: true }, 'holds the round back because its result does not cover the current head'],
  ['moved head without checks', { ...passedResult(), headMoved: true, hadChecks: false }, 'holds the round back because its result does not cover the current head'],
] satisfies [string, CiResult, string][])('CI effect for %s', (_name, result, reason) => {
  const effect = roundCiEffect(result);
  expect(effect).toContain(reason);
  if (result.status !== 'passed' || result.headMoved) expect(effect).toStartWith('CI holds the round back');
});

test('a no-checks result asks for the coverage gap to be recorded and renders the existing report', () => {
  const result = { ...passedResult(), hadChecks: false };
  expect(roundCiEffect(result)).toContain('absence of CI coverage');
  expect(renderReport(result)).toStartWith('## CI Status: passed\n');
  expect(renderReport(result)).toContain('No CI checks appeared');
});

test.each([
  ['failed check', { failedChecks: [{ ...greenCheck('build', 'failure'), state: 'red' }] }, 'a check failed'],
  ['blocking review', { blockingReviews: [{ login: 'reviewer', state: 'CHANGES_REQUESTED', body: 'Fix the regression.' }] }, 'a review blocks the pull request'],
] satisfies [string, Partial<CiResult>, string][])('a conflict with a %s directs the tester to the report for all blockers', (_name, blockers, reason) => {
  const effect = roundCiEffect({ ...blank(''), status: 'failed', mergeable: 'conflict', ...blockers });
  expect(effect).toStartWith('CI holds the round back');
  expect(effect).toContain(reason);
  expect(effect).toContain('conflicts with its base');
  expect(effect).toContain('See the report for details.');
});
