import { CatId, IdKind, InvestKind, NotifSettings, Profile } from '../types';
import { C } from '../theme';

// A new install starts empty: no entries, accounts, cards or allocations until you add them.

export const DEFAULT_PROFILE: Profile = {
  name: '', dob: '', phone: '', email: '', occupation: '', employer: '', city: '', salaryDay: 1, goalPct: 20,
};

export const DEFAULT_NOTIF: NotifSettings = {
  daily: true, dailyAt: '21:00', monthStart: true, monthEnd: true, salary: true, budget: true, lending: true, cards: true, invest: true, digest: true,
};

export const INVEST_KINDS: Record<InvestKind, string> = {
  mf: 'Mutual fund', stock: 'Stocks', fd: 'Fixed deposit', ppf: 'PPF', epf: 'EPF', nps: 'NPS', gold: 'Gold', other: 'Other',
};

export const ID_KINDS: Record<IdKind, string> = { upi: 'UPI ID', wallet: 'Wallet', fastag: 'FASTag', other: 'Other' };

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
