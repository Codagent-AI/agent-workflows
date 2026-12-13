import type { Ranking, RequiredItem } from './review-inventory.ts';
import { bindDisputeQuestions, type RankingContext } from './review-package.ts';
import { settleQuestions } from './review-questions.ts';

export function settleRanking(ranking: Ranking, required: RequiredItem[], context: RankingContext): Ranking {
  return settleQuestions(bindDisputeQuestions(ranking, required), context.review);
}
