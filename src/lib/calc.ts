import { Allocation, BankAccount, BankCard, CatId, Investment, Loan, Sweep, Tx } from '../types';
import { addMonths, dayOf, daysIn, fyStartYear, monthKey } from './format';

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
  months: string[];
  accounts: BankAccount[];
  openings: Record<string, Record<string, number>>;
  investments: Investment[];
  loans: Loan[];
  cards?: BankCard[];
}

export const isActive = (a: Allocation, month: string) => month >= a.since && (!a.archived || month < a.archived);

// Money only goes into allocations in months you started a record for.
export const plannedFor = (b: Book, month: string, a: Allocation) =>
  b.plans[month]?.[a.id] ?? (b.months.includes(month) && isActive(a, month) ? a.monthly : 0);

/* ---------- Allocations, with leftovers carried from month to month ---------- */

// What an allocation holds at the end of `month`: everything planned into it, plus moves in,
// minus moves out and spending, over every month up to and including this one.
export function allocBalance(b: Book, a: Allocation, month: string): number {
  let bal = 0;
  const months = new Set([...b.months, ...Object.keys(b.plans)]);
  for (const m of months) if (m <= month) bal += plannedFor(b, m, a);
  for (const s of b.sweeps) {
    if (s.month > month) continue;
    if (s.to === a.id) bal += s.amount;
    if (s.from === a.id) bal -= s.amount;
  }
  for (const t of b.tx) if (t.dir === 'out' && t.alloc === a.id && monthKey(t.date) <= month) bal -= t.amount;
  return bal;
}

export const potBalance = (b: Book, a: Allocation, upTo: string) => allocBalance(b, a, upTo);

export interface AllocRow {
  a: Allocation;
  carry: number;    // brought forward from earlier months
  planned: number;  // added this month
  sweptIn: number;
  swept: number;    // moved out at the end of this month
  spent: number;
  avail: number;    // carry + planned + moved in
  left: number;
  pct: number;      // share of avail spent
}

export function allocRow(b: Book, a: Allocation, month: string, spent?: number): AllocRow {
  const carry = allocBalance(b, a, addMonths(month, -1));
  const planned = plannedFor(b, month, a);
  const sweptIn = b.sweeps.filter((s) => s.month === month && s.to === a.id).reduce((x, s) => x + s.amount, 0);
  const swept = b.sweeps.filter((s) => s.month === month && s.from === a.id).reduce((x, s) => x + s.amount, 0);
  const sp = spent ?? b.tx.filter((t) => t.dir === 'out' && t.alloc === a.id && monthKey(t.date) === month).reduce((x, t) => x + t.amount, 0);
  const avail = carry + planned + sweptIn;
  const left = avail - sp - swept;
  return { a, carry, planned, sweptIn, swept, spent: sp, avail, left, pct: avail > 0 ? (sp / avail) * 100 : sp ? 100 : 0 };
}

export function monthPlan(b: Book, month: string) {
  const sum = summary(inRange(b.tx, { kind: 'month', month }));
  const rows: AllocRow[] = b.allocs
    .map((a) => allocRow(b, a, month, sum.byAlloc[a.id] ?? 0))
    .filter((r) => isActive(r.a, month) || r.planned > 0 || r.spent > 0 || Math.abs(r.carry) > 0);
  const allocated = rows.reduce((x, r) => x + r.planned, 0);
  const unallocatedSpend = sum.tout - rows.reduce((x, r) => x + r.spent, 0);
  const carry = rows.reduce((x, r) => x + r.carry, 0);
  return {
    income: sum.tin, spent: sum.tout, left: sum.left, opening: sum.opening, carry,
    rows, spendRows: rows.filter((r) => r.a.kind === 'spend'), potRows: rows.filter((r) => r.a.kind !== 'spend'),
    allocated, unallocated: sum.tin - allocated, unallocatedSpend,
    closed: b.closed.includes(month),
    started: b.months.includes(month),
  };
}

/* ---------- Bank accounts ---------- */

export function txDelta(t: Tx, accId: string): number {
  if (t.dir === 'in') return t.account === accId ? t.amount : 0;
  if (t.dir === 'out') return t.account === accId ? -t.amount : 0;
  return (t.account === accId ? -t.amount : 0) + (t.toAccount === accId ? t.amount : 0);
}

// When an entry touches a bank balance. A card spend only does once its bill is paid, on that day.
export const bankDate = (t: Tx): string | undefined => (t.card ? t.paid : t.date);
// Card spends not yet paid off.
export const unpaidCardTx = (tx: Tx[], cardId?: string) => tx.filter((t) => t.card && !t.paid && t.dir === 'out' && (!cardId || t.card === cardId));
// What you owe on a credit card right now. The bank's own figure is the truth when there is one:
// limit minus the available limit from the latest SMS, else the last statement total. Card spends
// recorded after that figure was reported are added on top; without any bank figure, it is the
// sum of spends not marked paid.
export function cardOwed(c: BankCard, tx: Tx[]) {
  if (c.kind !== 'Credit') return 0;
  const unpaid = unpaidCardTx(tx, c.id);
  const sum = (l: Tx[]) => l.reduce((x, t) => x + t.amount, 0);
  // Figures saved before times were kept: count only spends from after the last SMS sync, or none.
  const legacy = c.synced ? localStamp(c.synced) : undefined;
  const after = (stamp?: string) => (stamp ? sum(unpaid.filter((t) => `${t.date}T${t.time ?? '23:59'}` > stamp.slice(0, 16))) : 0);
  if (c.limit && c.available !== undefined) return Math.max(0, c.limit - c.available) + after(c.availableAt ?? legacy);
  if (c.outstanding !== undefined) return c.outstanding + after(c.statementAt ?? legacy);
  return sum(unpaid);
}
// Card shows an available limit from SMS but you never entered the total limit, so the exact balance can't be worked out.
const localStamp = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
export const needsLimit = (c: BankCard) => c.kind === 'Credit' && !c.limit && c.available !== undefined;

