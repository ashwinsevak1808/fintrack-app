import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Allocation, BankAccount, BankCard, Bill, ContactFolder, PersonMeta, Investment, Loan, NotifSettings, PayId, Profile, Sweep, Tx, VaultItem, WatchItem } from './types';
import { DEFAULT_NOTIF, DEFAULT_PROFILE } from './data/seed';
import { monthKey, nextDue, todayISO, uid } from './lib/format';
import { secureDel, secureSet, vaultKey } from './lib/secure';

// Contacts settings, kept on this phone only (never in the Sheet backup): your Google account, accounts to hide,
// and each folder's colour and icon (keyed by its lower-case path).
export interface ContactPrefs { main?: string; hidden?: string[]; folders?: Record<string, { color?: string; icon?: string }>; recent?: string[] }

const KEY = 'fintrack:v2';
const OLD_KEY = 'fintrack:v1';

export interface Data {
  tx: Tx[];
  loans: Loan[];
  cards: BankCard[];
  vault: VaultItem[];
  allocs: Allocation[];
  plans: Record<string, Record<string, number>>;
  sweeps: Sweep[];
  closed: string[];
  months: string[];                                   // months you started a record for
  accounts: BankAccount[];
  openings: Record<string, Record<string, number>>;   // month -> account -> opening you set by hand
  ids: PayId[];
  investments: Investment[];
  profile: Profile;
  notif: NotifSettings;
  recent: string[];                                   // recent searches
  bio: boolean;
  dismissed: string[];
  seen?: string[];
  bills?: Bill[];
  folders?: ContactFolder[];
  people?: Record<string, PersonMeta>;            // contact lookup key -> folders and note
  contactPrefs?: ContactPrefs; // your Google account (the only one FinTrack changes) and accounts to hide; this phone only
  watch?: WatchItem[];                                // stocks and funds you follow                                    // SMS / statement lines already imported, so they never come in twice
}

const thisMonth = () => monthKey(todayISO());

// Everything a new install (or a cleared one) starts with: nothing but this month's empty record.
const EMPTY = (): Data => ({
  tx: [], loans: [], cards: [], vault: [], allocs: [], plans: {},
  sweeps: [], closed: [], months: [thisMonth()], accounts: [], openings: {}, ids: [], investments: [],
  profile: DEFAULT_PROFILE, notif: DEFAULT_NOTIF, recent: [], bio: true, dismissed: [],
});
const SEED = EMPTY();

// Version 1 had fixed buckets. Map them onto the matching allocations and keep everything else.
function migrateV1(raw: any): Data {
  const map: Record<string, string> = { family: 'family', personal: 'personal', biz: 'business', rest: 'rest' };
  const tx: Tx[] = (raw.tx ?? []).map(({ bucket, ...t }: any) => ({ ...t, alloc: bucket ? map[bucket] : undefined }));
  const cards: BankCard[] = (raw.cards ?? []).map((c: any) => ({
    id: c.id, bank: c.bank, kind: 'Debit', network: c.network ?? '', last4: c.last4 ?? '', expiry: c.expiry ?? '', holder: '',
    theme: c.tone === 'navy' ? 'sky' : c.tone === 'silver' ? 'black' : c.theme ?? 'navy',
  }));
  return { ...SEED, tx, cards, loans: raw.loans ?? [], vault: raw.vault ?? [], bio: raw.bio ?? true, dismissed: raw.dismissed ?? [] };
}

// Older saves have no month records: treat every month that has entries or a plan as started.
function fill(saved: any): Data {
  const d: Data = { ...SEED, ...saved, profile: { ...DEFAULT_PROFILE, ...saved.profile }, notif: { ...DEFAULT_NOTIF, ...saved.notif } };
  if (!saved.months) d.months = [...new Set([...d.tx.map((t) => monthKey(t.date)), ...Object.keys(d.plans)])].sort();
  if (!d.months.length) d.months = [thisMonth()];
  return d;
}

const latest = (months: string[]) => [...months].sort().pop() ?? monthKey(todayISO());

