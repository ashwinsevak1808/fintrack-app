export type BucketId = 'family' | 'personal' | 'biz' | 'rest';
export type CatId =
  | 'family' | 'emi' | 'utility' | 'invest' | 'other'
  | 'salary' | 'business' | 'refund' | 'opening' | 'transfer';
export type AccountId = 'icici' | 'sbi';
export type EntryType = 'out' | 'in' | 'transfer' | 'lent';

export interface Tx {
  id: string;
  date: string;
  amount: number;
  dir: 'in' | 'out' | 'transfer';
  cat: CatId;
  bucket?: BucketId;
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

export interface BankCard {
  id: string;
  bank: string;
  short: string;
  role: string;
  network: string;
  last4: string;
  expiry: string;
  tone: 'silver' | 'navy';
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
