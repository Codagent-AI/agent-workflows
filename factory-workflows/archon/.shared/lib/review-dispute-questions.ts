import { TIERS, type Item, type Ranking, type RequiredItem } from './review-inventory.ts';
import { type Question, standardQuestion } from './review-questions.ts';

function disputeChoices(item: Item, required: RequiredItem[]): Item[] {
  const disputes = required.filter(row => row.item.specChange).map(row => row.item);
  return item.source.flatMap(source => disputes.filter(dispute => dispute.source[0] === source));
}

function matchesDisputeChoices(question: Question | undefined, expected: Item): boolean {
  const allowed = expected.questions?.[0]?.options ?? [];
  return question?.options.length === allowed.length && allowed.every(wanted => question.options.some(option => option.id === wanted.id));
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
  const ids = new Set(question.options.map(option => option.id));
  return !(ids.has('spec-edit') || ids.has('retest') || (ids.has('follow-up') && ids.has('drop')));
}

function repairDisputeQuestions(item: Item, disputes: Item[]): Question[] {
  const unused = [...item.questions ?? []];
  const own = disputes.flatMap(dispute => {
    const index = unused.findIndex(question => matchesDisputeChoices(question, dispute));
    return index < 0 ? dispute.questions ?? [] : unused.splice(index, 1);
  });
  const needsShared = hasSharedSource(item, disputes);
  const shared = needsShared ? unused.filter(question => !question.source && isSharedQuestion(question)) : [];
  const retest = item.journeys?.length ? [unused.find(isRetestQuestion) ?? {
    prompt: 'Retest the affected journeys?', options: [
      { id: 'retest', label: 'Retest' }, { id: 'leave', label: 'Continue without retesting' },
    ],
  }] : [];
  if (needsShared && shared.length + retest.length === 0) shared.push(standardQuestion(item.type));
  return [...own, ...shared, ...retest];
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
  return ids.size === 2 && ids.has('retest') && ids.has('leave');
}