export interface StartPlan {
  month: string;                                    // the month being started
  from: string | null;                              // the record it carries from
  moves: { from: string; to: string; amount: number }[]; // leftovers moved at the end of `from`
  openings: Record<string, number>;                 // only accounts whose balance you corrected
}

interface Store extends Data {
  ready: boolean;
  hidden: boolean;
  month: string;
  setMonth: (m: string) => void;
  toggleHidden: () => void;
  addTx: (t: Tx) => void;
  updateTx: (t: Tx) => void;
  removeTx: (id: string) => void;
  removeTxs: (ids: string[]) => void;
  patchTxs: (ids: string[], patch: Partial<Tx>) => void;
  importTxs: (list: Tx[], seen: string[]) => void;
  addLoan: (l: Loan) => void;
  updateLoan: (id: string, patch: Partial<Loan>) => void;
  removeLoan: (id: string) => void;
  saveBill: (b: Bill) => void;
  saveFolder: (f: ContactFolder) => void;
  removeFolder: (id: string) => void;
  setFolder: (keys: string[], folder: string, on: boolean) => void;
  setContactPrefs: (p: ContactPrefs) => void;
  setPersonNote: (key: string, note: string) => void;
  setPersonInfo: (key: string, info: { relation?: string; role?: string }) => void;
  removeBill: (id: string) => void;
  payBill: (b: Bill, tx: Tx) => void;
  saveCard: (c: BankCard) => void;
  removeCard: (id: string) => void;
  saveAlloc: (a: Allocation) => void;
  archiveAlloc: (id: string) => void;
  setPlan: (month: string, plan: Record<string, number>) => void;
  closeMonth: (month: string, moves: { from: string; to: string; amount: number }[]) => void;
  reopenMonth: (month: string) => void;
  startMonth: (p: StartPlan) => void;
  addRecord: (month: string) => void;
  saveAccount: (a: BankAccount) => void;
  archiveAccount: (id: string) => void;
  setOpening: (month: string, accId: string, amount: number | null) => void;
  saveId: (p: PayId) => void;
  removeId: (id: string) => void;
  saveInvest: (i: Investment) => void;
  removeInvest: (id: string) => void;
  toggleWatch: (w: WatchItem) => void;
  setProfile: (p: Profile) => void;
  setNotif: (n: NotifSettings) => void;
  pushRecent: (q: string) => void;
  clearRecent: () => void;
  addVault: (item: VaultItem, secret: string) => Promise<void>;
  removeVault: (id: string) => Promise<void>;
  setBio: (on: boolean) => void;
  dismiss: (key: string) => void;
  removeAlloc: (id: string) => void;
  removeAccount: (id: string) => void;
  snapshot: () => Data;
  restore: (d: Data) => void;
  clearAll: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(SEED);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [month, setMonth] = useState(thisMonth());

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        let saved: Data | null = raw ? fill(JSON.parse(raw)) : null;
        if (!saved) {
          const old = await AsyncStorage.getItem(OLD_KEY);
          if (old) {
            saved = fill(migrateV1(JSON.parse(old)));
            await AsyncStorage.setItem(KEY, JSON.stringify(saved));
          }
        }
        if (saved) { setData(saved); setMonth(latest(saved.months)); }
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

  // Adding an entry dated in a month with no record starts that record, so it shows up in the filter.
  const withRecord = (d: Data, date: string) => {
    const m = monthKey(date);
    return d.months.includes(m) ? d.months : [...d.months, m].sort();
  };

