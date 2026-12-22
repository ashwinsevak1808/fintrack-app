import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowDownWideNarrow, Pencil, Receipt, Search, Trash2 } from 'lucide-react-native';
import { CatId, Tx } from '../types';
import { CATS, IN_CATS, OUT_CATS } from '../data/seed';
import { C, F, shadow } from '../theme';
import { byDateDesc } from '../lib/calc';
import { fmtDay, fyLabel, fyStartYear, addMonths, monthKey, monthLabel, relDay } from '../lib/format';
import { useStore } from '../store';
import { Amt, Button, Chip, Divider, Empty, Field, FilterBtn, IconBtn, Label, Sheet, T, TitleBar, UnderlineTabs, useRupees } from '../ui/kit';
import { CAT_ICON, TxRow } from '../ui/parts';

type Tab = 'all' | 'out' | 'in' | 'transfer';
type Period = 'month' | '3m' | 'fy' | 'all';
type Sort = 'new' | 'old' | 'high' | 'low';
interface Filters { period: Period; allocs: string[]; accounts: string[]; cats: CatId[]; min: string; max: string; sort: Sort }
const NONE: Filters = { period: 'month', allocs: [], accounts: [], cats: [], min: '', max: '', sort: 'new' };
const SORTS: [Sort, string][] = [['new', 'Newest'], ['old', 'Oldest'], ['high', 'Highest'], ['low', 'Lowest']];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ActivityScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const [tab, setTab] = useState<Tab>('all');
  const [f, setF] = useState<Filters>(NONE);
  const [draft, setDraft] = useState<Filters>(NONE);
  const [sheet, setSheet] = useState(false);
  const [q, setQ] = useState<string>('');
  const [open, setOpen] = useState<Tx | null>(null);
  const [confirm, setConfirm] = useState(false);

  // Links from other screens: open an entry, search text, sort, or an allocation.
  useEffect(() => {
    const p = route.params ?? {};
    if (p.focus) { const t = s.tx.find((x) => x.id === p.focus); if (t) { setOpen(t); setF((x) => ({ ...x, period: monthKey(t.date) === s.month ? x.period : 'all' })); } }
    if (p.q) { setQ(p.q); setF((x) => ({ ...x, period: 'all' })); }
    if (p.sort) setF((x) => ({ ...x, sort: p.sort }));
    if (p.alloc) setF((x) => ({ ...x, allocs: [p.alloc] }));
    if (Object.keys(p).length) navigation.setParams({ focus: undefined, q: undefined, sort: undefined, alloc: undefined });
  }, [route.params]);

  const inPeriod = (t: Tx, p: Period) => {
    const mk = monthKey(t.date);
    if (p === 'month') return mk === s.month;
    if (p === '3m') return mk <= s.month && mk > addMonths(s.month, -3);
    if (p === 'fy') return fyStartYear(t.date) === fyStartYear(s.month + '-01');
    return true;
  };

  const base = useMemo(() => s.tx.filter((t) => {
    if (!inPeriod(t, f.period)) return false;
    if (f.allocs.length && !f.allocs.includes(t.alloc ?? '')) return false;
    if (f.accounts.length && !f.accounts.includes(t.account) && !f.accounts.includes(t.toAccount ?? '')) return false;
    if (f.cats.length && !f.cats.includes(t.cat)) return false;
    if (f.min && t.amount < Number(f.min)) return false;
    if (f.max && t.amount > Number(f.max)) return false;
    if (q) { const k = q.toLowerCase(); if (![t.title, t.note, t.person].some((x) => x?.toLowerCase().includes(k))) return false; }
    return true;
  }), [s.tx, f, q, s.month]);

  const counts = { all: base.length, out: base.filter((t) => t.dir === 'out').length, in: base.filter((t) => t.dir === 'in').length, transfer: base.filter((t) => t.dir === 'transfer').length };
  const list = base.filter((t) => tab === 'all' || t.dir === tab);
  const tin = list.filter((t) => t.dir === 'in').reduce((x, t) => x + t.amount, 0);
  const tout = list.filter((t) => t.dir === 'out').reduce((x, t) => x + t.amount, 0);

  const sections = useMemo(() => {
    if (f.sort === 'high' || f.sort === 'low') {
      const sorted = [...list].sort((a, b) => (f.sort === 'high' ? b.amount - a.amount : a.amount - b.amount));
      return sorted.length ? [{ title: f.sort === 'high' ? 'Largest first' : 'Smallest first', net: 0, data: sorted }] : [];
    }
    const sorted = [...list].sort(byDateDesc);
    if (f.sort === 'old') sorted.reverse();
    const out: { title: string; net: number; data: Tx[] }[] = [];
    for (const t of sorted) {
      const last = out[out.length - 1];
      const d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10));
      const title = `${relDay(t.date).includes('day') ? relDay(t.date) : fmtDay(t.date)} · ${WEEK[d.getDay()]}`;
      const delta = t.dir === 'in' ? t.amount : t.dir === 'out' ? -t.amount : 0;
      if (last && last.title === title) { last.data.push(t); last.net += delta; } else out.push({ title, net: delta, data: [t] });
    }
    return out;
  }, [list, f.sort]);

  const activeCount = (f.period !== 'month' ? 1 : 0) + f.allocs.length + f.accounts.length + f.cats.length + (f.min || f.max ? 1 : 0) + (f.sort !== 'new' ? 1 : 0);
  const periodLabel: Record<Period, string> = { month: monthLabel(s.month), '3m': '3 months', fy: fyLabel(fyStartYear(s.month + '-01')), all: 'All time' };
  const acc = (id?: string) => s.accounts.find((a) => a.id === id)?.name ?? '';
  const allocName = (id?: string) => s.allocs.find((a) => a.id === id)?.name ?? '';
  const cats = [...new Set([...OUT_CATS, ...IN_CATS, 'transfer' as CatId])];

  const header = (
    <View>
      <TitleBar title="Activity" sub={periodLabel[f.period]} right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn Icon={Search} label="Search" onPress={() => navigation.navigate('Search')} />
          <FilterBtn count={activeCount} onPress={() => { setDraft(f); setSheet(true); }} />
        </View>
      } />
      <UnderlineTabs value={tab} onChange={setTab} style={{ marginTop: 4 }}
        items={[['all', 'All', counts.all], ['out', 'Spent', counts.out], ['in', 'Received', counts.in], ['transfer', 'Moves', counts.transfer]]} />
      {(activeCount > 0 || q) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {q ? <Chip label={`“${q}”`} on onRemove={() => setQ('')} /> : null}
          {f.period !== 'month' && <Chip label={periodLabel[f.period]} on onRemove={() => setF({ ...f, period: 'month' })} />}
          {f.allocs.map((id) => <Chip key={id} label={allocName(id)} on onRemove={() => setF({ ...f, allocs: f.allocs.filter((x) => x !== id) })} />)}
          {f.accounts.map((id) => <Chip key={id} label={acc(id)} on onRemove={() => setF({ ...f, accounts: f.accounts.filter((x) => x !== id) })} />)}
          {f.cats.map((c) => <Chip key={c} label={CATS[c].name} on onRemove={() => setF({ ...f, cats: f.cats.filter((x) => x !== c) })} />)}
          {(f.min || f.max) && <Chip label={`₹${f.min || '0'} – ${f.max ? '₹' + f.max : 'any'}`} on onRemove={() => setF({ ...f, min: '', max: '' })} />}
          {f.sort !== 'new' && <Chip label={SORTS.find(([k]) => k === f.sort)![1]} on onRemove={() => setF({ ...f, sort: 'new' })} />}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 2 }}>
        <View style={{ flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 16, padding: 12, ...shadow }}>
          <T v="caption">Received</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 15.5, color: C.up, marginTop: 2 }}>+{rs(tin)}</Amt>
        </View>
        <View style={{ flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 16, padding: 12, ...shadow }}>
          <T v="caption">Spent</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 15.5, color: C.ink, marginTop: 2 }}>−{rs(tout)}</Amt>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        ListHeaderComponent={header}
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 6 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.ink2 }}>{section.title}</Text>
            {section.net ? <Amt style={{ fontFamily: F.semi, fontSize: 12, color: section.net > 0 ? C.up : C.ink3 }}>{section.net > 0 ? '+' : '−'}{rs(Math.abs(section.net))}</Amt> : null}
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View style={{ backgroundColor: C.surface, paddingHorizontal: 14, borderColor: C.border, borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: index === 0 ? 1 : 0, borderBottomWidth: index === section.data.length - 1 ? 1 : 0,
            borderTopLeftRadius: index === 0 ? 20 : 0, borderTopRightRadius: index === 0 ? 20 : 0,
            borderBottomLeftRadius: index === section.data.length - 1 ? 20 : 0, borderBottomRightRadius: index === section.data.length - 1 ? 20 : 0 }}>
            {index > 0 && <Divider inset={52} />}
            <TxRow t={item} onPress={() => setOpen(item)} />
          </View>
        )}
        ListEmptyComponent={<View style={{ marginTop: 20, backgroundColor: C.surface, borderRadius: 20, ...shadow }}>
          <Empty Icon={Receipt} title="No entries match" sub="Change the filters or pick another month." action={activeCount || q ? 'Clear filters' : 'Add an entry'}
            onAction={() => { if (activeCount || q) { setF(NONE); setQ(''); } else navigation.navigate('Add'); }} />
        </View>}
      />

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Filters" sub={`${base.length} entries match now`}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Reset" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setDraft(NONE)} />
            <Button title="Show results" size="md" style={{ flex: 2 }} onPress={() => { setF(draft); setSheet(false); }} />
          </View>
        }>
        <Label>Period</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(periodLabel) as Period[]).map((p) => <Chip key={p} label={periodLabel[p]} on={draft.period === p} onPress={() => setDraft({ ...draft, period: p })} />)}
        </View>
        <Label style={{ marginTop: 18 }}>Sort by</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SORTS.map(([k, l]) => <Chip key={k} label={l} Icon={k === draft.sort ? ArrowDownWideNarrow : undefined} on={draft.sort === k} onPress={() => setDraft({ ...draft, sort: k })} />)}
        </View>
        <Label style={{ marginTop: 18 }}>Allocation</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {s.allocs.map((a) => <Chip key={a.id} label={a.name} on={draft.allocs.includes(a.id)} onPress={() => setDraft({ ...draft, allocs: toggle(draft.allocs, a.id) })} />)}
        </View>
        <Label style={{ marginTop: 18 }}>Bank account</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {s.accounts.map((a) => <Chip key={a.id} label={a.name} on={draft.accounts.includes(a.id)} onPress={() => setDraft({ ...draft, accounts: toggle(draft.accounts, a.id) })} />)}
        </View>
        <Label style={{ marginTop: 18 }}>Category</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {cats.map((c) => <Chip key={c} label={CATS[c].name} Icon={draft.cats.includes(c) ? undefined : CAT_ICON[c]} on={draft.cats.includes(c)} onPress={() => setDraft({ ...draft, cats: toggle(draft.cats, c) })} />)}
        </View>
        <Label style={{ marginTop: 18 }}>Amount</Label>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1 }}><Field label="From" prefix="₹" value={draft.min} numeric placeholder="0" onChangeText={(v) => setDraft({ ...draft, min: v.replace(/\D/g, '') })} /></View>
          <View style={{ flex: 1 }}><Field label="To" prefix="₹" value={draft.max} numeric placeholder="Any" onChangeText={(v) => setDraft({ ...draft, max: v.replace(/\D/g, '') })} /></View>
        </View>
      </Sheet>

      <Sheet visible={!!open} onClose={() => { setOpen(null); setConfirm(false); }}>
        {open && (
          <>
            <T v="caption">{open.dir === 'in' ? 'Received' : open.dir === 'transfer' ? 'Moved' : 'Spent'}</T>
            <Text style={{ fontFamily: F.bold, fontSize: 30, letterSpacing: -0.8, color: open.dir === 'in' ? C.up : C.ink, marginTop: 2 }}>
              {open.dir === 'in' ? '+' : open.dir === 'out' ? '−' : ''}{rs(open.amount)}
            </Text>
            <T v="h2" style={{ marginTop: 4 }}>{open.title}</T>
            <View style={{ marginTop: 14, backgroundColor: C.bg, borderRadius: 16, paddingHorizontal: 14 }}>
              {([
                ['Date', relDay(open.date)],
                ['Allocation', allocName(open.alloc)],
                ['Category', CATS[open.cat].name],
                [open.dir === 'in' ? 'Into' : 'From', acc(open.account)],
                ['To', acc(open.toAccount)],
                ['Person', open.person ?? ''],
                ['Note', open.note ?? ''],
              ] as [string, string][]).filter(([, v]) => v).map(([k, v], i) => (
                <View key={k}>
                  {i > 0 && <Divider />}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 11 }}>
                    <T v="label">{k}</T>
                    <T v="title" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
                  </View>
                </View>
              ))}
            </View>
            {confirm ? (
              <View style={{ marginTop: 16 }}>
                <T v="label">Delete this entry? Balances and allocations update straight away.</T>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                  <Button title="Keep" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setConfirm(false)} />
                  <Button title="Delete" size="md" color={C.down} style={{ flex: 1 }} onPress={() => { s.removeTx(open.id); setOpen(null); setConfirm(false); }} />
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }} onPress={() => setConfirm(true)} />
                <Button title="Edit" size="md" Icon={Pencil} style={{ flex: 1 }} onPress={() => { const id = open.id; setOpen(null); navigation.navigate('Add', { id }); }} />
              </View>
            )}
          </>
        )}
      </Sheet>
    </SafeAreaView>
  );
}
