import { Account, BankCard, BucketId, CatId, Tx } from '../types';
import { C } from '../theme';

// April 2026 from the monthly sheet. The sheet has no dates, so these days are placeholders.
// The ₹722 "Personal Spending" row under Rest Assured is left out: the sheet's own total skips it.
const row = (id: number, date: string, amount: number, dir: Tx['dir'], cat: CatId, title: string, extra: Partial<Tx> = {}): Tx =>
  ({ id: `seed-${id}`, date: `2026-04-${date}`, amount, dir, cat, title, account: 'icici', ...extra });

export const SEED_TX: Tx[] = [
  row(1, '01', 11875, 'in', 'opening', 'Brought forward', { note: 'Opening balance' }),
  row(2, '01', 107795, 'in', 'salary', 'Salary credited', { note: 'April salary' }),
  row(3, '02', 1500, 'out', 'invest', 'Motilal Oswal SIP', { bucket: 'personal' }),
  row(4, '03', 10000, 'out', 'family', 'Masi', { bucket: 'rest', person: 'Masi', note: "Ravina's marriage" }),
  row(5, '05', 26065, 'out', 'emi', 'MacBook M3 EMI', { bucket: 'family' }),
  row(6, '06', 5000, 'out', 'family', 'Mom', { bucket: 'rest', person: 'Mom', note: 'Personal use' }),
  row(7, '07', 30000, 'out', 'family', 'Bhua', { bucket: 'family', person: 'Bhua', note: 'Medical emergency' }),
  row(8, '08', 301, 'out', 'utility', 'Jio recharge', { bucket: 'family', person: 'Deepika', note: 'Recharge for Deepika' }),
  row(9, '09', 2831, 'out', 'other', 'Personal spending', { bucket: 'personal' }),
  row(10, '10', 4100, 'out', 'family', 'Dad', { bucket: 'family', person: 'Dad', note: 'Anjali mat' }),
  row(11, '11', 1614, 'out', 'other', 'Self transfer to SBI', { bucket: 'personal', note: 'ICICI to SBI' }),
  row(12, '12', 20300, 'out', 'family', 'Arvind', { bucket: 'family', person: 'Arvind', note: 'For withdrawal' }),
  row(13, '14', 400, 'out', 'other', 'General spending', { bucket: 'family' }),
  row(14, '15', 2500, 'out', 'family', 'Travel to Rajasthan', { bucket: 'family' }),
  row(15, '16', 2141, 'out', 'other', 'Personal spending', { bucket: 'personal' }),
  row(16, '18', 1150, 'out', 'other', 'Dine out', { bucket: 'family' }),
  row(17, '20', 722, 'out', 'other', 'Personal spending', { bucket: 'personal' }),
  row(18, '22', 2400, 'out', 'other', 'Clothes and shoes', { bucket: 'rest' }),
];

export const ACCOUNTS: Account[] = [
  { id: 'icici', name: 'ICICI Bank', role: 'Primary · salary' },
  { id: 'sbi', name: 'SBI', role: 'Secondary' },
];

export const SEED_CARDS: BankCard[] = [
  { id: 'card-icici', bank: 'ICICI Bank', short: 'ICICI', role: 'Primary debit', network: '', last4: '', expiry: '', tone: 'silver' },
  { id: 'card-sbi', bank: 'State Bank of India', short: 'SBI', role: 'Secondary debit', network: '', last4: '', expiry: '', tone: 'navy' },
];

// Fixed monthly split. Rest Assured gets whatever income is left after the others.
export const FIXED_BUDGETS: Record<Exclude<BucketId, 'rest'>, number> = { family: 85000, personal: 5000, biz: 0 };

export const BUCKETS: { id: BucketId; name: string; short: string }[] = [
  { id: 'family', name: 'Family & Utility', short: 'Family' },
  { id: 'personal', name: 'Personal', short: 'Personal' },
  { id: 'biz', name: 'Business & Learning', short: 'Business' },
  { id: 'rest', name: 'Rest Assured', short: 'Reserve' },
];

export const CATS: Record<CatId, { name: string; color: string }> = {
  family: { name: 'Family', color: C.navy },
  emi: { name: 'Fixed & EMI', color: '#6476AE' },
  other: { name: 'Other', color: '#A3AFD0' },
  invest: { name: 'Investment', color: C.up },
  utility: { name: 'Utility', color: '#D0D7E7' },
  salary: { name: 'Salary', color: C.navy },
  business: { name: 'Business', color: '#6476AE' },
  refund: { name: 'Refund', color: '#A3AFD0' },
  opening: { name: 'Brought forward', color: C.steel },
  transfer: { name: 'Transfer', color: C.steel },
};

export const OUT_CATS: CatId[] = ['family', 'emi', 'utility', 'invest', 'other'];
export const IN_CATS: CatId[] = ['salary', 'business', 'refund', 'other'];
