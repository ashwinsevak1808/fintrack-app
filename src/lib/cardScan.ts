// Turns the text read off a card photo into the few details FinTrack keeps.
// The full card number is only looked at here, in memory, to find the network and last 4 digits.
// It is never returned, stored or logged.

export interface ScanResult { last4?: string; expiry?: string; network?: string; bank?: string; holder?: string }

const BANK_WORDS: [RegExp, string][] = [
  [/\bHDFC\b/i, 'HDFC Bank'], [/\bICICI\b/i, 'ICICI Bank'], [/\bAXIS\b/i, 'Axis Bank'], [/\bKOTAK\b/i, 'Kotak Mahindra Bank'],
  [/\bSBI\b|STATE BANK/i, 'SBI'], [/\bYES\s*BANK\b/i, 'Yes Bank'], [/\bIDFC\b/i, 'IDFC First Bank'], [/\bINDUSIND\b/i, 'IndusInd Bank'],
  [/BANK OF BARODA|\bBOB\b/i, 'Bank of Baroda'], [/\bPNB\b|PUNJAB NATIONAL/i, 'Punjab National Bank'], [/\bCANARA\b/i, 'Canara Bank'],
  [/UNION BANK/i, 'Union Bank of India'], [/\bAMEX\b|AMERICAN EXPRESS/i, 'American Express'],
];

// Works out the card network from the first digits (the BIN range).
export function networkFromNumber(num: string): string | undefined {
  const two = Number(num.slice(0, 2)), four = Number(num.slice(0, 4)), three = Number(num.slice(0, 3));
  if (num.startsWith('4')) return 'Visa';
  if ((two >= 51 && two <= 55) || (four >= 2221 && four <= 2720)) return 'Mastercard';
  if (two === 34 || two === 37) return 'Amex';
  if (two === 60 || two === 65 || two === 81 || two === 82 || three === 508 || three === 353 || three === 356) return 'RuPay';
  return undefined;
}

// Luhn check, so a random run of digits on the card is not taken for its number.
function luhn(num: string): boolean {
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let d = Number(num[num.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export function parseCardText(text: string): ScanResult {
  const out: ScanResult = {};
  const flat = text.replace(/[Oo]/g, (m, i) => (/\d/.test(text[i - 1] ?? '') || /\d/.test(text[i + 1] ?? '') ? '0' : m));

  // Card number: 15 or 16 digits, often split in groups of 4 (Amex 4-6-5).
  const runs = flat.match(/(?:\d[ \-]?){14,18}\d/g) ?? [];
  for (const r of runs) {
    const num = r.replace(/\D/g, '');
    if ((num.length === 15 || num.length === 16) && luhn(num)) {
      out.last4 = num.slice(-4);
      out.network = networkFromNumber(num);
      break;
    }
  }
  if (!out.last4) {
    // Cards that print only the last digits, e.g. "XXXX XXXX XXXX 1234".
    const masked = flat.match(/[X*•]{4}[ \-]?[X*•]{4}[ \-]?[X*•]{4}[ \-]?(\d{4})/i);
    if (masked) out.last4 = masked[1];
  }

  // Expiry: the latest MM/YY that is still a valid month (cards also print a "valid from").
  const dates = [...flat.matchAll(/\b(0[1-9]|1[0-2])\s?[\/\-]\s?(\d{2}|\d{4})\b/g)].map((m) => ({ mm: m[1], yy: m[2].slice(-2) }));
  if (dates.length) {
    dates.sort((a, b) => (a.yy + a.mm < b.yy + b.mm ? 1 : -1));
    out.expiry = `${dates[0].mm}/${dates[0].yy}`;
  }

  if (!out.network) {
    if (/\bVISA\b/i.test(text)) out.network = 'Visa';
    else if (/MASTER\s?CARD/i.test(text)) out.network = 'Mastercard';
    else if (/RU\s?PAY/i.test(text)) out.network = 'RuPay';
    else if (/AMERICAN EXPRESS|\bAMEX\b/i.test(text)) out.network = 'Amex';
  }
  for (const [re, name] of BANK_WORDS) if (re.test(text)) { out.bank = name; break; }

  // Name: a line of 2 to 4 capital words that is not a bank, network or label.
  const skip = /BANK|CARD|VISA|MASTER|RUPAY|VALID|THRU|FROM|DEBIT|CREDIT|PLATINUM|GOLD|SIGNATURE|CLASSIC|WORLD|ELECTRONIC|MONTH|YEAR|EXPIRES|INFINITE|SELECT|REWARDS|MILLENNIA|REGALIA/;
  for (const line of text.split(/\n/).map((l) => l.trim())) {
    if (/^[A-Z][A-Z.']+( [A-Z][A-Z.']*){1,3}$/.test(line) && !skip.test(line) && line.length <= 26) { out.holder = line; break; }
  }
  return out;
}
