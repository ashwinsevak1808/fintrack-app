import { BucketId, CatId, Tx } from '../types';
import { FIXED_BUDGETS } from '../data/seed';
import { dayOf, fyStartYear, monthKey } from './format';

export type Range = { kind: 'month'; month: string } | { kind: 'fy'; year: number } | { kind: 'life' };

export function inRange(tx: Tx[], r: Range): Tx[] {
  if (r.kind === 'month') return tx.filter((t) => monthKey(t.date) === r.month);
  if (r.kind === 'fy') return tx.filter((t) => fyStartYear(t.date) === r.year);
  return tx;
}

export function summary(tx: Tx[]) {
  let tin = 0, tout = 0, opening = 0;
  const byBucket: Partial<Record<BucketId, number>> = {};
  const byCat: Partial<Record<CatId, number>> = {};
  const byPerson: Record<string, { amount: number; note?: string }> = {};
  for (const t of tx) {
    if (t.dir === 'in') {
      tin += t.amount;
      if (t.cat === 'opening') opening += t.amount;
    } else if (t.dir === 'out') {
      tout += t.amount;
      if (t.bucket) byBucket[t.bucket] = (byBucket[t.bucket] ?? 0) + t.amount;
      byCat[t.cat] = (byCat[t.cat] ?? 0) + t.amount;
      if (t.person) {
        const p = (byPerson[t.person] ??= { amount: 0, note: t.note });
        p.amount += t.amount;
      }
    }
  }
  return { tin, tout, left: tin - tout, opening, byBucket, byCat, byPerson };
}

export function budgetsFor(income: number): Record<BucketId, number> {
  const fixed = FIXED_BUDGETS.family + FIXED_BUDGETS.personal + FIXED_BUDGETS.biz;
  return { ...FIXED_BUDGETS, rest: income > 0 ? Math.max(0, income - fixed) : 0 };
}

export function weekly(tx: Tx[]) {
  const ranges: [number, number][] = [[1, 7], [8, 14], [15, 21], [22, 28], [29, 31]];
  return ranges.map(([a, b]) => ({
    label: b === 31 ? `${a}+` : `${a}–${b}`,
    value: tx.filter((t) => t.dir === 'out' && dayOf(t.date) >= a && dayOf(t.date) <= b).reduce((s, t) => s + t.amount, 0),
  }));
}

export const byDateDesc = (a: Tx, b: Tx) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
