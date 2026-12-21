import { Allocation, CatId, Sweep, Tx } from '../types';
import { dayOf, fyStartYear, monthKey, todayISO } from './format';

export type Range = { kind: 'month'; month: string } | { kind: 'fy'; year: number } | { kind: 'life' };

export function inRange(tx: Tx[], r: Range): Tx[] {
  if (r.kind === 'month') return tx.filter((t) => monthKey(t.date) === r.month);
  if (r.kind === 'fy') return tx.filter((t) => fyStartYear(t.date) === r.year);
  return tx;
}

export function summary(tx: Tx[]) {
  let tin = 0, tout = 0, opening = 0;
  const byAlloc: Record<string, number> = {};
  const byCat: Partial<Record<CatId, number>> = {};
  const byPerson: Record<string, { amount: number; note?: string }> = {};
  for (const t of tx) {
    if (t.dir === 'in') {
      tin += t.amount;
      if (t.cat === 'opening') opening += t.amount;
    } else if (t.dir === 'out') {
      tout += t.amount;
      if (t.alloc) byAlloc[t.alloc] = (byAlloc[t.alloc] ?? 0) + t.amount;
      byCat[t.cat] = (byCat[t.cat] ?? 0) + t.amount;
      if (t.person) {
        const p = (byPerson[t.person] ??= { amount: 0, note: t.note });
        p.amount += t.amount;
      }
    }
  }
  return { tin, tout, left: tin - tout, opening, byAlloc, byCat, byPerson };
}

export interface Book {
  tx: Tx[];
  allocs: Allocation[];
  plans: Record<string, Record<string, number>>;
  sweeps: Sweep[];
  closed: string[];
}

export const plannedFor = (b: Book, month: string, a: Allocation) =>
  b.plans[month]?.[a.id] ?? (isActive(a, month) ? a.monthly : 0);

export const isActive = (a: Allocation, month: string) => month >= a.since && (!a.archived || month < a.archived);

export interface AllocRow { a: Allocation; planned: number; spent: number; left: number; pct: number; swept: number }

export function monthPlan(b: Book, month: string) {
  const sum = summary(inRange(b.tx, { kind: 'month', month }));
  const live = b.allocs.filter((a) => isActive(a, month) || (b.plans[month]?.[a.id] ?? 0) > 0 || (sum.byAlloc[a.id] ?? 0) > 0);
  const rows: AllocRow[] = live.map((a) => {
    const planned = plannedFor(b, month, a);
    const spent = sum.byAlloc[a.id] ?? 0;
    const swept = b.sweeps.filter((s) => s.month === month && s.from === a.id).reduce((x, s) => x + s.amount, 0);
    return { a, planned, spent, left: planned - spent - swept, pct: planned ? (spent / planned) * 100 : spent ? 100 : 0, swept };
  });
  const allocated = rows.reduce((x, r) => x + r.planned, 0);
  const unallocatedSpend = sum.tout - rows.reduce((x, r) => x + r.spent, 0);
  return {
    income: sum.tin, spent: sum.tout, left: sum.left, opening: sum.opening,
    rows, spendRows: rows.filter((r) => r.a.kind === 'spend'), potRows: rows.filter((r) => r.a.kind !== 'spend'),
    allocated, unallocated: sum.tin - allocated, unallocatedSpend,
    closed: b.closed.includes(month),
  };
}

// Savings and investment pots: what was planned into them, plus leftovers moved in, minus anything spent out of them.
export function potBalance(b: Book, a: Allocation, upTo = monthKey(todayISO())) {
  const months = new Set([...b.tx.map((t) => monthKey(t.date)), ...Object.keys(b.plans)]);
  let bal = 0;
  for (const m of months) {
    if (m > upTo) continue;
    const hasIncome = b.tx.some((t) => t.dir === 'in' && monthKey(t.date) === m);
    if (hasIncome) bal += plannedFor(b, m, a);
  }
  bal += b.sweeps.filter((s) => s.to === a.id && s.month <= upTo).reduce((x, s) => x + s.amount, 0);
  bal -= b.tx.filter((t) => t.dir === 'out' && t.alloc === a.id && monthKey(t.date) <= upTo).reduce((x, t) => x + t.amount, 0);
  return bal;
}

export function weekly(tx: Tx[]) {
  const ranges: [number, number][] = [[1, 7], [8, 14], [15, 21], [22, 28], [29, 31]];
  return ranges.map(([a, b]) => ({
    label: b === 31 ? `${a}+` : `${a}–${b}`,
    value: tx.filter((t) => t.dir === 'out' && dayOf(t.date) >= a && dayOf(t.date) <= b).reduce((s, t) => s + t.amount, 0),
  }));
}

export const byDateDesc = (a: Tx, b: Tx) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
