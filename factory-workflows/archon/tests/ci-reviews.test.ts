import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { blockingReviews, classifyReviews, readHandledReviews, saveHandledReviews } from '../.shared/lib/ci-reviews.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

describe('blockingReviews', () => {
  const review = (login: string, state: string, body = '', extra: { createdAt?: string; kind?: string } = {}) => ({
    kind: extra.kind ?? 'review',
    author: { login },
    state,
    createdAt: extra.createdAt ?? '2026-01-01T00:00:00Z',
    body,
  });

  test('keeps the latest non-pending review per reviewer that requests changes', () => {
    expect(
      blockingReviews([
        review('alice', 'CHANGES_REQUESTED', 'fix it'),
        review('bob', 'CHANGES_REQUESTED', 'no'),
        review('bob', 'APPROVED', '', { createdAt: '2026-01-02T00:00:00Z' }),
        review('carol', 'COMMENTED'),
      ])
    ).toEqual([{ login: 'alice', state: 'CHANGES_REQUESTED', body: 'fix it' }]);
  });

  test('a pending review does not replace an earlier one', () => {
    expect(
      blockingReviews([review('alice', 'CHANGES_REQUESTED', 'fix'), review('alice', 'PENDING', '', { createdAt: '2026-01-03T00:00:00Z' })])
    ).toHaveLength(1);
  });

  test('a later request for changes replaces an approval, whatever the order listed', () => {
    expect(
      blockingReviews([
        review('alice', 'CHANGES_REQUESTED', 'now no', { createdAt: '2026-01-02T00:00:00Z' }),
        review('alice', 'APPROVED', '', { createdAt: '2026-01-01T00:00:00Z' }),
      ])
    ).toEqual([{ login: 'alice', state: 'CHANGES_REQUESTED', body: 'now no' }]);
  });

  test('a dismissed review does not block, and a diff comment is not a review', () => {
    expect(blockingReviews([review('alice', 'DISMISSED'), review('bob', 'CHANGES_REQUESTED', 'x', { kind: 'review_comment' })])).toEqual([]);
  });
});

const reviewed = (id: string | null, body: string, state = 'COMMENTED') => ({
  id, kind: 'review', author: { login: 'alice' }, state, createdAt: null, body,
});

test('keeps every submitted comment review with text, even from the same author', () => {
  const reviews = classifyReviews([
    reviewed('first', 'First point'),
    reviewed('later', 'Second point\n    example'),
    reviewed('reply', ''),
    reviewed('blank', ' \t\n'),
    reviewed('pending', 'Waiting', 'PENDING'),
    reviewed('dismissed', 'Dismissed', 'DISMISSED'),
    { ...reviewed('diff', 'Use the thread'), kind: 'review_comment' },
    reviewed('approval', 'An idea for later', 'APPROVED'),
    reviewed('approval-without-note', '', 'APPROVED'),
  ]);
  expect(reviews.commentReviews).toEqual([
    { id: 'first', login: 'alice', body: 'First point' },
    { id: 'later', login: 'alice', body: 'Second point\n    example' },
  ]);
  expect(reviews.approvalNotes).toEqual([{ login: 'alice', body: 'An idea for later' }]);
  expect(reviews.blockingReviews).toEqual([]);
});

describe('handled review record', () => {
  let box: Sandbox;
  beforeEach(() => { box = createSandbox(false); });
  afterEach(() => box.dispose());

  test('missing forge metadata gets stable distinct body IDs and unknown authors', () => {
    const items = [
      { ...reviewed(null, 'First'), author: null },
      { ...reviewed(null, 'Second'), author: { login: null } },
    ];
    const { commentReviews: [first, second] } = classifyReviews(items);
    expect(first.login).toBe('unknown');
    expect(second.login).toBe('unknown');
    expect(first.id).toMatch(/^[0-9a-f]{64}$/);
    expect(second.id).not.toBe(first.id);

    saveHandledReviews(box.dir, [first]);
    expect(classifyReviews(items, readHandledReviews(box.dir)).commentReviews).toEqual([second]);
  });

  test.each(['{', '{}', '[{"id":"first"}]', '[{"id":"first","digest":"test"},null]'])(
    'a damaged record (%s) is empty and the next save replaces it',
    content => {
      const items = [reviewed('first', 'Finding')];
      box.write('ci/handled-reviews.json', content);
      const handled = readHandledReviews(box.dir);
      expect(handled).toEqual([]);
      const { commentReviews } = classifyReviews(items, handled);
      expect(commentReviews).toHaveLength(1);
      saveHandledReviews(box.dir, commentReviews);
      expect(classifyReviews(items, readHandledReviews(box.dir)).commentReviews).toEqual([]);
    }
  );

  test('an interrupted replacement leaves the prior handled entries available on retry', () => {
    const first = { id: 'first', login: 'alice', body: 'First finding' };
    const second = { id: 'second', login: 'alice', body: 'Second finding' };
    saveHandledReviews(box.dir, [first]);
    box.write('ci/handled-reviews.json.tmp', '[');
    expect(readHandledReviews(box.dir).map(entry => entry.id)).toEqual(['first']);
    saveHandledReviews(box.dir, [second]);
    expect(readHandledReviews(box.dir).map(entry => entry.id)).toEqual(['first', 'second']);
    expect(box.exists('ci/handled-reviews.json.tmp')).toBe(false);
  });

  test('a missing record is empty and repeated saves retain one entry per exact body and ID', () => {
    const first = { id: 'review-1', login: 'alice', body: 'Finding\n    example' };
    const edited = { ...first, body: 'Finding\n  example' };
    const other = { ...first, id: 'review-2' };
    expect(readHandledReviews(box.dir)).toEqual([]);
    saveHandledReviews(box.dir, [first]);
    const handled = readHandledReviews(box.dir);
    saveHandledReviews(box.dir, [first, first]);
    expect(readHandledReviews(box.dir)).toEqual(handled);
    expect(classifyReviews([
      reviewed(first.id, first.body), reviewed(edited.id, edited.body), reviewed(other.id, other.body),
    ], handled).commentReviews).toEqual([edited, other]);
  });

  test('restoring an older body counts as feedback after the edited body was handled', () => {
    const first = { id: 'review-1', login: 'alice', body: 'First finding' };
    const edited = { ...first, body: 'Edited finding' };
    saveHandledReviews(box.dir, [first]);
    const before = readHandledReviews(box.dir);
    saveHandledReviews(box.dir, [edited]);
    const after = readHandledReviews(box.dir);
    expect(after).toHaveLength(1);
    const restored = [reviewed(first.id, first.body)];
    expect(classifyReviews([reviewed(edited.id, edited.body)], after).commentReviews).toEqual([]);
    expect(classifyReviews(restored, after).commentReviews).toEqual([first]);
    expect(classifyReviews(restored, [...before, ...after]).commentReviews).toEqual([first]);
  });
});
