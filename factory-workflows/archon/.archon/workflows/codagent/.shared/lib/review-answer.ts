import { join } from 'node:path';

export interface Choice {
  item: string;
  question: number;
  option: string;
  label?: string;
  detail?: string;
  other?: string;
  note?: string;
  /** The follow-up issue the workflow filed for this choice. */
  issue?: string;
}

export interface ReviewAnswer {
  action: 'merge' | 'feedback';
  round: number;
  head: string;
  answers?: Choice[];
  screenshotComments?: { file: string; round: number; comment: string }[];
  commandComments?: { ref: string; round: number; comment: string }[];
  note?: string;
}

export interface SavedAnswer extends ReviewAnswer {
  time: string;
}

export interface RoundInput {
  dir: string;
  folder: string;
  text: string;
}

export const answersPath = (dir: string, round: number) => join(dir, `review-answers-round-${round}.json`);
