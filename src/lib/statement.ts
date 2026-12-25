import { CatId } from '../types';
import { guessCat, prettyName } from './categorize';
import { parseDate } from './sms';
import type { PdfLine, PdfPage } from './finReader';

// Turns the OCR lines of a bank statement PDF back into rows: date, description, money out or in, balance.
// Works on most Indian bank layouts (HDFC, ICICI, SBI, Axis, Kotak …): one row per date, with the
// narration possibly wrapping onto the next lines.

export interface StatementRow {
  key: string;
  date: string;
  amount: number;
  dir: 'in' | 'out';
  title: string;
  narration: string;
  balance?: number;
  cat: CatId;
}

const MONEY = /(?<![\d/.-])(\d{1,3}(?:,\d{2,3})*(?:\.\d{2})|\d+\.\d{2})(?:\s*(cr|dr))?(?![\d/])/gi;
const DATE_AT_START = /^\s*(\d{1,2}[-/. ](?:\d{1,2}|[A-Za-z]{3})[-/. ,']*\d{2,4})/;

interface Row { y: number; h: number; parts: PdfLine[] }

function rowsOf(page: PdfPage): Row[] {
  const lines = [...page.lines].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: Row[] = [];
  for (const l of lines) {
    const mid = l.y + l.h / 2;
    const row = rows.find((r) => Math.abs(r.y + r.h / 2 - mid) < Math.max(r.h, l.h) * 0.55);
    if (row) row.parts.push(l); else rows.push({ y: l.y, h: l.h, parts: [l] });
  }
  rows.forEach((r) => r.parts.sort((a, b) => a.x - b.x));
  return rows.sort((a, b) => a.y - b.y);
}

type Cols = { out?: number; in?: number; bal?: number };
function findColumns(rows: Row[]): Cols | null {
  for (const r of rows) {
    const text = r.parts.map((p) => p.text).join(' ').toLowerCase();
    if (!/(withdrawal|debit|dr\b)/.test(text) || !/(deposit|credit|cr\b)/.test(text)) continue;
    const cols: Cols = {};
    for (const p of r.parts) {
      const t = p.text.toLowerCase();
      const cx = (p.x + p.r) / 2;
      if (/withdraw|debit|\bdr\b/.test(t) && cols.out === undefined) cols.out = cx;
      else if (/deposit|credit|\bcr\b/.test(t) && cols.in === undefined) cols.in = cx;
      else if (/balance/.test(t)) cols.bal = cx;
    }
    if (cols.out !== undefined && cols.in !== undefined) return cols;
  }
  return null;
}

const num = (s: string) => Number(s.replace(/,/g, ''));

export function parseStatement(pages: PdfPage[]): { rows: StatementRow[]; bank?: string; last4?: string } {
  const all: StatementRow[] = [];
  let cols: Cols | null = null;
  let prevBal: number | undefined;
  let bank: string | undefined, last4: string | undefined;
  let open: (StatementRow & { amounts: { v: number; x: number; tag?: string }[] }) | null = null;

  const flush = () => {
    if (!open) return;
    const o = open;
    open = null;
    const a = o.amounts;
    if (!a.length) return;
    let amount = 0, dir: 'in' | 'out' | null = null, bal: number | undefined;
    if (cols) {
      // Assign each figure to the nearest header column.
      for (const x of a) {
        const d = (c?: number) => (c === undefined ? Infinity : Math.abs(c - x.x));
        const best = Math.min(d(cols.out), d(cols.in), d(cols.bal));
        if (best === d(cols.bal)) bal = x.v;
        else if (best === d(cols.out)) { amount = x.v; dir = 'out'; }
        else { amount = x.v; dir = 'in'; }
      }
    }
    if (!dir) {
      const tagged = a.find((x) => x.tag);
      if (a.length >= 2) { bal = a[a.length - 1].v; amount = a[a.length - 2].v; } else amount = a[0].v;
      if (tagged && tagged !== a[a.length - 1]) dir = tagged.tag === 'cr' ? 'in' : 'out';
      else if (bal !== undefined && prevBal !== undefined) dir = bal >= prevBal ? 'in' : 'out';
      else dir = /\b(salary|neft cr|by transfer|credit|refund|interest|deposit|imps.*cr)\b/i.test(o.narration) ? 'in' : 'out';
    }
    if (bal !== undefined) prevBal = bal;
    if (!amount) return;
    const n = o.narration.replace(/\s+/g, ' ').trim();
    all.push({ key: o.key, date: o.date, amount, dir, narration: n, title: titleOf(n, dir), balance: bal, cat: guessCat(dir, n) });
  };

  for (const page of pages) {
    const rows = rowsOf(page);
    cols = findColumns(rows) ?? cols;
    for (const r of rows) {
      const text = r.parts.map((p) => p.text).join(' ');
      if (!bank) bank = text.match(/(HDFC|ICICI|Axis|Kotak|IDFC FIRST|Yes|IndusInd|Federal|Canara|Union|AU)\s+Bank|State Bank of India|Bank of Baroda|Punjab National Bank/i)?.[0];
      if (!last4) last4 = text.match(/(?:a\/c|account)\s*(?:no\.?|number)?\s*[:\-]?\s*[xX*]*\d*?(\d{4})\b/i)?.[1];
      if (/opening balance|closing balance|statement summary|page \d+ of|^date\b|narration|particulars/i.test(text) && !DATE_AT_START.test(text)) {
        if (/opening balance/i.test(text)) { const m = text.match(MONEY); if (m) prevBal = num(m[m.length - 1]); }
        continue;
      }
      const dm = text.match(DATE_AT_START);
      const date = dm ? parseDate(dm[1].replace(/ /g, '-')) : undefined;
      if (date) {
        flush();
        open = { key: `pdf_${date}_${all.length}`, date, amount: 0, dir: 'out', title: '', narration: '', cat: 'other', amounts: [] };
      }
      if (!open) continue;
      const cur = open as NonNullable<typeof open>;
      for (const p of r.parts) {
        let t = p.text;
        if (date && p === r.parts[0]) t = t.replace(DATE_AT_START, '');
        const money: { v: number; x: number; tag?: string }[] = [];
        let m: RegExpExecArray | null;
        MONEY.lastIndex = 0;
        while ((m = MONEY.exec(t))) money.push({ v: num(m[1]), x: (p.x + p.r) / 2, tag: m[2]?.toLowerCase() });
        // A part that is only a figure is a money column; otherwise it is narration (value dates, refs stay out).
        const bare = t.replace(MONEY, '').replace(/\b(cr|dr)\b/gi, '').trim();
        if (money.length && bare.length < 3) cur.amounts.push(...money);
        else if (!/^\d{1,2}[-/][\dA-Za-z]{2,3}[-/]\d{2,4}$/.test(t.trim())) cur.narration += ' ' + t;
      }
    }
  }
  flush();
  return { rows: all, bank, last4 };
}

function titleOf(n: string, dir: 'in' | 'out'): string {
  const upi = n.match(/upi[-/](?:p2[am][-/])?(?:\d+[-/])?([A-Za-z][A-Za-z0-9 .&'_-]{2,40}?)(?:[-/@]|$)/i);
  if (upi) return prettyName(upi[1]);
  const neft = n.match(/(?:neft|imps|rtgs)[-/ ](?:cr|dr)?[-/ ]?(?:[A-Z0-9]{6,}[-/ ])?(?:[A-Z]{4}0[A-Z0-9]{6}[-/ ])?([A-Za-z][A-Za-z .&'-]{2,40}?)(?:[-/]|$)/i);
  if (neft) return prettyName(neft[1]);
  if (/\batm\b|^atw|\bnfs\b|cash wdl|nwd/i.test(n)) return 'ATM cash';
  if (/interest/i.test(n)) return 'Interest';
  if (/salary|sal\b/i.test(n)) return 'Salary';
  const pos = n.match(/(?:pos|ecom|card)\s*(?:\d+x+\d+\s*)?([A-Za-z][A-Za-z0-9 .&'*_-]{2,40})/i);
  if (pos) return prettyName(pos[1]);
  const words = n.replace(/[^A-Za-z0-9 .&'-]/g, ' ').replace(/\s+/g, ' ').trim();
  return prettyName(words.slice(0, 36)) || (dir === 'in' ? 'Money received' : 'Bank payment');
}

/* ---------- CSV / Excel-exported CSV ---------- */
function splitCsv(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === sep && !q) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

// Finds the header row (date + description + amount columns), then reads each row under it.
export function parseCsv(text: string): StatementRow[] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const sep = [',', ';', '\t', '|'].sort((a, b) => (lines[0]?.split(b).length ?? 0) - (lines[0]?.split(a).length ?? 0))[0];
  let hi = -1, h: string[] = [];
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    const cells = splitCsv(lines[i], sep).map((c) => c.toLowerCase());
    if (cells.some((c) => /date/.test(c)) && cells.some((c) => /(narration|description|particulars|details|remarks|title|merchant|payee|item|purpose)/.test(c))) { hi = i; h = cells; break; }
  }
  if (hi < 0) return [];
  const col = (re: RegExp, not?: RegExp) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
  const cDate = col(/^(txn |transaction |tran )?date|^date/, /value/);
  const cDesc = col(/narration|description|particulars|details|remarks|title|merchant|payee|item|purpose/);
  const cOut = col(/withdrawal|debit|\bdr\b|paid out|money out/);
  const cIn = col(/deposit|credit|\bcr\b|paid in|money in/);
  const cAmt = col(/^amount|amount \(|amt/, /balance/);
  const cType = col(/^type$|dr\/cr|cr\/dr|txn type|in\/out/);
  const cBal = col(/balance/);
  const rows: StatementRow[] = [];
  for (let i = hi + 1; i < lines.length; i++) {
    const c = splitCsv(lines[i], sep);
    const date = parseDate(c[cDate] ?? '');
    if (!date) continue;
    const n = (k: number) => (k >= 0 ? Number((c[k] ?? '').replace(/[^0-9.\-]/g, '')) || 0 : 0);
    let amount = 0, dir: 'in' | 'out' = 'out';
    if (n(cOut)) { amount = Math.abs(n(cOut)); dir = 'out'; }
    else if (n(cIn)) { amount = Math.abs(n(cIn)); dir = 'in'; }
    else if (cAmt >= 0) {
      const v = n(cAmt);
      const t = (c[cType] ?? c[cAmt] ?? '').toLowerCase();
      amount = Math.abs(v);
      dir = /\bcr|credit|received|income/.test(t) ? 'in' : /\bdr|debit|spent|expense|paid/.test(t) ? 'out' : v < 0 ? 'out' : cType >= 0 ? 'out' : 'in';
    }
    if (!amount) continue;
    const narration = (c[cDesc] ?? '').replace(/\s+/g, ' ').trim();
    rows.push({ key: `csv_${date}_${amount}_${narration.slice(0, 24)}`, date, amount, dir, narration, title: titleOf(narration, dir), balance: cBal >= 0 ? n(cBal) || undefined : undefined, cat: guessCat(dir, narration) });
  }
  return rows;
}