  const value = useMemo<Store>(() => ({
    ...data,
    ready,
    hidden,
    month,
    setMonth,
    toggleHidden: () => setHidden((h) => !h),
    addTx: (t) => update((d) => ({ ...d, tx: [...d.tx, t], months: withRecord(d, t.date) })),
    updateTx: (t) => update((d) => ({ ...d, tx: d.tx.map((x) => (x.id === t.id ? t : x)), months: withRecord(d, t.date) })),
    removeTx: (id) => update((d) => ({ ...d, tx: d.tx.filter((t) => t.id !== id) })),
    removeTxs: (ids) => { const k = new Set(ids); update((d) => ({ ...d, tx: d.tx.filter((t) => !k.has(t.id)) })); },
    // Same change to many entries: move to an account or card, set an allocation, mark card spends paid.
    patchTxs: (ids, patch) => {
      const k = new Set(ids);
      update((d) => ({ ...d, tx: d.tx.map((t) => {
        if (!k.has(t.id)) return t;
        const n: Tx = { ...t, ...patch };
        if ('card' in patch && !patch.card) { delete n.card; delete n.paid; }
        if ('paid' in patch && !patch.paid) delete n.paid;
        if ('alloc' in patch && !patch.alloc) delete n.alloc;
        if (n.dir !== 'out') { delete n.alloc; delete n.card; delete n.paid; }
        return n;
      }) }));
    },
    importTxs: (list, seen) => update((d) => {
      const have = new Set(d.tx.map((t) => t.id));
      const fresh = list.filter((t) => !have.has(t.id));
      const months = [...new Set([...d.months, ...fresh.map((t) => t.date.slice(0, 7))])].sort();
      return { ...d, tx: [...d.tx, ...fresh], months, seen: [...new Set([...(d.seen ?? []), ...seen])].slice(-5000) };
    }),
    addLoan: (l) => update((d) => ({ ...d, loans: [...d.loans, l] })),
    updateLoan: (id, patch) => update((d) => ({ ...d, loans: d.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
    removeLoan: (id) => update((d) => ({ ...d, loans: d.loans.filter((l) => l.id !== id) })),
    saveBill: (b) => update((d) => ({ ...d, bills: upsert(d.bills ?? [], b) })),
    saveFolder: (f) => update((d) => ({ ...d, folders: upsert(d.folders ?? [], f) })),
    removeFolder: (id) => update((d) => ({
      ...d, folders: (d.folders ?? []).filter((f) => f.id !== id),
      people: Object.fromEntries(Object.entries(d.people ?? {}).map(([k, m]) => [k, { ...m, folders: m.folders.filter((x) => x !== id) }])),
    })),
    setFolder: (keys, folder, on) => update((d) => {
      const people = { ...(d.people ?? {}) };
      for (const k of keys) {
        const m = people[k] ?? { folders: [] };
        const folders = on ? [...new Set([...m.folders, folder])] : m.folders.filter((x) => x !== folder);
        people[k] = { ...m, folders };
      }
      return { ...d, people };
    }),
    setContactPrefs: (p) => update((d) => ({ ...d, contactPrefs: { ...(d.contactPrefs ?? {}), ...p } })),
    setPersonInfo: (key, info) => update((d) => {
      const m = (d.people ?? {})[key] ?? { folders: [] };
      const clean = (v?: string) => (v ?? '').trim() || undefined;
      return { ...d, people: { ...(d.people ?? {}), [key]: { ...m, ...('relation' in info ? { relation: clean(info.relation) } : {}), ...('role' in info ? { role: clean(info.role) } : {}) } } };
    }),
    setPersonNote: (key, note) => update((d) => ({ ...d, people: { ...(d.people ?? {}), [key]: { ...((d.people ?? {})[key] ?? { folders: [] }), note: note.trim() || undefined } } })),
    removeBill: (id) => update((d) => ({ ...d, bills: (d.bills ?? []).filter((b) => b.id !== id) })),
    payBill: (b, t) => update((d) => ({ ...d, tx: [t, ...d.tx], bills: upsert(d.bills ?? [], { ...b, next: nextDue(b.next, b.every) }) })),
    saveCard: (c) => update((d) => ({ ...d, cards: upsert(d.cards, c) })),
    removeCard: (id) => update((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id), tx: d.tx.map((t) => { if (t.card !== id) return t; const { card, paid, ...rest } = t; return rest; }) })),
    saveAlloc: (a) => update((d) => ({ ...d, allocs: upsert(d.allocs, a) })),
    archiveAlloc: (id) => update((d) => ({ ...d, allocs: d.allocs.map((a) => (a.id === id ? { ...a, archived: monthKey(todayISO()) } : a)) })),
    setPlan: (m, plan) => update((d) => ({ ...d, plans: { ...d.plans, [m]: plan } })),
    closeMonth: (m, moves) => update((d) => ({
      ...d,
      sweeps: [...d.sweeps.filter((s) => s.month !== m), ...moves.filter((x) => x.amount > 0).map((x) => ({ id: uid(), month: m, ...x }))],
      closed: [...d.closed.filter((c) => c !== m), m],
    })),
    reopenMonth: (m) => update((d) => ({ ...d, sweeps: d.sweeps.filter((s) => s.month !== m), closed: d.closed.filter((c) => c !== m) })),
    startMonth: (p) => {
      update((d) => {
        let next = { ...d, months: d.months.includes(p.month) ? d.months : [...d.months, p.month].sort() };
        if (p.from) {
          const moves = p.moves.filter((x) => x.amount > 0 && x.to);
          next = {
            ...next,
            sweeps: [...next.sweeps.filter((s) => s.month !== p.from), ...moves.map((x) => ({ id: uid(), month: p.from!, ...x }))],
            closed: [...next.closed.filter((c) => c !== p.from), p.from],
          };
        }
        if (Object.keys(p.openings).length) next = { ...next, openings: { ...next.openings, [p.month]: { ...next.openings[p.month], ...p.openings } } };
        return next;
      });
      setMonth(p.month);
    },
    addRecord: (m) => { update((d) => ({ ...d, months: d.months.includes(m) ? d.months : [...d.months, m].sort() })); setMonth(m); },
    saveAccount: (a) => update((d) => ({ ...d, accounts: upsert(d.accounts, a) })),
    archiveAccount: (id) => update((d) => ({ ...d, accounts: d.accounts.map((a) => (a.id === id ? { ...a, archived: true } : a)) })),
    setOpening: (m, accId, amount) => update((d) => {
      const row = { ...d.openings[m] };
      if (amount === null) delete row[accId]; else row[accId] = amount;
      return { ...d, openings: { ...d.openings, [m]: row } };
    }),
    saveId: (p) => update((d) => ({ ...d, ids: upsert(d.ids, p) })),
    removeId: (id) => update((d) => ({ ...d, ids: d.ids.filter((x) => x.id !== id) })),
    saveInvest: (i) => update((d) => ({ ...d, investments: upsert(d.investments, i) })),
    removeInvest: (id) => update((d) => ({ ...d, investments: d.investments.filter((x) => x.id !== id) })),
    toggleWatch: (w) => update((d) => { const l = d.watch ?? []; return { ...d, watch: l.some((x) => x.id === w.id) ? l.filter((x) => x.id !== w.id) : [...l, w] }; }),
    setProfile: (p) => update((d) => ({ ...d, profile: p })),
    setNotif: (n) => update((d) => ({ ...d, notif: n })),
    pushRecent: (q) => update((d) => ({ ...d, recent: [q, ...d.recent.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 6) })),
    clearRecent: () => update((d) => ({ ...d, recent: [] })),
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
    removeAlloc: (id) => update((d) => {
      // Entries stay in Activity; they just stop belonging to the allocation.
      const plans: Data['plans'] = {};
      for (const [m, p] of Object.entries(d.plans)) { const { [id]: _, ...rest } = p; plans[m] = rest; }
      return {
        ...d, plans, allocs: d.allocs.filter((a) => a.id !== id),
        tx: d.tx.map((t) => (t.alloc === id ? { ...t, alloc: undefined } : t)),
        sweeps: d.sweeps.filter((x) => x.from !== id && x.to !== id),
      };
    }),
    removeAccount: (id) => update((d) => ({
      ...d, accounts: d.accounts.filter((a) => a.id !== id), tx: d.tx.filter((t) => t.account !== id && t.toAccount !== id),
      ids: d.ids.map((x) => (x.account === id ? { ...x, account: undefined } : x)),
    })),
    snapshot: () => data,
    restore: (snap) => update(() => snap),
    clearAll: async () => {
      await Promise.all(data.vault.map((v) => secureDel(vaultKey(v.id)).catch(() => {})));
      update((d) => ({ ...EMPTY(), profile: d.profile, notif: d.notif, bio: d.bio }));
      setMonth(thisMonth());
    },
  }), [data, ready, hidden, month, update]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
