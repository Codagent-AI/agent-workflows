import { TIERS, type Item, type Ranking, type RequiredItem } from './review-inventory.ts';
import { type Question, retest, skipRetest, standardQuestion } from './review-questions.ts';

function disputeChoices(item: Item, required: RequiredItem[]): Item[] {
  const disputes = required.filter(row => row.item.specChange).map(row => row.item);
  return item.source.flatMap(source => disputes.filter(dispute => dispute.source[0] === source));
}

function matchesDisputeChoices(question: Question | undefined, expected: Item): boolean {
  const allowed = expected.questions?.[0]?.options ?? [];
  return Array.isArray(question?.options) && question.options.length === allowed.length &&
    (!question.source || question.source === expected.source[0]) &&
    allowed.every(wanted => question.options.some(option => option?.id === wanted.id));
}

export function questionsForRemainingSources(item: Item, source: string[], required: RequiredItem[]): Question[] {
  const disputes = disputeChoices(item, required);
  if (!Array.isArray(item.questions)) return [];
  return item.questions.map((question, index) => bindPositionalDispute(question, disputes[index]))
    .filter(question => question && (question.source ? source.includes(question.source) :
      disputes.length === 0 || !isDisputeQuestion(question)));
}

function bindPositionalDispute(question: Question, dispute?: Item): Question {
  if (!(dispute && matchesDisputeChoices(question, dispute))) return question;
  return { ...question, source: dispute.source[0] };
}

function hasSharedSource(item: Item, disputes: Item[]): boolean {
  return item.source.some(code => disputes.every(dispute => !dispute.source.includes(code)));
}

function validDisputeQuestions(questions: Question[], disputes: Item[], item: Item): boolean {
  if (questions.length < disputes.length + Number(Boolean(item.journeys?.length))) return false;
  const shared = questions.slice(disputes.length);
  return disputes.every((expected, index) => matchesDisputeChoices(questions[index], expected)) &&
    (!item.journeys?.length || isRetestQuestion(shared.at(-1))) &&
    (!hasSharedSource(item, disputes) || shared.some(question =>
      !question.source && (isSharedQuestion(question) || isRetestQuestion(question))));
}

export function choiceProblems(ranking: Ranking, required: RequiredItem[]): string[] {
  return TIERS.flatMap(tier => ranking[tier]).flatMap(item => {
    const disputes = disputeChoices(item, required);
    if (disputes.length === 0) return [];
    return validDisputeQuestions(item.questions ?? [], disputes, item) ? [] :
      [`Give ${item.title} one separate question per spec-change dispute in source order with exactly the allowed options, then shared questions and Retest if applicable`];
  });
}

function isSharedQuestion(question: Question): boolean {
  return !isDisputeQuestion(question) && question.options.every(option => option.id !== 'retest');
}

function isDisputeQuestion(question: Question): boolean {
  const ids = new Set(Array.isArray(question.options) ? question.options.map(option => option?.id) : []);
  return ids.has('spec-edit') || (ids.has('follow-up') && ids.has('drop'));
}

function repairDisputeQuestions(item: Item, disputes: Item[]): Question[] {
  const unused = [...item.questions ?? []];
  const own = disputes.flatMap(dispute => {
    const index = unused.findIndex(question => matchesDisputeChoices(question, dispute));
    return index < 0 ? dispute.questions ?? [] : unused.splice(index, 1);
  });
  const needsShared = hasSharedSource(item, disputes);
  const shared = needsShared ? unused.filter(question => !question.source && isSharedQuestion(question)) : [];
  const retestQuestions = item.journeys?.length ? [unused.find(isRetestQuestion) ?? {
    prompt: 'Retest the affected journeys?', options: [retest, skipRetest],
  }] : [];
  if (needsShared && shared.length + retestQuestions.length === 0) shared.push(standardQuestion(item.type));
  return [...own, ...shared, ...retestQuestions];
}

export function bindDisputeQuestions(ranking: Ranking, required: RequiredItem[], repair = false): Ranking {
  for (const tier of TIERS) {
    ranking[tier] = ranking[tier].map(item => {
      const disputes = disputeChoices(item, required);
      if (disputes.length === 0) return item;
      const current = item.questions ?? [];
      const valid = validDisputeQuestions(current, disputes, item);
      const questions = repair && !valid ? repairDisputeQuestions(item, disputes) : item.questions;
      return { ...item, questions: questions?.map((question, index) => ({ ...question, source: disputes[index]?.source[0] })) };
    });
  }
  return ranking;
}


function isRetestQuestion(question?: Question): boolean {
  const ids = new Set(question?.options.map(option => option.id));
  return ids.size === 2 && ids.has('retest') && ids.has('skip-retest');
}