export interface AccountMonth { acc: BankAccount; opening: number; closing: number; tin: number; tout: number }

export function accountMonth(b: Book, acc: BankAccount, month: string): AccountMonth {
  // Walk from the month the account was added, so set openings and every entry are counted once.
  let bal = 0;
  let res: AccountMonth = { acc, opening: 0, closing: 0, tin: 0, tout: 0 };
  const first = [acc.since, ...b.tx.filter((t) => (t.account === acc.id || t.toAccount === acc.id) && bankDate(t)).map((t) => monthKey(bankDate(t)!))].sort()[0];
  for (let m = first; m <= month; m = addMonths(m, 1)) {
    let opening = m === acc.since ? acc.opening : bal;
    const set = b.openings[m]?.[acc.id];
    if (set !== undefined) opening = set;
    let tin = 0, tout = 0;
    for (const t of b.tx) {
      const when = bankDate(t);
      if (!when || monthKey(when) !== m) continue;
      const d = txDelta(t, acc.id);
      if (d > 0) tin += d; else tout -= d;
    }
    bal = opening + tin - tout;
    res = { acc, opening, closing: bal, tin, tout };
  }
  return res;
}

export const bankTotal = (b: Book, month: string) =>
  b.accounts.filter((a) => !a.archived).reduce((x, a) => x + accountMonth(b, a, month).closing, 0);

export function investTotals(list: Investment[]) {
  const invested = list.reduce((x, i) => x + i.invested, 0);
  const current = list.reduce((x, i) => x + i.current, 0);
  return { invested, current, gain: current - invested, pct: invested ? ((current - invested) / invested) * 100 : 0 };
}

export function lendingTotals(loans: Loan[]) {
  let owedToMe = 0, iOwe = 0;
  for (const l of loans) {
    const due = l.amount - l.returned;
    if (due <= 0) continue;
    if (l.dir === 'lent') owedToMe += due; else iOwe += due;
  }
  return { owedToMe, iOwe };
}

// What a credit card currently owes: the reported outstanding, or limit minus available.
export const cardDue = (c: { kind: string; limit?: number; available?: number; outstanding?: number }) =>
  c.kind !== 'Credit' ? 0 : c.outstanding ?? (c.limit && c.available !== undefined ? Math.max(0, c.limit - c.available) : 0);

export function netWorth(b: Book, month: string) {
  const banks = bankTotal(b, month);
  const inv = investTotals(b.investments).current;
  const { owedToMe, iOwe } = lendingTotals(b.loans);
  const cards = (b.cards ?? []).reduce((x, c) => x + cardOwed(c, b.tx), 0);
  return { banks, inv, owedToMe, iOwe, cards, total: banks + inv + owedToMe - iOwe - cards };
}

/* ---------- Series for charts ---------- */

export function monthSeries(b: Book, months: string[]) {
  return months.map((m) => {
    const s = summary(inRange(b.tx, { kind: 'month', month: m }));
    return { m, tin: s.tin, tout: s.tout, net: s.tin - s.tout, bank: bankTotal(b, m) };
  });
}

// Spending added up day by day through a month, for the pace line.
export function dailyCumulative(tx: Tx[], month: string) {
  const n = daysIn(month);
  const perDay = new Array(n).fill(0);
  for (const t of tx) if (t.dir === 'out' && monthKey(t.date) === month) perDay[dayOf(t.date) - 1] += t.amount;
  let run = 0;
  return perDay.map((v) => (run += v));
}

export function dailyBalance(b: Book, month: string) {
  const n = daysIn(month);
  const start = b.accounts.filter((a) => !a.archived).reduce((x, a) => x + accountMonth(b, a, month).opening, 0);
  const perDay = new Array(n).fill(0);
  for (const t of b.tx) {
    const when = bankDate(t);
    if (!when || monthKey(when) !== month) continue;
    if (t.dir === 'in') perDay[dayOf(when) - 1] += t.amount;
    else if (t.dir === 'out') perDay[dayOf(when) - 1] -= t.amount;
  }
  let run = start;
  return perDay.map((v) => (run += v));
}

export function weekly(tx: Tx[]) {
  const ranges: [number, number][] = [[1, 7], [8, 14], [15, 21], [22, 28], [29, 31]];
  return ranges.map(([a, b]) => ({
    label: b === 31 ? `${a}+` : `${a}–${b}`,
    value: tx.filter((t) => t.dir === 'out' && dayOf(t.date) >= a && dayOf(t.date) <= b).reduce((s, t) => s + t.amount, 0),
  }));
}

export const byDateDesc = (a: Tx, b: Tx) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
