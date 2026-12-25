import { BankAccount, BankCard, CatId, Tx } from '../types';
import type { ParsedSms } from './sms';
import type { StatementRow } from './statement';
import { hmOf, stampOf } from './format';
const isoDay = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// A saved card that matches what an alert names: same last digits, or, without digits, the only credit card of that bank.
export function matchCard(cards: BankCard[], bank?: string, last4?: string): BankCard | undefined {
  const word = (bank ?? '').split(' ')[0].toLowerCase();
  if (last4) { const hit = cards.find((c) => c.last4 && (c.last4.endsWith(last4) || last4.endsWith(c.last4))); if (hit) return hit; }
  const same = cards.filter((c) => c.kind === 'Credit' && c.bank.split(' ')[0].toLowerCase() === word);
  return same.length === 1 ? same[0] : undefined;
}

// One row on the review screen, whatever it came from.
export interface Candidate {
  key: string;             // stable id: same SMS / row → same key, so it is never imported twice
  source: 'sms' | 'pdf' | 'csv';
  date: string;
  time?: string;            // HH:MM the SMS arrived
  amount: number;
  dir: 'in' | 'out';
  title: string;
  cat: CatId;
  note?: string;
  bank?: string;
  via: 'account' | 'card' | 'upi' | 'unknown';
  last4?: string;
  billpay?: boolean;       // card bill payment: off by default, card spends are already counted
  balance?: number;
}

export interface CardUpdate { bank: string; last4?: string; available?: number; total?: number; min?: number; dueDate?: string; at: number }

export function fromSms(list: ParsedSms[]): { items: Candidate[]; cards: CardUpdate[] } {
  const items: Candidate[] = [];
  const cards: CardUpdate[] = [];
  for (const p of list) {
    if (p.kind === 'statement') { cards.push({ bank: p.bank, last4: p.last4, total: p.due?.total, min: p.due?.min, dueDate: p.due?.date, at: p.time }); continue; }
    if (p.via === 'card' && p.cardAvailable !== undefined) cards.push({ bank: p.bank, last4: p.last4, available: p.cardAvailable, at: p.time });
    if (p.kind === 'balance') continue;
    // A card bill paid, seen from the card's side, is not money in.
    if (p.kind === 'billpay' && p.via === 'card') continue;
    items.push({
      key: `sms_${p.smsId}`, source: 'sms', date: p.date, time: p.date === isoDay(p.time) && !p.smsId.startsWith('p') ? hmOf(p.time) : undefined, amount: p.amount, dir: p.dir, title: p.title, cat: p.cat === 'transfer' ? 'other' : p.cat,
      note: p.body.length > 220 ? p.body.slice(0, 217) + '…' : p.body, bank: p.bank, via: p.via, last4: p.last4, billpay: p.kind === 'billpay', balance: p.balance,
    });
  }
  return { items, cards };
}

export function fromRows(rows: StatementRow[], source: 'pdf' | 'csv', bank?: string, last4?: string): Candidate[] {
  return rows.map((r) => ({
    key: `${r.key}_${Math.round(r.amount * 100)}`, source, date: r.date, amount: r.amount, dir: r.dir, title: r.title, cat: r.cat,
    note: r.narration, bank, via: 'account' as const, last4, balance: r.balance,
    billpay: r.dir === 'out' && /credit ?card|cc ?payment|card ?bill/i.test(r.narration),
  }));
}

// Group rows by where they came from (bank + account or card), so each group maps to one of your accounts.
export const groupKey = (c: Candidate) => `${c.bank ?? 'Statement'}|${c.via === 'card' ? 'card' : 'acct'}|${c.last4 ?? ''}`;

export function guessAccount(c: Candidate, accounts: BankAccount[]): string | undefined {
  const live = accounts.filter((a) => !a.archived);
  if (c.via !== 'card' && c.last4) {
    const hit = live.find((a) => a.last4 && (a.last4.endsWith(c.last4!) || c.last4!.endsWith(a.last4)));
    if (hit) return hit.id;
  }
  const word = (c.bank ?? '').split(' ')[0].toLowerCase();
  if (word) { const hit = live.find((a) => a.name.toLowerCase().includes(word)); if (hit) return hit.id; }
  // A bank you have not added is never filed under another bank: you pick or add it. Card bills fall back to your main account.
  return c.via === 'card' || !c.bank ? live[0]?.id : undefined;
}

// Probably already typed in by hand: same amount and direction within two days.
export function looksAdded(c: Candidate, tx: Tx[]): boolean {
  const t0 = Date.parse(c.date);
  return tx.some((t) => t.amount === c.amount && (t.dir === c.dir || (t.dir === 'transfer' && c.dir === 'out')) && Math.abs(Date.parse(t.date) - t0) <= 2 * 864e5);
}

export function applyCardUpdates(cards: BankCard[], ups: CardUpdate[]): BankCard[] {
  const changed: BankCard[] = [];
  const sorted = [...ups].sort((a, b) => a.at - b.at);
  for (const c of cards) {
    if (c.kind !== 'Credit') continue;
    let next: BankCard | null = null;
    for (const u of sorted) {
      const sameBank = (u.bank.split(' ')[0] ?? '').toLowerCase() === (c.bank.split(' ')[0] ?? '').toLowerCase();
      if (!(u.last4 ? u.last4 === c.last4 : sameBank)) continue;
      const cur: BankCard = next ?? c;
      // Older SMS never overwrite a figure from a newer one.
      const at = stampOf(u.at);
      next = { ...cur, synced: new Date(u.at).toISOString() };
      if (u.available !== undefined && (!cur.availableAt || at >= cur.availableAt)) { next.available = u.available; next.availableAt = at; }
      if (u.total !== undefined && (!cur.statementAt || at >= cur.statementAt)) {
        next.outstanding = u.total; next.statementAt = at;
        if (u.min !== undefined) next.minDue = u.min;
        if (u.dueDate) next.dueDate = u.dueDate;
      }
    }
    if (next) changed.push(next);
  }
  return changed;
}
