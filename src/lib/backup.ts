import type { Data } from '../store';
import { CATS, INVEST_KINDS } from '../data/seed';
import { Cell, SheetData, readXlsx, writeXlsx } from './xlsx';

// The same tables go to the Excel export and to your Google Sheet. A hidden "Backup" tab holds
// everything exactly (JSON in chunks), so a restore brings back allocations, plans and months too.
// Secrets (vault passwords, PIN) are never included: they stay in the phone's secure store.

export const BACKUP_TAB = 'Backup';
const CHUNK = 30000; // Excel and Sheets allow ~32-50k characters in a cell

export type Table = { name: string; header: string[]; rows: Cell[][]; widths?: number[] };

export function tables(d: Data): Table[] {
  const acc = (id?: string) => d.accounts.find((a) => a.id === id)?.name ?? id ?? '';
  const card = (id?: string) => { const c = d.cards.find((x) => x.id === id); return c ? `${c.bank} ••${c.last4}` : ''; };
  const alloc = (id?: string) => d.allocs.find((a) => a.id === id)?.name ?? '';
  const tx = [...d.tx].sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));
  return [
    {
      name: 'Entries', widths: [12, 7, 10, 12, 18, 30, 18, 18, 16, 12, 24, 14],
      header: ['Date', 'Time', 'Type', 'Amount', 'Category', 'Title', 'Account', 'Card', 'Allocation', 'Card bill paid', 'Note', 'ID'],
      rows: tx.map((t) => [t.date, t.time ?? '', t.dir === 'in' ? 'Received' : t.dir === 'out' ? 'Spent' : 'Transfer', t.amount, CATS[t.cat]?.name ?? t.cat, t.title,
        t.dir === 'transfer' ? `${acc(t.account)} → ${acc(t.toAccount)}` : acc(t.account), card(t.card), alloc(t.alloc), t.paid ?? '', t.note ?? '', t.id]),
    },
    {
      name: 'Bank accounts', widths: [22, 12, 8, 24, 16, 10],
      header: ['Name', 'Type', 'Last 4', 'Note', 'Opening balance', 'Since'],
      rows: d.accounts.map((a) => [a.name, a.type, a.last4, a.role, a.opening, a.since]),
    },
    {
      name: 'Cards', widths: [20, 8, 10, 8, 8, 12, 12, 14, 12],
      header: ['Bank', 'Type', 'Network', 'Last 4', 'Expiry', 'Limit', 'Available', 'Statement due', 'Pay by'],
      rows: d.cards.map((c) => [c.bank, c.kind, c.network, c.last4, c.expiry, c.limit ?? '', c.available ?? '', c.outstanding ?? '', c.dueDate ?? '']),
    },
    {
      name: 'Allocations', widths: [20, 12, 14, 10, 10],
      header: ['Name', 'Type', 'Every month', 'Since', 'Archived'],
      rows: d.allocs.map((a) => [a.name, a.kind === 'spend' ? 'Spending' : a.kind === 'save' ? 'Savings' : 'Investment', a.monthly, a.since, a.archived ?? '']),
    },
    {
      name: 'Bills', widths: [22, 12, 10, 14, 12, 18, 20, 8, 8],
      header: ['Name', 'Kind', 'Amount', 'Repeats', 'Next due', 'Category', 'Paid from', 'Autopay', 'Paused'],
      rows: (d.bills ?? []).map((b) => [b.name, b.kind === 'sub' ? 'Subscription' : 'Bill', b.amount, b.every, b.next, CATS[b.cat]?.name ?? b.cat, b.card ? card(b.card) : acc(b.account), b.autopay ? 'Yes' : '', b.paused ? 'Yes' : '']),
    },
    {
      name: 'Lent & borrowed', widths: [20, 12, 12, 10, 12, 24],
      header: ['Person', 'Direction', 'Date', 'Amount', 'Paid back', 'Note'],
      rows: d.loans.map((l) => [l.person, l.dir === 'lent' ? 'You gave' : 'You took', l.date, l.amount, l.returned, l.note?.startsWith('from:') ? '' : l.note ?? '']),
    },
    {
      name: 'Investments', widths: [26, 14, 12, 12, 10, 10, 12],
      header: ['Name', 'Kind', 'Invested', 'Current', 'Monthly', 'SIP day', 'Updated'],
      rows: d.investments.map((i) => [i.name, INVEST_KINDS[i.kind], i.invested, i.current, i.monthly ?? '', i.sipDay ?? '', i.updated]),
    },
  ];
}

// Everything except secrets and on-device-only bits, as text.
export function backupJson(d: Data): string {
  // Contact folders, notes and which Google accounts are yours are left out: contacts stay on the phone.
  const { vault, recent, bio, folders, people, contactPrefs, ...rest } = d;
  return JSON.stringify({ app: 'fintrack', v: 2, at: new Date().toISOString(), data: rest });
}

export function chunks(s: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += CHUNK) out.push(s.slice(i, i + CHUNK));
  return out;
}

// Rebuild app data from a backup, keeping this phone's vault, lock and recent searches.
export function fromBackup(text: string, current: Data): Data | null {
  try {
    const j = JSON.parse(text);
    if (j?.app !== 'fintrack' || !j.data || !Array.isArray(j.data.tx)) return null;
    return { ...current, ...j.data, vault: current.vault, recent: current.recent, bio: current.bio, contactPrefs: current.contactPrefs };
  } catch { return null; }
}

export function buildWorkbook(d: Data): Uint8Array {
  const sheets: SheetData[] = tables(d).map((t) => ({ name: t.name, rows: [t.header, ...t.rows], widths: t.widths }));
  sheets.push({ name: BACKUP_TAB, hidden: true, rows: [['FinTrack backup. Do not edit: the app restores from this tab.'], ...chunks(backupJson(d)).map((c) => [c])] });
  return writeXlsx(sheets);
}

// A FinTrack export gives a full backup; any other workbook gives its sheets as tables to import entries from.
export function readWorkbook(bytes: Uint8Array): { backup?: string; sheets: { name: string; rows: string[][] }[] } | null {
  const sheets = readXlsx(bytes);
  if (!sheets) return null;
  const b = sheets.find((s) => s.name === BACKUP_TAB);
  const backup = b ? b.rows.slice(1).map((r) => r[0] ?? '').join('') : undefined;
  return { backup: backup || undefined, sheets: sheets.filter((s) => s.name !== BACKUP_TAB && !s.hidden) };
}
