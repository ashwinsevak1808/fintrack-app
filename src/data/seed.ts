import { CatId, IdKind, InvestKind, NotifSettings, Profile } from '../types';
import { C } from '../theme';

// A new install starts empty: no entries, accounts, cards or allocations until you add them.

export const DEFAULT_PROFILE: Profile = {
  name: '', dob: '', phone: '', email: '', occupation: '', employer: '', city: '', salaryDay: 1, goalPct: 20,
};

export const DEFAULT_NOTIF: NotifSettings = {
  daily: true, dailyAt: '21:00', monthStart: true, monthEnd: true, salary: true, budget: true, lending: true, cards: true, invest: true, digest: true, bills: true,
};

export const INVEST_KINDS: Record<InvestKind, string> = {
  mf: 'Mutual fund', stock: 'Stocks', fd: 'Fixed deposit', ppf: 'PPF', epf: 'EPF', nps: 'NPS', gold: 'Gold', other: 'Other',
};

export const ID_KINDS: Record<IdKind, string> = { upi: 'UPI ID', wallet: 'Wallet', fastag: 'FASTag', other: 'Other' };

export const CATS: Record<CatId, { name: string; color: string }> = {
  groceries: { name: 'Groceries', color: '#2E7D5B' },
  dining: { name: 'Food & restaurants', color: '#C2552B' },
  fuel: { name: 'Fuel', color: '#8A5A12' },
  utility: { name: 'Bills & utilities', color: '#2490D8' },
  shopping: { name: 'Shopping', color: '#B0367E' },
  travel: { name: 'Travel & cabs', color: '#0F7C8C' },
  health: { name: 'Health', color: '#C23B4A' },
  education: { name: 'Education', color: '#5B4BC4' },
  rent: { name: 'Rent', color: '#6B4E3D' },
  subscriptions: { name: 'Subscriptions', color: '#7B4EEB' },
  entertainment: { name: 'Entertainment', color: '#D0782A' },
  personal: { name: 'Personal care', color: '#9C5AB8' },
  family: { name: 'Family', color: '#3340B0' },
  emi: { name: 'EMI & loans', color: '#4B3FA0' },
  other: { name: 'Other', color: '#8A93A8' },
  invest: { name: 'Investment', color: '#16A06C' },
  interest: { name: 'Interest', color: '#16A06C' },
  salary: { name: 'Salary', color: C.navy },
  business: { name: 'Business', color: '#E89412' },
  refund: { name: 'Refund', color: '#11A394' },
  opening: { name: 'Brought forward', color: C.steel },
  transfer: { name: 'Transfer', color: C.steel },
};

export const OUT_CATS: CatId[] = ['groceries', 'dining', 'fuel', 'utility', 'shopping', 'travel', 'health', 'rent', 'emi', 'subscriptions', 'entertainment', 'education', 'personal', 'family', 'invest', 'other'];
export const IN_CATS: CatId[] = ['salary', 'business', 'refund', 'interest', 'other'];
