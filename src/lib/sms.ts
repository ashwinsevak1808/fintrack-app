import { CatId } from '../types';
import { guessCat, prettyName } from './categorize';

// Reads Indian bank alert SMS into entries. Only messages from known bank sender IDs are looked at,
// and OTPs, offers, reminders and requests are dropped. Everything runs on the phone.

export interface ParsedSms {
  smsId: string;
  kind: 'tx' | 'billpay' | 'statement' | 'balance';
  bank: string;
  via: 'account' | 'card' | 'upi' | 'unknown';
  last4?: string;
  dir: 'in' | 'out';
  amount: number;
  date: string;            // YYYY-MM-DD
  time: number;            // epoch ms the SMS arrived
  party?: string;          // merchant / payee / payer, cleaned
  title: string;
  cat: CatId;
  balance?: number;        // account balance after, when the SMS says it
  cardAvailable?: number;  // available credit limit, card SMS
  due?: { total?: number; min?: number; date?: string }; // card statement SMS
  ref?: string;
  body: string;
}

// Sender codes (the 6 letters after "VM-", "AD-" …) and the bank they belong to.
const SENDERS: [RegExp, string][] = [
  [/^HDFC(BK|BN|CC|CR)?/, 'HDFC Bank'],
  [/^ICICI[BT]?|^ICICIB/, 'ICICI Bank'],
  [/^(SBICRD|SBICARD|SBICAR)/, 'SBI Card'],
  [/^(SBI|CBSSBI|SBIINB|SBIUPI|SBMSMS|ATMSBI|SBYONO)/, 'SBI'],
  [/^AXIS/, 'Axis Bank'],
  [/^(KOTAK|KMBL)/, 'Kotak Bank'],
  [/^IDFC/, 'IDFC FIRST Bank'],
  [/^YES(BNK|BK)/, 'Yes Bank'],
  [/^INDUS/, 'IndusInd Bank'],
  [/^PNB/, 'PNB'],
  [/^(BOB|BARODA)/, 'Bank of Baroda'],
  [/^(CANBNK|CANARA)/, 'Canara Bank'],
  [/^(UNION|UBOI)/, 'Union Bank'],
  [/^AUBANK|^AUSFB/, 'AU Bank'],
  [/^FED/, 'Federal Bank'],
  [/^RBL/, 'RBL Bank'],
  [/^(SCBANK|STANCB|SCB)/, 'Standard Chartered'],
  [/^HSBC/, 'HSBC'],
  [/^CITI/, 'Citi'],
  [/^(AMEX|AMEXIN)/, 'Amex'],
  [/^(ONECRD|ONECARD)/, 'OneCard'],
  [/^(BOIIND|BOI)/, 'Bank of India'],
  [/^(CENTBK|CBOI)/, 'Central Bank'],
  [/^IOB/, 'Indian Overseas Bank'],
  [/^(INDBNK|INDBK)/, 'Indian Bank'],
  [/^IDBI/, 'IDBI Bank'],
  [/^(PAYTMB|PYTMBK)/, 'Paytm Bank'],
  [/^(AIRBNK|AIRTEL)/, 'Airtel Payments Bank'],
  [/^(JUPITR|FEDJUP)/, 'Jupiter'],
  [/^(SLCEIT|SLICE)/, 'Slice'],
  [/^(DBSBNK|DBS)/, 'DBS Bank'],
  [/^(KVBANK|KVB)/, 'Karur Vysya Bank'],
  [/^(SIBSMS|SIB)/, 'South Indian Bank'],
  [/^(EQUTAS|ESFB)/, 'Equitas'],
  [/^(UJJIVN|USFB)/, 'Ujjivan'],
];
// Names in the body, for senders not in the list above.
const BODY_BANKS: [RegExp, string][] = [
  [/hdfc bank/i, 'HDFC Bank'], [/icici bank/i, 'ICICI Bank'], [/\bsbi card\b/i, 'SBI Card'], [/\bsbi\b|state bank/i, 'SBI'],
  [/axis bank/i, 'Axis Bank'], [/kotak/i, 'Kotak Bank'], [/idfc first/i, 'IDFC FIRST Bank'], [/yes bank/i, 'Yes Bank'],
  [/indusind/i, 'IndusInd Bank'], [/\bpnb\b|punjab national/i, 'PNB'], [/bank of baroda|\bbob\b/i, 'Bank of Baroda'],
  [/canara/i, 'Canara Bank'], [/union bank/i, 'Union Bank'], [/au small finance|au bank/i, 'AU Bank'], [/federal bank/i, 'Federal Bank'],
];

