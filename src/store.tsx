import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BankCard, Loan, Tx, VaultItem } from './types';
import { SEED_CARDS, SEED_TX } from './data/seed';
import { monthKey } from './lib/format';
import { secureDel, secureSet, vaultKey } from './lib/secure';

const KEY = 'fintrack:v1';

interface Data {
  tx: Tx[];
  loans: Loan[];
  cards: BankCard[];
  vault: VaultItem[];
  bio: boolean;
  dismissed: string[];
}

const SEED: Data = { tx: SEED_TX, loans: [], cards: SEED_CARDS, vault: [], bio: true, dismissed: [] };

interface Store extends Data {
  ready: boolean;
  hidden: boolean;
  month: string;
  setMonth: (m: string) => void;
  toggleHidden: () => void;
  addTx: (t: Tx) => void;
  removeTx: (id: string) => void;
  addLoan: (l: Loan) => void;
  updateLoan: (id: string, patch: Partial<Loan>) => void;
  removeLoan: (id: string) => void;
  updateCard: (id: string, patch: Partial<BankCard>) => void;
  addVault: (item: VaultItem, secret: string) => Promise<void>;
  removeVault: (id: string) => Promise<void>;
  setBio: (on: boolean) => void;
  dismiss: (key: string) => void;
  resetToSheet: () => void;
}

const Ctx = createContext<Store | null>(null);

const latestMonth = (tx: Tx[]) => tx.reduce((m, t) => (monthKey(t.date) > m ? monthKey(t.date) : m), '0000-00');

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(SEED);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [month, setMonth] = useState(latestMonth(SEED_TX));

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = { ...SEED, ...JSON.parse(raw) } as Data;
        setData(saved);
        setMonth(latestMonth(saved.tx));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((fn: (d: Data) => Data) => {
    setData((d) => {
      const next = fn(d);
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<Store>(() => ({
    ...data,
    ready,
    hidden,
    month,
    setMonth,
    toggleHidden: () => setHidden((h) => !h),
    addTx: (t) => update((d) => ({ ...d, tx: [...d.tx, t] })),
    removeTx: (id) => update((d) => ({ ...d, tx: d.tx.filter((t) => t.id !== id) })),
    addLoan: (l) => update((d) => ({ ...d, loans: [...d.loans, l] })),
    updateLoan: (id, patch) => update((d) => ({ ...d, loans: d.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
    removeLoan: (id) => update((d) => ({ ...d, loans: d.loans.filter((l) => l.id !== id) })),
    updateCard: (id, patch) => update((d) => ({ ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
    addVault: async (item, secret) => {
      await secureSet(vaultKey(item.id), secret);
      update((d) => ({ ...d, vault: [...d.vault, item] }));
    },
    removeVault: async (id) => {
      await secureDel(vaultKey(id));
      update((d) => ({ ...d, vault: d.vault.filter((v) => v.id !== id) }));
    },
    setBio: (on) => update((d) => ({ ...d, bio: on })),
    dismiss: (key) => update((d) => ({ ...d, dismissed: [...d.dismissed, key] })),
    resetToSheet: () => { update((d) => ({ ...d, tx: SEED_TX, loans: [], dismissed: [] })); setMonth(latestMonth(SEED_TX)); },
  }), [data, ready, hidden, month, update]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
