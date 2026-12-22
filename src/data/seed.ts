import { Allocation, BankAccount, BankCard, CatId, IdKind, InvestKind, Investment, NotifSettings, Profile, Tx } from '../types';
import { C } from '../theme';

// April 2026 from the monthly sheet. The sheet has no dates, so these days are placeholders.
// The ₹722 "Personal Spending" row under Rest Assured is left out: the sheet's own total skips it.
const row = (id: number, date: string, amount: number, dir: Tx['dir'], cat: CatId, title: string, extra: Partial<Tx> = {}): Tx =>
  ({ id: `seed-${id}`, date: `2026-04-${date}`, amount, dir, cat, title, account: 'icici', ...extra });

export const SEED_TX: Tx[] = [
  row(1, '01', 11875, 'in', 'opening', 'Brought forward', { note: 'Opening balance' }),
  row(2, '01', 107795, 'in', 'salary', 'Salary credited', { note: 'April salary' }),
  row(3, '02', 1500, 'out', 'invest', 'Motilal Oswal SIP', { alloc: 'personal' }),
  row(4, '03', 10000, 'out', 'family', 'Masi', { alloc: 'rest', person: 'Masi', note: "Ravina's marriage" }),
  row(5, '05', 26065, 'out', 'emi', 'MacBook M3 EMI', { alloc: 'family' }),
  row(6, '06', 5000, 'out', 'family', 'Mom', { alloc: 'rest', person: 'Mom', note: 'Personal use' }),
  row(7, '07', 30000, 'out', 'family', 'Bhua', { alloc: 'family', person: 'Bhua', note: 'Medical emergency' }),
  row(8, '08', 301, 'out', 'utility', 'Jio recharge', { alloc: 'family', person: 'Deepika', note: 'Recharge for Deepika' }),
  row(9, '09', 2831, 'out', 'other', 'Personal spending', { alloc: 'personal' }),
  row(10, '10', 4100, 'out', 'family', 'Dad', { alloc: 'family', person: 'Dad', note: 'Anjali mat' }),
  row(11, '11', 1614, 'out', 'other', 'Self transfer to SBI', { alloc: 'personal', note: 'ICICI to SBI' }),
  row(12, '12', 20300, 'out', 'family', 'Arvind', { alloc: 'family', person: 'Arvind', note: 'For withdrawal' }),
  row(13, '14', 400, 'out', 'other', 'General spending', { alloc: 'family' }),
  row(14, '15', 2500, 'out', 'family', 'Travel to Rajasthan', { alloc: 'family' }),
  row(15, '16', 2141, 'out', 'other', 'Personal spending', { alloc: 'personal' }),
  row(16, '18', 1150, 'out', 'other', 'Dine out', { alloc: 'family' }),
  row(17, '20', 722, 'out', 'other', 'Personal spending', { alloc: 'personal' }),
  row(18, '22', 2400, 'out', 'other', 'Clothes and shoes', { alloc: 'rest' }),
];

const SINCE = '2026-04';
export const SEED_ALLOCS: Allocation[] = [
  { id: 'family', name: 'Family & Utility', icon: 'family', color: 'indigo', kind: 'spend', monthly: 85000, since: SINCE },
  { id: 'personal', name: 'Personal', icon: 'user', color: 'rose', kind: 'spend', monthly: 5000, since: SINCE },
  { id: 'business', name: 'Business', icon: 'briefcase', color: 'amber', kind: 'spend', monthly: 10000, since: SINCE },
  { id: 'learning', name: 'Learning', icon: 'learn', color: 'sky', kind: 'spend', monthly: 2000, since: SINCE },
  { id: 'rest', name: 'Rest Assured', icon: 'shield', color: 'teal', kind: 'spend', monthly: 0, since: SINCE },
  { id: 'savings', name: 'Savings', icon: 'piggy', color: 'emerald', kind: 'save', monthly: 0, since: SINCE },
  { id: 'invest', name: 'Investments', icon: 'trend', color: 'violet', kind: 'invest', monthly: 0, since: SINCE },
];

// April as it was in the sheet: Rest Assured took whatever was left after the fixed splits.
export const SEED_PLANS: Record<string, Record<string, number>> = {
  '2026-04': { family: 85000, personal: 5000, business: 0, learning: 0, rest: 29670, savings: 0, invest: 0 },
};

export const SEED_MONTHS = ['2026-04'];

// Opening is 0 because the sheet's "Brought forward" entry already carries the ₹11,875 into April.
export const SEED_ACCOUNTS: BankAccount[] = [
  { id: 'icici', name: 'ICICI Bank', type: 'Salary', last4: '', role: 'Primary · salary', opening: 0, since: SINCE },
  { id: 'sbi', name: 'SBI', type: 'Savings', last4: '', role: 'Secondary', opening: 0, since: SINCE },
];

export const SEED_INVEST: Investment[] = [
  { id: 'inv-motilal', name: 'Motilal Oswal SIP', kind: 'mf', invested: 1500, current: 1500, monthly: 1500, start: SINCE, updated: '2026-04-02' },
];

export const DEFAULT_PROFILE: Profile = {
  name: 'Ashwin Sevak', dob: '', phone: '', email: '', occupation: '', employer: '', city: '', salaryDay: 1, goalPct: 20,
};

export const DEFAULT_NOTIF: NotifSettings = {
  daily: true, dailyAt: '21:00', monthStart: true, monthEnd: true, salary: true, budget: true, lending: true, cards: true,
};

export const INVEST_KINDS: Record<InvestKind, string> = {
  mf: 'Mutual fund', stock: 'Stocks', fd: 'Fixed deposit', ppf: 'PPF', epf: 'EPF', nps: 'NPS', gold: 'Gold', other: 'Other',
};

export const ID_KINDS: Record<IdKind, string> = { upi: 'UPI ID', wallet: 'Wallet', fastag: 'FASTag', other: 'Other' };

export const SEED_CARDS: BankCard[] = [
  { id: 'card-icici', bank: 'ICICI Bank', kind: 'Debit', network: '', last4: '', expiry: '', holder: '', theme: 'black' },
  { id: 'card-sbi', bank: 'SBI', kind: 'Debit', network: '', last4: '', expiry: '', holder: '', theme: 'sky' },
];

export const CATS: Record<CatId, { name: string; color: string }> = {
  family: { name: 'Family', color: '#3340B0' },
  emi: { name: 'Fixed & EMI', color: '#7B4EEB' },
  other: { name: 'Other', color: '#F06A2B' },
  invest: { name: 'Investment', color: '#16A06C' },
  utility: { name: 'Utility', color: '#2490D8' },
  salary: { name: 'Salary', color: C.navy },
  business: { name: 'Business', color: '#E89412' },
  refund: { name: 'Refund', color: '#11A394' },
  opening: { name: 'Brought forward', color: C.steel },
  transfer: { name: 'Transfer', color: C.steel },
};

export const OUT_CATS: CatId[] = ['family', 'emi', 'utility', 'invest', 'other'];
export const IN_CATS: CatId[] = ['salary', 'business', 'refund', 'other'];