export function senderBank(address: string, body = ''): string | null {
  const code = address.toUpperCase().replace(/^[A-Z]{2}-/, '').replace(/-[A-Z]$/, '').replace(/[^A-Z0-9]/g, '');
  // Personal numbers are never banks.
  if (/^\+?\d{10,}$/.test(address.replace(/\s/g, ''))) return null;
  const hit = SENDERS.find(([re]) => re.test(code))?.[1];
  if (hit) return hit;
  if (address === 'PASTE') return BODY_BANKS.find(([re]) => re.test(body))?.[1] ?? (/(a\/c|acct|account|card|upi)/i.test(body) ? 'Bank' : null);
  if (/^[A-Z]{2}-?[A-Z0-9]{4,8}/i.test(address)) return BODY_BANKS.find(([re]) => re.test(body))?.[1] ?? null;
  return null;
}

const SKIP = [
  /\botp\b|one[- ]time password|verification code|\bcode is\b|do not share/i,
  /\b(offer|pre-?approved|eligible for|apply now|get up to|congratulations|win\b|voucher|limited period|upgrade your|click here to (apply|avail))/i,
  /\b(requested|request(ed)? money|collect request|has requested|requesting)\b/i,
  /\bwill be (debited|deducted|charged)|is scheduled|due (on|by)\b.*\b(pay now|please pay)|reminder\b|autopay (is )?(set|registered|setup)|mandate (created|registered)/i,
  /\b(declined|failed|unsuccessful|could not be processed|not processed|rejected)\b/i,
];
const STATEMENT = /(total (amount )?due|tot(al)? amt due|statement (for|of|generated)|amount due)/i;

const AMT = /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/gi;
const num = (s: string) => Number(s.replace(/,/g, ''));

interface AmtHit { v: number; at: number; end: number }
function amounts(body: string): AmtHit[] {
  const out: AmtHit[] = [];
  let m: RegExpExecArray | null;
  AMT.lastIndex = 0;
  while ((m = AMT.exec(body))) out.push({ v: num(m[1]), at: m.index, end: m.index + m[0].length });
  // "debited by 250.0" — some banks drop the currency.
  if (!out.length) {
    const b = body.match(/\b(?:debited|credited|debit|credit|spent|paid|received)\s+(?:by|for|of|with)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)\b/i);
    if (b) out.push({ v: num(b[1]), at: b.index! + b[0].indexOf(b[1]), end: b.index! + b[0].length });
  }
  return out.filter((a) => a.v > 0);
}
const near = (body: string, at: number, re: RegExp, back = 28) => re.test(body.slice(Math.max(0, at - back), at));
const after = (body: string, end: number, re: RegExp, fwd = 6) => re.test(body.slice(end, end + fwd));

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, '0');
const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

