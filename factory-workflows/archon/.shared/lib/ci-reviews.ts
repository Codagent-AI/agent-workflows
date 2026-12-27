// Classifies forge reviews and retains the exact bodies handled during finalize.
import { createHash } from 'node:crypto';
import { renameSync } from 'node:fs';
import { join } from 'node:path';
import { ARTIFACTS } from './artifacts.ts';
import { readJson, writeJson } from './run-files.ts';

export interface ReviewNote {
  login: string;
  body: string;
}

interface Review extends ReviewNote {
  state: string;
}

export interface CommentReview extends ReviewNote {
  id: string;
}

export interface Reviews {
  blockingReviews: Review[];
  commentReviews: CommentReview[];
  approvalNotes: ReviewNote[];
}

export interface HandledReview {
  id: string;
  digest: string;
}

export interface ReviewItem {
  id?: string | null;
  kind: string;
  author: { login: string | null } | null;
  state: string | null;
  createdAt: string | null;
  body: string;
}

/** The latest non-pending review per reviewer that requests changes. */
export function blockingReviews(items: readonly ReviewItem[]): Review[] {
  const reviews = items
    .filter(item => item.kind === 'review' && item.state !== 'PENDING')
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
  const latest = new Map<string, Review>();
  for (const review of reviews) {
    const login = review.author?.login ?? '';
    latest.set(login, { login, state: review.state ?? '', body: review.body });
  }
  return [...latest.values()].filter(review => review.state === 'CHANGES_REQUESTED');
}

const bodyDigest = (body: string): string => createHash('sha256').update(body).digest('hex');
const fingerprint = ({ id, body }: CommentReview): HandledReview => ({ id, digest: bodyDigest(body) });
const reviewKey = ({ id, digest }: HandledReview): string => JSON.stringify([id, digest]);

export function classifyReviews(items: readonly ReviewItem[], handled: readonly HandledReview[] = []): Reviews {
  const commentReviews: CommentReview[] = [];
  const approvalNotes: ReviewNote[] = [];
  const known = new Set(handled.map(reviewKey));
  const withText = items.filter(item => item.kind === 'review' && item.body.trim());
  for (const { state, author, body, id } of withText) {
    const note = { login: author?.login ?? 'unknown', body };
    if (state === 'APPROVED') approvalNotes.push(note);
    if (state !== 'COMMENTED') continue;
    const review = { ...note, id: id || bodyDigest(body) };
    if (!known.has(reviewKey(fingerprint(review)))) commentReviews.push(review);
  }
  return { blockingReviews: blockingReviews(items), commentReviews, approvalNotes };
}

const handledFile = (dir: string): string => join(dir, ARTIFACTS.ciDir, 'handled-reviews.json');

function isHandledReview(entry: unknown): entry is HandledReview {
  return typeof entry === 'object' && entry !== null
    && 'id' in entry && typeof entry.id === 'string'
    && 'digest' in entry && typeof entry.digest === 'string';
}

export function readHandledReviews(dir: string): HandledReview[] {
  try {
    const value = readJson<unknown>(handledFile(dir), []);
    return Array.isArray(value) && value.every(isHandledReview) ? value : [];
  } catch (error) {
    if (error instanceof SyntaxError) return [];
    throw error;
  }
}

export function saveHandledReviews(dir: string, reviews: CommentReview[]): void {
  const entries = [...readHandledReviews(dir), ...reviews.map(fingerprint)];
  const unique = new Map(entries.map(entry => [reviewKey(entry), entry]));
  const file = handledFile(dir);
  const pending = `${file}.tmp`;
  writeJson(pending, [...unique.values()]);
  renameSync(pending, file);
}
