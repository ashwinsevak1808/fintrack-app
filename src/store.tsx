import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Allocation, BankCard, Loan, Sweep, Tx, VaultItem } from './types';
import { SEED_ALLOCS, SEED_CARDS, SEED_PLANS, SEED_TX } from './data/seed';
import { monthKey, todayISO, uid } from './lib/format';
import { secureDel, secureSet, vaultKey } from './lib/secure';

const KEY = 'fintrack:v2';
const OLD_KEY = 'fintrack:v1';

interface Data {
  tx: Tx[];
  loans: Loan[];
  cards: BankCard[];
  vault: VaultItem[];
  allocs: Allocation[];
  plans: Record<string, Record<string, number>>;
  sweeps: Sweep[];
  closed: string[];
  bio: boolean;
  dismissed: string[];
}

const SEED: Data = {
  tx: SEED_TX, loans: [], cards: SEED_CARDS, vault: [], allocs: SEED_ALLOCS, plans: SEED_PLANS,
  sweeps: [], closed: [], bio: true, dismissed: [],
};

// Version 1 had fixed buckets. Map them onto the matching allocations and keep everything else.
function migrateV1(raw: any): Data {
  const map: Record<string, string> = { family: 'family', personal: 'personal', biz: 'business', rest: 'rest' };
  const tx: Tx[] = (raw.tx ?? []).map(({ bucket, ...t }: any) => ({ ...t, alloc: bucket ? map[bucket] : undefined }));
  const cards: BankCard[] = (raw.cards ?? SEED_CARDS).map((c: any) => ({
    id: c.id, bank: c.bank, kind: 'Debit', network: c.network ?? '', last4: c.last4 ?? '', expiry: c.expiry ?? '', holder: '',
    theme: c.tone === 'navy' ? 'sky' : c.tone === 'silver' ? 'black' : c.theme ?? 'navy',
  }));
  return { ...SEED, tx, cards, loans: raw.loans ?? [], vault: raw.vault ?? [], bio: raw.bio ?? true, dismissed: raw.dismissed ?? [] };
}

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
  saveCard: (c: BankCard) => void;
  removeCard: (id: string) => void;
  saveAlloc: (a: Allocation) => void;
  archiveAlloc: (id: string) => void;
  setPlan: (month: string, plan: Record<string, number>) => void;
  closeMonth: (month: string, moves: { from: string; to: string; amount: number }[]) => void;
  reopenMonth: (month: string) => void;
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
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        let saved: Data | null = raw ? { ...SEED, ...JSON.parse(raw) } : null;
        if (!saved) {
          const old = await AsyncStorage.getItem(OLD_KEY);
          if (old) {
            saved = migrateV1(JSON.parse(old));
            await AsyncStorage.setItem(KEY, JSON.stringify(saved));
          }
        }
        if (saved) { setData(saved); setMonth(latestMonth(saved.tx)); }
      } catch {}
      setReady(true);
    })();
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
    saveCard: (c) => update((d) => ({ ...d, cards: d.cards.some((x) => x.id === c.id) ? d.cards.map((x) => (x.id === c.id ? c : x)) : [...d.cards, c] })),
    removeCard: (id) => update((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) })),
    saveAlloc: (a) => update((d) => ({ ...d, allocs: d.allocs.some((x) => x.id === a.id) ? d.allocs.map((x) => (x.id === a.id ? a : x)) : [...d.allocs, a] })),
    archiveAlloc: (id) => update((d) => ({ ...d, allocs: d.allocs.map((a) => (a.id === id ? { ...a, archived: monthKey(todayISO()) } : a)) })),
    setPlan: (m, plan) => update((d) => ({ ...d, plans: { ...d.plans, [m]: plan } })),
    closeMonth: (m, moves) => update((d) => ({
      ...d,
      sweeps: [...d.sweeps.filter((s) => s.month !== m), ...moves.filter((x) => x.amount > 0).map((x) => ({ id: uid(), month: m, ...x }))],
      closed: [...d.closed.filter((c) => c !== m), m],
    })),
    reopenMonth: (m) => update((d) => ({ ...d, sweeps: d.sweeps.filter((s) => s.month !== m), closed: d.closed.filter((c) => c !== m) })),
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
    resetToSheet: () => {
      update((d) => ({ ...d, tx: SEED_TX, loans: [], allocs: SEED_ALLOCS, plans: SEED_PLANS, sweeps: [], closed: [], dismissed: [] }));
      setMonth(latestMonth(SEED_TX));
    },
  }), [data, ready, hidden, month, update]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
