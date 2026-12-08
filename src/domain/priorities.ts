export type PriorityFactors = { customer: number; penalty: number; due: number };

export const priorityScore = (scores: PriorityFactors, weights: PriorityFactors): number => {
  if (weights.customer + weights.penalty + weights.due !== 100) throw new RangeError("Priority weights must total 100");
  return Math.round(
    (scores.customer * weights.customer + scores.penalty * weights.penalty + scores.due * weights.due) / 100,
  );
};
