import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowDownWideNarrow, ArrowLeftRight, CalendarDays, CheckCheck, FileText, Landmark, ListChecks, Pencil, Receipt, Search, Tag, Trash2, User, X } from 'lucide-react-native';
import { CatId, Tx } from '../types';
import { CATS, IN_CATS, OUT_CATS } from '../data/seed';
import { C, F, NAVY, shadow } from '../theme';
import { byDateDesc } from '../lib/calc';
import { fmtDay, fyLabel, fyStartYear, addMonths, monthKey, monthLabel, relDay } from '../lib/format';
import { useStore } from '../store';
import { Amt, Button, Chip, Divider, Empty, Field, FilterBtn, IconBtn, IconCircle, Label, Sheet, T, TitleBar, UnderlineTabs, useRupees } from '../ui/kit';
import { BankMark, Glow } from '../ui/brand';
import { ConfirmSheet, DetailRow, SwipeRow, useUndo } from '../ui/ds';
import { CAT_ICON, MonthFilter, TxRow } from '../ui/parts';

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
  const { undoable, node: undoBar } = useUndo();
  // Select mode: long-press a row, or the tick button, then pick rows / all in view / the whole month.
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [ask, setAsk] = useState<{ ids: string[]; title: string; sub: string } | null>(null);
  const pickRow = (id: string) => setSel((cur) => { const n = new Set(cur ?? []); n.has(id) ? n.delete(id) : n.add(id); return n; });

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

  const monthIds = s.tx.filter((t) => monthKey(t.date) === s.month).map((t) => t.id);
  const allInView = sel !== null && list.length > 0 && list.every((t) => sel.has(t.id));
  const delSelected = () => {
    if (!sel?.size) return;
    const ids = [...sel];
    setAsk({ ids, title: `Delete ${ids.length} ${ids.length === 1 ? 'entry' : 'entries'}?`, sub: 'Balances and allocations update right away. You can undo for a few seconds.' });
  };
  const delMonth = () => monthIds.length && setAsk({ ids: monthIds, title: `Delete all of ${monthLabel(s.month)}?`, sub: `All ${monthIds.length} entries in ${monthLabel(s.month)} go, in every bank. The month itself stays, so you can add to it again.` });

  const selectBar = sel !== null && (
    <View>
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBtn Icon={X} label="Stop selecting" onPress={() => setSel(null)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.ink, letterSpacing: -0.4 }}>{sel.size} selected</Text>
          <T v="caption" numberOfLines={1}>{sel.size ? `${rs(list.filter((t) => sel.has(t.id)).reduce((x, t) => x + t.amount, 0))} in total` : 'Tap entries to pick them'}</T>
        </View>
        <IconBtn Icon={Trash2} label="Delete selected" onPress={delSelected} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
        <Chip label={allInView ? 'Clear all' : `Select all ${list.length}`} Icon={CheckCheck} on={allInView} onPress={() => setSel(allInView ? new Set() : new Set(list.map((t) => t.id)))} />
        {monthIds.length > 0 && <Chip label={`Delete all of ${monthLabel(s.month)}`} Icon={CalendarDays} onPress={delMonth} />}
      </View>
    </View>
  );

  const header = sel !== null ? <View>{selectBar}</View> : (
    <View>
      <TitleBar title="Activity" sub={periodLabel[f.period]} right={
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <MonthFilter short onStart={(m) => navigation.navigate('StartMonth', { month: m })} />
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
        <View style={{ flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 14, padding: 12, ...shadow }}>
          <T v="caption">Received</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 15.5, color: C.up, marginTop: 2 }}>+{rs(tin)}</Amt>
        </View>
        <View style={{ flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 14, padding: 12, ...shadow }}>
          <T v="caption">Spent</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 15.5, color: C.ink, marginTop: 2 }}>−{rs(tout)}</Amt>
        </View>
        <Pressable onPress={() => setSel(new Set())} accessibilityRole="button" accessibilityLabel="Select entries"
          style={({ pressed }) => ({ width: 56, borderRadius: 14, backgroundColor: pressed ? C.mist : C.surface, alignItems: 'center', justifyContent: 'center', gap: 3 })}>
          <ListChecks size={18} color={C.navy} strokeWidth={2.3} />
          <Text style={{ fontFamily: F.bold, fontSize: 10.5, color: C.navy }}>Select</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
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
        renderItem={({ item, index, section }) => {
          const first = index === 0, last = index === section.data.length - 1;
          return (
            <View style={{ backgroundColor: C.surface, overflow: 'hidden',
              borderTopLeftRadius: first ? 14 : 0, borderTopRightRadius: first ? 14 : 0, borderBottomLeftRadius: last ? 14 : 0, borderBottomRightRadius: last ? 14 : 0 }}>
              {!first && <Divider inset={66} />}
              <SwipeRow disabled={sel !== null} onDelete={() => undoable(`Deleted “${item.title}”`, () => s.removeTx(item.id))}>
                <View style={{ paddingHorizontal: 14, backgroundColor: sel?.has(item.id) ? '#EEF1F9' : undefined }}>
                  <TxRow t={item} selected={sel ? sel.has(item.id) : undefined}
                    onPress={() => (sel ? pickRow(item.id) : setOpen(item))}
                    onLongPress={() => { if (!sel) { setSel(new Set([item.id])); } }} />
                </View>
              </SwipeRow>
            </View>
          );
        }}
        ListEmptyComponent={<View style={{ marginTop: 20, backgroundColor: C.surface, borderRadius: 14, ...shadow }}>
          <Empty Icon={Receipt} title={activeCount || q ? 'No entries match' : `Nothing in ${periodLabel[f.period]} yet`}
            sub={activeCount || q ? 'Change the filters or pick another month.' : 'Money you spend, receive or move shows up here, newest first.'} action={activeCount || q ? 'Clear filters' : 'Add an entry'}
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

      <Sheet visible={!!open} onClose={() => setOpen(null)}
        footer={open ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }}
              onPress={() => { const t = open; setOpen(null); undoable(`Deleted “${t.title}”`, () => s.removeTx(t.id)); }} />
            <Button title="Edit" size="md" Icon={Pencil} style={{ flex: 1 }} onPress={() => { const id = open.id; setOpen(null); navigation.navigate('Add', { id }); }} />
          </View>
        ) : undefined}>
        {open && (() => {
          const isIn = open.dir === 'in';
          const Icon = CAT_ICON[open.cat];
          const d = new Date(+open.date.slice(0, 4), +open.date.slice(5, 7) - 1, +open.date.slice(8, 10));
          return (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <IconCircle Icon={Icon} size={46} square bg={isIn ? C.upBg : NAVY[50]} color={isIn ? C.up : C.navy} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="h2" numberOfLines={2}>{open.title}</T>
                  <T v="caption" style={{ marginTop: 2 }}>{WEEK[d.getDay()]}, {fmtDay(open.date)} {open.date.slice(0, 4)}</T>
                </View>
                <IconBtn Icon={X} label="Close" tone="ghost" size={36} onPress={() => setOpen(null)} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
                <Amt style={{ fontFamily: F.bold, fontSize: 34, letterSpacing: -1, color: isIn ? C.up : C.ink }}>{isIn ? '+' : open.dir === 'out' ? '−' : ''}{rs(open.amount)}</Amt>
                {allocName(open.alloc) ? (
                  <View style={{ height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: C.navy, justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: '#fff' }}>{allocName(open.alloc)}</Text>
                  </View>
                ) : null}
              </View>
              {open.note ? (
                <View style={{ marginTop: 16, padding: 14, borderRadius: 10, backgroundColor: C.bg }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3 }}>Description</Text>
                  <Text selectable style={{ fontFamily: F.med, fontSize: 14.5, lineHeight: 21, color: C.ink, marginTop: 4 }}>{open.note}</Text>
                </View>
              ) : null}
              <View style={{ marginTop: 8 }}>
                {([
                  [Landmark, isIn ? 'Received into' : open.dir === 'transfer' ? 'Moved from' : 'Paid from', acc(open.account), true],
                  [ArrowLeftRight, 'Moved to', acc(open.toAccount), true],
                  [Tag, 'Category', CATS[open.cat].name, false],
                  [User, open.title.startsWith('Lent') ? 'Lent to' : 'Person', open.person ?? '', false],
                ] as [any, string, string, boolean][]).filter(([, , v]) => v).map(([I, label, v, bank], i, arr) => (
                  <View key={label} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}><DetailRow Icon={I} label={label} value={v} last={i === arr.length - 1} /></View>
                    {bank ? <View style={{ position: 'absolute', right: 0 }}><BankMark name={v} size={30} /></View> : null}
                  </View>
                ))}
              </View>
            </View>
          );
        })()}
      </Sheet>
      <ConfirmSheet visible={!!ask} onClose={() => setAsk(null)} title={ask?.title ?? ''} sub={ask?.sub} confirm="Delete"
        onConfirm={() => { const a = ask!; setSel(null); undoable(`Deleted ${a.ids.length} ${a.ids.length === 1 ? 'entry' : 'entries'}`, () => s.removeTxs(a.ids)); }} />
      {undoBar}
    </SafeAreaView>
    </View>
  );
}
