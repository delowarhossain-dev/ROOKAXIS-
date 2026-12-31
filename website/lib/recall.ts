export type Recall = { due: number; stage: number; attempts: number; clean: number };

const days = [1, 3, 7, 14, 30];
const minute = 60_000;
const integer = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;

export function validRecall(value: unknown): value is Recall {
  if (!value || typeof value !== "object") return false;
  const v = value as Recall;
  return integer(v.stage, days.length) && integer(v.attempts, 1_000_000) &&
    integer(v.clean, v.attempts) && v.clean >= v.stage && integer(v.due, 8e15);
}

export function scheduleRecall(previous: Recall | undefined, clean: boolean, now: number): Recall {
  const v = previous ?? { stage: 0, due: 0, attempts: 0, clean: 0 };
  // Reviewing early cannot advance the next scheduled test.
  const stage = clean ? (v.due > now ? v.stage : Math.min(v.stage + 1, days.length)) : 0;
  const due = !clean ? now + 10 * minute : v.due > now ? v.due : now + days[stage - 1] * 1440 * minute;
  return { stage, due, attempts: v.attempts + 1, clean: v.clean + Number(clean) };
}
