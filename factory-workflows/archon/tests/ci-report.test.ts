import { expect, test } from 'bun:test';
import { renderReport } from '../.archon/workflows/codagent/.shared/lib/ci-report.ts';
import { blank, type Check, type CiStatus } from '../.archon/workflows/codagent/.shared/lib/ci.ts';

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
