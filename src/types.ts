import type { ColorKey } from './theme';

export type CatId =
  | 'family' | 'emi' | 'utility' | 'invest' | 'other'
  | 'salary' | 'business' | 'refund' | 'opening' | 'transfer';
export type AccountId = 'icici' | 'sbi';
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

// Leftover moved out of an allocation when a month is closed.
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
  account: AccountId;
  toAccount?: AccountId;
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
}

export interface VaultItem {
  id: string;
  label: string;
  kind: string;
  username: string;
}

export interface Account {
  id: AccountId;
  name: string;
  role: string;
}
