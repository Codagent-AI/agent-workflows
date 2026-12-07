import type { Ranking, RequiredItem } from './review-inventory.ts';
import { bindDisputeQuestions, type RankingContext } from './review-package.ts';
import { settleQuestions } from './review-questions.ts';
import { settleRepeats } from './review-repeats.ts';

export function settleRanking(ranking: Ranking, required: RequiredItem[], context: RankingContext): Ranking {
  return settleQuestions(settleRepeats(bindDisputeQuestions(ranking, required), context.answered ?? []), context.review);
}
