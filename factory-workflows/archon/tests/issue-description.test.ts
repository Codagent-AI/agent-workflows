import { afterEach, beforeEach, expect, test } from 'bun:test';

import { markBlock, spliceBody } from '../.archon/workflows/codagent/.shared/lib/pull-request.ts';
import { description, type PageEntry } from '../.archon/workflows/codagent/.shared/lib/review-pages.ts';
import { createSandbox, REPO, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(false); });
afterEach(() => box.dispose());

const issue = 'https://github.com/owner/repo/issues/55';
const page: PageEntry = {
  round: 1,
  file: 'review-page-round-1.html',
  head: 'abc',
  message: 'review',
  state: 'Run needs a decision.',
  status: 'current',
  time: '2026-12-01T00:00:00Z',
  ref: { repo: REPO, number: 7 },
  run: 'run-1',
  archonUrl: 'https://archon.example',
};

test('issue URL persists in the draft, review, rewritten summary and merged description', () => {
  box.write('artifacts/work-item-url.txt', `${issue}\n`);
  const artifacts = box.path('artifacts');
  const draft = description('Initial summary', [], artifacts);
  const review = description('Initial summary', [page], artifacts);
  const afterFeedback = description('Rewritten summary', [page], artifacts);
  const merged = description('Rewritten summary', [{ ...page, status: 'merged' }], artifacts);
  for (const body of [draft, review, afterFeedback, merged]) {
    expect(body.match(/https:\/\/github\.com\/owner\/repo\/issues\/55/g)).toEqual([issue]);
    expect(body).not.toMatch(/\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\b/i);
  }
  expect(afterFeedback).toContain('Rewritten summary');
  expect(afterFeedback).not.toContain('Initial summary');
  expect(merged).toContain('merged');
});

test('without an issue artifact the generated description is unchanged', () => {
  const artifacts = box.path('artifacts');
  expect(description('Text request', [], artifacts)).toBe('Text request');
  expect(description('Text request', [page], artifacts)).toBe(description('Text request', [page]));
});

test('rendering keeps generated round state and all outside text', () => {
  const first: PageEntry = { ...page, status: 'feedback sent', refusals: ['required checks'] };
  const second: PageEntry = { ...page, round: 2, file: 'review-page-round-2.html' };
  const replacement = description('Updated summary', [first, second]);
  const body = spliceBody(`Notes before\n${markBlock('Previous summary')}\nNotes after`, markBlock(replacement));
  expect(body).toStartWith('Notes before\n');
  expect(body).toEndWith('\nNotes after');
  expect(body).toContain(second.state);
  expect(body).toContain('Updated summary');
  expect(body.indexOf(first.file)).toBeLessThan(body.indexOf(second.file));
  expect(body).toContain('required checks');
  expect(body).toContain('feedback sent');
  expect(body).toContain('current');
});