// 05-03-25, 05/03/2025, 05-Mar-25, 05 Mar 2025, Mar 05, 2025, 2025-03-05.
export function parseDate(s: string): string | undefined {
  let m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m && +m[2] <= 12 && +m[1] <= 31) return `${year(m[3])}-${pad(+m[2])}-${pad(+m[1])}`;
  m = s.match(/\b(\d{1,2})[- ]?([A-Za-z]{3})[a-z]*[- ,']*(\d{2,4})\b/);
  if (m && MONTHS[m[2].toLowerCase()]) return `${year(m[3])}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(+m[1])}`;
  m = s.match(/\b([A-Za-z]{3})[a-z]* (\d{1,2}),? (\d{4})\b/);
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[1].toLowerCase()])}-${pad(+m[2])}`;
  return undefined;
}

const isoOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function lastFour(body: string): { last4?: string; via: ParsedSms['via'] } {
  const card = body.match(/(?:credit card|debit card|\bcard\b)[^0-9]{0,24}?(?:no\.?|number|ending(?: with| in)?)?\s*[xX*#.\s-]*(\d{4})\b/i);
  const acct = body.match(/(?:a\/c|ac|acct|account|a\/c no\.?)\s*(?:no\.?|number|ending(?: with)?)?\s*[:\s]*[xX*#.\s-]*\d{0,8}?(\d{3,4})\b/i);
  const cardAt = card?.index ?? Infinity, acctAt = acct?.index ?? Infinity;
  if (card && cardAt < acctAt) return { last4: card[1], via: 'card' };
  if (acct) return { last4: acct[1], via: 'account' };
  if (card) return { last4: card[1], via: 'card' };
  if (/\bupi\b|vpa/i.test(body)) return { via: 'upi' };
  return { via: 'unknown' };
}

// Who the money went to / came from.
function party(body: string, dir: 'in' | 'out'): string | undefined {
  const tries: RegExp[] = dir === 'out'
    ? [
      /\bto vpa\s+([\w.\-]+@[\w.\-]+)/i,
      /\bIST\s+([A-Z0-9][A-Z0-9 &'._*\-]{2,40}?)\s+(?:avl|avail|not you)/i,
      /\b(?:at|@)\s+([A-Za-z0-9][A-Za-z0-9 &'._*\-/]{1,40}?)\s+(?:on|via|using|txn|ref|for|dated|\.|avl|avail|\d{1,2}[-/])/i,
      /\binfo[:\s]+(?:upi\/)?(?:p2[am]\/)?(?:\d+\/)?([A-Za-z][A-Za-z0-9 &'._\-]{1,40}?)(?:\/|\.|\s+avl|\s+avail|$)/i,
      /\bupi\/(?:p2[am]\/)?\d*\/?([A-Za-z][A-Za-z0-9 &'._\-]{1,40}?)(?:\/|\.|\s|$)/i,
      /\b(?:to|towards|trf to|transfer to|paid to|sent to)\s+([A-Za-z][A-Za-z0-9 &'._\-@]{1,40}?)(?:\s+(?:on|ref\w*|upi|via|from|a\/c|thru|imps|neft)\b|\.\s|\.$|,|;|$)/i,
      /;\s*([A-Z][A-Za-z0-9 &'._\-]{1,40}?)\s+credited/,
    ]
    : [
      /\bfrom vpa\s+([\w.\-]+@[\w.\-]+)/i,
      /\b(?:by|from)\s+(?:a\/c\s*\S+\s+)?([A-Za-z][A-Za-z0-9 &'._\-@]{1,40}?)(?:\s+(?:on|ref\w*|upi|via|thru|imps|neft|rtgs|info)\b|\.\s|\.$|,|;|\(|$)/i,
      /\binfo[:\s]+(?:neft|imps|rtgs|upi)?[\/-]?(?:[A-Z0-9]+[\/-])?([A-Za-z][A-Za-z0-9 &'._\-]{2,40}?)(?:\/|\.|\s+avl|$)/i,
      /\bupi\/(?:p2[am]\/)?\d*\/?([A-Za-z][A-Za-z0-9 &'._\-]{1,40}?)(?:\/|\.|\s|$)/i,
    ];
  for (const re of tries) {
    const m = body.match(re);
    if (!m) continue;
    const v = m[1].trim().replace(/[.\s]+$/, '');
    if (!v || /^(your|you|a\/c|ac|acct|account|card|beneficiary|rs|inr|the|bank|xx+\d*|\d+)$/i.test(v)) continue;
    if (/^(your|a\/c|ac|acct)\b/i.test(v)) continue;
    return v;
  }
  return undefined;
}

export function parseSms(sms: { id: string; address: string; body: string; date: number }): ParsedSms | null {
  const body = sms.body.replace(/\s+/g, ' ').trim();
  const bank = senderBank(sms.address, body);
  if (!bank) return null;
  if (SKIP.some((re) => re.test(body))) return null;

  const hits = amounts(body);
  if (!hits.length) return null;
  const { last4, via } = lastFour(body);
  const time = sms.date;
  const base = { smsId: sms.id, bank, via, last4, time, body };

  // Credit card statement: total and minimum due with a due date. Updates the card, no entry.
  if (STATEMENT.test(body) && via !== 'account') {
    const tot = hits.find((h) => near(body, h.at, /(total|tot)\.?\s*(amount|amt)?\s*(due|payable)|amount due|outstanding/i, 34));
    const min = hits.find((h) => near(body, h.at, /min(imum)?\.?\s*(amount|amt)?\s*(due|payable)?/i, 26));
    const dueAt = body.search(/due (date|on|by)|pay(able)? by|payment due/i);
    const date = dueAt >= 0 ? parseDate(body.slice(dueAt, dueAt + 40)) : undefined;
    if (!tot && !min) return null;
    return { ...base, via: 'card', kind: 'statement', dir: 'out', amount: tot?.v ?? min!.v, date: isoOf(time), title: `${bank.replace(/ card$/i, '')} card statement`, cat: 'emi', due: { total: tot?.v, min: min?.v, date } };
  }

  // Which way the money moved: the earliest strong word wins ("debited … credited to VPA" is a debit).
  const OUT = /\b(debited|debit(ed)? (of|for|by)|spent|paid|withdrawn|withdrawal|sent|purchase[d]?|txn of|transaction of|used (at|for)|deducted|charged|dr\b|transferred|payment of rs)/i;
  const IN = /\b(credited|received|deposited|deposit of|added to|cr\b|refund(ed)?|reversed|reversal)/i;
  const o = body.search(OUT), i = body.search(IN);
  if (o < 0 && i < 0) {
    // Balance-only alerts still tell us the account's balance.
    const bal = hits.find((h) => near(body, h.at, /(avl|avail|available|a\/c|acct)?\.?\s*bal(ance)?[^0-9]{0,10}$/i));
    if (bal) return { ...base, kind: 'balance', dir: 'in', amount: 0, date: isoOf(time), title: `${bank} balance`, cat: 'other', balance: bal.v };
    return null;
  }
  let dir: 'in' | 'out' = o >= 0 && (i < 0 || o < i) ? 'out' : 'in';
  // "Payment of Rs X received towards your credit card" — the card side of a bill payment.
  const cardBill = /(received|credited).{0,40}(towards|to) (your )?(\w+ )?(credit )?card|payment.{0,30}(received|credited).{0,30}card|card.{0,30}payment.{0,20}(received|credited)/i.test(body);
  // Bank side of a card bill: money leaving the account for a credit card.
  const bankToCard = dir === 'out' && /(credit card|cc) (bill|payment|dues)|towards (your )?(\w+ ){0,3}credit card|billdesk.*card|\bcred\b|card ?bill/i.test(body);

  const isBal = (h: AmtHit) => near(body, h.at, /(bal(ance)?|avl|avbl|avail(able)?|limit|lmt)[^0-9a-z]{0,12}(is|of|:)?\s*$/i, 30);
  const main = hits.find((h) => !isBal(h)) ?? hits[0];
  const balHit = hits.find((h) => h !== main && isBal(h) && !near(body, h.at, /(limit|lmt)\s*[:\-]?\s*(is|of)?\s*$/i, 18));
  const limHit = hits.find((h) => h !== main && near(body, h.at, /(avl|avbl|avail(able)?)\.?\s*(credit )?(limit|lmt)[^0-9]{0,10}$/i, 30));
  const bankFirst = via === 'account' && (body.search(/a\/c|acct|account/i) < body.search(/card/i));
  const cardish = !bankToCard && !bankFirst && (via === 'card' || /credit card/i.test(body) || !!limHit);

  const dateIn = (() => {
    const m = body.match(/\bon\s+([0-9]{1,2}[-/.][0-9A-Za-z]{2,3}[-/.][0-9]{2,4}|[0-9]{1,2}[- ][A-Za-z]{3}[a-z]*[- ,']*[0-9]{2,4}|\d{4}-\d{2}-\d{2})/i);
    return m ? parseDate(m[1]) : parseDate(body.replace(/(?:rs\.?|inr|₹)\s*[0-9,.]+/gi, ''));
  })();
  // The date in the text if sensible (not in the future, within 40 days of the SMS), else the day it arrived.
  const arrived = isoOf(time);
  const date = dateIn && dateIn <= arrived && Date.parse(dateIn) > time - 40 * 864e5 ? dateIn : arrived;

  const who = party(body, dir);
  const name = who ? prettyName(who) : undefined;
  const ref = body.match(/\b(?:ref(?:erence)?(?: no\.?)?|utr|rrn|txn(?: id)?)[:\s#]*([A-Z0-9]{6,})/i)?.[1];

  if (cardBill) {
    return { ...base, via: 'card', kind: 'billpay', dir: 'in', amount: main.v, date, title: `${bank.replace(/ card$/i, '')} card bill paid`, cat: 'transfer', cardAvailable: limHit?.v, ref };
  }

  const viaWord = cardish ? 'Card' : via === 'upi' || /\bupi\b/i.test(body) ? 'UPI' : /\b(neft|imps|rtgs)\b/i.test(body) ? body.match(/\b(neft|imps|rtgs)\b/i)![1].toUpperCase() : /\batm\b/i.test(body) ? 'ATM' : '';
  const title = name
    ? name
    : /\batm\b/i.test(body) && dir === 'out' ? 'ATM cash'
      : dir === 'in' ? (/\bsalary|sal\b/i.test(body) ? 'Salary' : /interest/i.test(body) ? 'Interest' : `${viaWord || 'Money'} received`)
        : `${viaWord || 'Bank'} ${cardish ? 'spend' : 'payment'}`;
  const cat: CatId = bankToCard ? 'transfer' : /\batm\b/i.test(body) && dir === 'out' ? 'other' : /interest/i.test(body) && dir === 'in' ? 'interest' : guessCat(dir, `${who ?? ''} ${body}`);

  return {
    ...base,
    via: cardish ? 'card' : via,
    kind: bankToCard ? 'billpay' : 'tx',
    dir,
    amount: main.v,
    date,
    party: name,
    title: bankToCard ? 'Credit card bill' : title,
    cat: cat === 'refund' && dir === 'out' ? 'other' : cat,
    balance: !cardish ? balHit?.v : undefined,
    cardAvailable: cardish ? limHit?.v ?? balHit?.v : undefined,
    ref,
  };
}

export function parseAll(list: { id: string; address: string; body: string; date: number }[]) {
  const out: ParsedSms[] = [];
  const refs = new Set<string>();
  for (const sms of list) {
    const p = parseSms(sms);
    if (!p) continue;
    // Some banks send the same alert twice (SMS + UPI app). Same ref, or same amount/bank/minute, is one entry.
    const key = p.ref ? `r${p.ref}` : `${p.bank}|${p.dir}|${p.amount}|${Math.round(p.time / 60000)}`;
    if (p.kind !== 'balance' && refs.has(key)) continue;
    refs.add(key);
    out.push(p);
  }
  return out;
}

// Messages pasted or shared by hand: one per paragraph (or per line when there are no blank lines).
// The bank comes from the text itself, and the date from the text when it has one.
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
export function parsePasted(text: string): ParsedSms[] {
  const clean = text.replace(/\r/g, '').trim();
  if (!clean) return [];
  const blocks = /\n\s*\n/.test(clean) ? clean.split(/\n\s*\n/) : clean.split('\n');
  const now = Date.now();
  const list = blocks.map((b) => b.replace(/\s+/g, ' ').trim()).filter((b) => b.length > 20).map((body) => {
    const d = parseDate(body);
    const t = d ? Date.parse(d + 'T12:00:00') : NaN;
    return { id: `p${hash(body)}`, address: 'PASTE', body, date: isFinite(t) && t <= now + 864e5 ? Math.min(t, now) : now };
  });
  return parseAll(list);
}
