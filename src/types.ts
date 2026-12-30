import type { ColorKey } from './theme';

export type CatId =
  | 'groceries' | 'dining' | 'fuel' | 'utility' | 'shopping' | 'travel' | 'health' | 'education' | 'rent' | 'subscriptions' | 'entertainment' | 'personal'
  | 'family' | 'emi' | 'invest' | 'other'
  | 'salary' | 'business' | 'refund' | 'interest' | 'opening' | 'transfer';
export type AccountId = string;
export type EntryType = 'out' | 'in' | 'transfer' | 'lent';
export type AllocKind = 'spend' | 'save' | 'invest';

export interface Allocation {
  id: string;
  name: string;
  icon: string;
  color: ColorKey;
  kind: AllocKind;
  monthly: number;   // default amount planned each month
  since: string;     // YYYY-MM it starts applying from
  archived?: string; // YYYY-MM from which it no longer gets money
}

// Leftover moved out of an allocation at the end of a month.
export interface Sweep {
  id: string;
  month: string;
  from: string;
  to: string;
  amount: number;
}

export interface Tx {
  id: string;
  date: string;
  amount: number;
  dir: 'in' | 'out' | 'transfer';
  cat: CatId;
  alloc?: string;
  title: string;
  note?: string;
  person?: string;
  account: AccountId;      // for a card spend: the bank account that pays the card's bill
  toAccount?: AccountId;
  time?: string;           // HH:MM, when known (SMS time, or when it was typed in)
  card?: string;           // BankCard id when it was paid by card
  paid?: string;           // card spends: YYYY-MM-DD the bill covering it was paid; unset = still owed
  bill?: string;           // Bill id when it was paying a bill or subscription
}

// A folder in the contact book (Family, Company, Needs…). Lives in FinTrack only.
export interface ContactFolder { id: string; name: string; icon: string }
// What FinTrack keeps about a phone contact, by its lookup key.
export interface PersonMeta { folders: string[]; note?: string; relation?: string; role?: string }

// A bill or subscription that repeats. Paying it records an entry and moves `next` on by one period.
export type Every = 'week' | 'month' | 'quarter' | 'year';
export interface Bill {
  id: string;
  name: string;
  amount: number;
  kind: 'bill' | 'sub';
  every: Every;
  next: string;            // YYYY-MM-DD it is due next
  cat: CatId;
  account?: AccountId;     // bank account it is paid from
  card?: string;           // or a card
  alloc?: string;
  autopay?: boolean;       // the bank or card takes it by itself
  paused?: boolean;
}

export interface Loan {
  id: string;
  person: string;
  amount: number;
  date: string;
  dir: 'lent' | 'borrowed';
  returned: number;
  note?: string;
}

export type CardTheme = ColorKey | 'silver' | 'black';

export interface BankCard {
  id: string;
  bank: string;
  kind: 'Debit' | 'Credit';
  network: string;
  last4: string;
  expiry: string;
  holder: string;
  theme: CardTheme;
  // Credit cards: read from bank SMS or typed in. Never the card number.
  limit?: number;        // total credit limit
  available?: number;    // available limit last reported
  outstanding?: number;  // amount owed / statement total due
  minDue?: number;
  dueDate?: string;      // YYYY-MM-DD
  synced?: string;       // ISO date-time the numbers were last updated
  availableAt?: string;  // local YYYY-MM-DDTHH:MM of the SMS that gave `available`
  statementAt?: string;  // local YYYY-MM-DDTHH:MM of the statement that gave `outstanding`
}

export interface VaultItem {
  id: string;
  label: string;
  kind: string;
  username: string;
}

export type AccountType = 'Savings' | 'Salary' | 'Current' | 'Cash' | 'Wallet';

export interface BankAccount {
  id: AccountId;
  name: string;
  type: AccountType;
  last4: string;
  role: string;     // short line under the name, e.g. "Salary comes here"
  opening: number;  // balance at the start of `since`
  since: string;    // YYYY-MM
  archived?: boolean;
}

export type IdKind = 'upi' | 'wallet' | 'fastag' | 'other';

// UPI IDs and other payment handles. None of these are secrets.
export interface PayId {
  id: string;
  kind: IdKind;
  label: string;    // e.g. GPay, PhonePe, Paytm wallet
  value: string;    // e.g. name@okicici
  account?: AccountId;
}

export type InvestKind = 'mf' | 'stock' | 'fd' | 'ppf' | 'epf' | 'nps' | 'gold' | 'other';

export interface Investment {
  id: string;
  name: string;
  kind: InvestKind;
  invested: number;
  current: number;
  monthly?: number; // SIP or monthly contribution
  start?: string;   // YYYY-MM
  updated: string;  // ISO date the current value was last set
  note?: string;
  // Live price link (optional): NSE/BSE symbol like "TCS.NS", or an AMFI scheme code for a fund.
  symbol?: string;
  code?: string;
  units?: number;
  price?: number;   // last unit price / NAV fetched
  sipDay?: number;  // day of month the SIP or contribution goes out, for reminders
}

export interface WatchItem { kind: 'stock' | 'index' | 'fund'; id: string; name: string }

export interface Profile {
  name: string;
  dob: string;        // YYYY-MM-DD or ''
  phone: string;
  email: string;
  occupation: string;
  employer: string;
  city: string;
  salaryDay: number;  // day of month salary usually arrives, 0 = not set
  salary?: number;    // usual monthly take-home, used to check allocation plans
  planOver?: boolean; // let allocations add up to more than that
  goalPct: number;    // savings goal as % of income
}

export interface NotifSettings {
  daily: boolean;
  dailyAt: string;    // HH:MM
  monthStart: boolean;
  monthEnd: boolean;
  salary: boolean;
  budget: boolean;
  lending: boolean;
  cards: boolean;
  invest: boolean;   // SIP / contribution day, card bill due
  digest: boolean;
  bills: boolean;   // weekly where-money-went
}
