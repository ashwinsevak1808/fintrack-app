import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, SectionList, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowDownWideNarrow, ArrowLeftRight, CalendarDays, Check, CheckCheck, Tag, ChevronDown, ChevronsDownUp, ChevronsUpDown, CircleCheck, ListChecks, PieChart, Receipt, Search, Trash2, X } from 'lucide-react-native';
import { CatId, Tx } from '../types';
import { CATS, IN_CATS, OUT_CATS } from '../data/seed';
import { C, F, shadow } from '../theme';
import { byDateDesc } from '../lib/calc';
import { fmtDay, fyLabel, fyStartYear, addMonths, monthKey, monthLabel, relDay, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, Button, Chip, Divider, Empty, Field, FilterBtn, Header, IconBtn, Label, Sheet, T, TitleBar, UnderlineTabs, tap, thud, useRupees } from '../ui/kit';
import { Glow } from '../ui/brand';
import { ConfirmSheet, SelectSheet, SwipeRow, useUndo } from '../ui/ds';
import { CAT_ICON, MonthFilter, TxRow } from '../ui/parts';
import { AllocPickSheet, MoveSheet, TxDialog, cardLabel } from '../ui/txui';

type Tab = 'all' | 'out' | 'in' | 'transfer';
type Period = 'month' | '3m' | 'fy' | 'all';
type Sort = 'new' | 'old' | 'high' | 'low' | 'cat';
// Opened as "Entries" from a bank, card, allocation or category: the list is limited to it.
export interface Scope { title: string; sub?: string; account?: string; card?: string; alloc?: string; cat?: CatId }
type Paid = 'any' | 'unpaid' | 'paid';
interface Filters { period: Period; allocs: string[]; accounts: string[]; cards: string[]; paid: Paid; cats: CatId[]; min: string; max: string; sort: Sort }
const NONE: Filters = { period: 'month', allocs: [], accounts: [], cards: [], paid: 'any', cats: [], min: '', max: '', sort: 'new' };
const SORTS: [Sort, string][] = [['new', 'Newest'], ['old', 'Oldest'], ['high', 'Highest'], ['low', 'Lowest'], ['cat', 'By category']];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ActivityScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const [tab, setTab] = useState<Tab>('all');
  const scope: Scope | undefined = route.params?.scope;
  const DEF: Filters = scope ? { ...NONE, period: 'all' } : NONE;
  const [f, setF] = useState<Filters>(DEF);
  const [draft, setDraft] = useState<Filters>(DEF);
  const [catPick, setCatPick] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [q, setQ] = useState<string>('');
  const [open, setOpen] = useState<Tx | null>(null);
  const { undoable, node: undoBar } = useUndo();
  // Select mode: long-press a row, or the tick button, then pick rows / all in view / the whole month.
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [ask, setAsk] = useState<{ ids: string[]; title: string; sub: string } | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [move, setMove] = useState(false);
  const [allocPick, setAllocPick] = useState(false);
  // Leaving the tab ends select mode and closes popups, so nothing is half-picked when you come back.
  useFocusEffect(useCallback(() => () => { setSel(null); setOpen(null); setAsk(null); }, []));
  const fold = (key: string) => { tap(); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setCollapsed((c) => { const n = new Set(c); n.has(key) ? n.delete(key) : n.add(key); return n; }); };
  const pickRow = (id: string) => setSel((cur) => { const n = new Set(cur ?? []); n.has(id) ? n.delete(id) : n.add(id); return n; });

  // Links from other screens: open an entry, search text, sort, or an allocation.
  useEffect(() => {
    const p = route.params ?? {};
    if (p.focus) { const t = s.tx.find((x) => x.id === p.focus); if (t) { setOpen(t); setF((x) => ({ ...x, period: monthKey(t.date) === s.month ? x.period : 'all' })); } }
    if (p.q) { setQ(p.q); setF((x) => ({ ...x, period: 'all' })); }
    if (p.sort) setF((x) => ({ ...x, sort: p.sort }));
    if (p.alloc) setF((x) => ({ ...x, allocs: [p.alloc] }));
    if (p.focus || p.q || p.sort || p.alloc) navigation.setParams({ focus: undefined, q: undefined, sort: undefined, alloc: undefined });
  }, [route.params]);

  const inPeriod = (t: Tx, p: Period) => {
    const mk = monthKey(t.date);
    if (p === 'month') return mk === s.month;
    if (p === '3m') return mk <= s.month && mk > addMonths(s.month, -3);
    if (p === 'fy') return fyStartYear(t.date) === fyStartYear(s.month + '-01');
    return true;
  };

  const base = useMemo(() => s.tx.filter((t) => {
    if (scope?.account && t.account !== scope.account && t.toAccount !== scope.account) return false;
    if (scope?.card && t.card !== scope.card) return false;
    if (scope?.alloc && t.alloc !== scope.alloc) return false;
    if (scope?.cat && t.cat !== scope.cat) return false;
    if (!inPeriod(t, f.period)) return false;
    if (f.allocs.length && !f.allocs.includes(t.alloc ?? '')) return false;
    if (f.accounts.length && !f.accounts.includes(t.account) && !f.accounts.includes(t.toAccount ?? '')) return false;
    if (f.cards.length && !f.cards.includes(t.card ?? '')) return false;
    if (f.paid !== 'any' && (!t.card || t.dir !== 'out' || (f.paid === 'paid') !== !!t.paid)) return false;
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
    if (f.sort === 'cat') {
      // Grouped by category, the biggest spend first.
      const m = new Map<string, { key: string; title: string; net: number; data: Tx[] }>();
      for (const t of [...list].sort((a, b) => b.amount - a.amount)) {
        const g = m.get(t.cat) ?? { key: 'cat:' + t.cat, title: CATS[t.cat].name, net: 0, data: [] };
        g.data.push(t); g.net += t.dir === 'in' ? t.amount : t.dir === 'out' ? -t.amount : 0; m.set(t.cat, g);
      }
      return [...m.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
    }
    if (f.sort === 'high' || f.sort === 'low') {
      const sorted = [...list].sort((a, b) => (f.sort === 'high' ? b.amount - a.amount : a.amount - b.amount));
      return sorted.length ? [{ key: f.sort, title: f.sort === 'high' ? 'Largest first' : 'Smallest first', net: 0, data: sorted }] : [];
    }
    const sorted = [...list].sort(byDateDesc);
    if (f.sort === 'old') sorted.reverse();
    const out: { key: string; title: string; net: number; data: Tx[] }[] = [];
    for (const t of sorted) {
      const last = out[out.length - 1];
      const d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10));
      const title = `${relDay(t.date).includes('day') ? relDay(t.date) : fmtDay(t.date)} · ${WEEK[d.getDay()]}`;
      const delta = t.dir === 'in' ? t.amount : t.dir === 'out' ? -t.amount : 0;
      if (last && last.key === t.date) { last.data.push(t); last.net += delta; } else out.push({ key: t.date, title, net: delta, data: [t] });
    }
    return out;
  }, [list, f.sort]);

  const activeCount = (f.period !== DEF.period ? 1 : 0) + f.allocs.length + f.accounts.length + f.cards.length + (f.paid !== 'any' ? 1 : 0) + f.cats.length + (f.min || f.max ? 1 : 0) + (f.sort !== 'new' ? 1 : 0);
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

  const selTx = sel ? s.tx.filter((t) => sel.has(t.id)) : [];
  const selUnpaid = selTx.filter((t) => t.card && !t.paid && t.dir === 'out' && s.cards.find((c) => c.id === t.card)?.kind === 'Credit');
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
        {sel.size > 0 && selTx.some((t) => t.dir !== 'transfer') && <Chip label="Move to…" Icon={ArrowLeftRight} onPress={() => setMove(true)} />}
        {sel.size > 0 && selTx.some((t) => t.dir === 'out') && s.allocs.length > 0 && <Chip label="Allocation…" Icon={PieChart} onPress={() => setAllocPick(true)} />}
        {sel.size > 0 && selTx.some((t) => t.dir !== 'transfer') && <Chip label="Category…" Icon={Tag} onPress={() => setCatPick(true)} />}
        {selUnpaid.length > 0 && <Chip label={`Mark ${selUnpaid.length} paid`} Icon={CircleCheck} onPress={() => { s.patchTxs(selUnpaid.map((t) => t.id), { paid: todayISO() }); thud(); }} />}
        {monthIds.length > 0 && <Chip label={`Delete all of ${monthLabel(s.month)}`} Icon={CalendarDays} onPress={delMonth} />}
      </View>
    </View>
  );

  const allFolded = sections.length > 0 && sections.every((x) => collapsed.has(x.key));
  const header = sel !== null ? <View>{selectBar}</View> : (
    <View>
      {scope ? (
        <Header title={scope.title} sub={scope.sub ?? periodLabel[f.period]} onBack={() => navigation.goBack()}
          right={<FilterBtn count={activeCount} onPress={() => { setDraft(f); setSheet(true); }} />} />
      ) : <TitleBar title="Activity" sub={periodLabel[f.period]} right={
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <MonthFilter short onStart={(m) => navigation.navigate('StartMonth', { month: m })} />
          <IconBtn Icon={Search} label="Search" onPress={() => navigation.navigate('Search')} />
          <FilterBtn count={activeCount} onPress={() => { setDraft(f); setSheet(true); }} />
        </View>
      } />}
      <UnderlineTabs value={tab} onChange={setTab} style={{ marginTop: 4 }}
        items={[['all', 'All', counts.all], ['out', 'Spent', counts.out], ['in', 'Received', counts.in], ['transfer', 'Moves', counts.transfer]]} />
      {(activeCount > 0 || q) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {q ? <Chip label={`“${q}”`} on onRemove={() => setQ('')} /> : null}
          {f.period !== DEF.period && <Chip label={periodLabel[f.period]} on onRemove={() => setF({ ...f, period: DEF.period })} />}
          {f.allocs.map((id) => <Chip key={id} label={allocName(id)} on onRemove={() => setF({ ...f, allocs: f.allocs.filter((x) => x !== id) })} />)}
          {f.accounts.map((id) => <Chip key={id} label={acc(id)} on onRemove={() => setF({ ...f, accounts: f.accounts.filter((x) => x !== id) })} />)}
          {f.cards.map((id) => <Chip key={id} label={cardLabel(s.cards.find((c) => c.id === id))} on onRemove={() => setF({ ...f, cards: f.cards.filter((x) => x !== id) })} />)}
          {f.paid !== 'any' && <Chip label={f.paid === 'paid' ? 'Paid card spends' : 'Unpaid card spends'} on onRemove={() => setF({ ...f, paid: 'any' })} />}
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
      {sections.length > 1 && f.sort !== 'high' && f.sort !== 'low' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
          <T v="caption">{sections.length} days · {list.length} entries</T>
          <Pressable hitSlop={8} accessibilityRole="button" onPress={() => { tap(); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setCollapsed(allFolded ? new Set() : new Set(sections.map((x) => x.key))); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {allFolded ? <ChevronsUpDown size={15} color={C.navy} strokeWidth={2.4} /> : <ChevronsDownUp size={15} color={C.navy} strokeWidth={2.4} />}
            <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>{allFolded ? 'Expand all' : 'Collapse all'}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={scope ? ['top', 'bottom'] : ['top']} style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        ListHeaderComponent={header}
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section }) => {
          const shut = collapsed.has(section.key);
          const n = section.data.length;
          return (
            <Pressable onPress={() => fold(section.key)} accessibilityRole="button" accessibilityState={{ expanded: !shut }} accessibilityLabel={section.title}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingHorizontal: 14, paddingVertical: 12,
                backgroundColor: pressed ? '#F6F7FB' : C.surface, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderBottomLeftRadius: shut ? 14 : 0, borderBottomRightRadius: shut ? 14 : 0 })}>
              {sel !== null && (() => {
                const all = section.data.every((t: Tx) => sel.has(t.id));
                return (
                  <Pressable hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: all }} accessibilityLabel={`Select ${section.title}`}
                    onPress={() => { tap(); setSel((cur) => { const n = new Set(cur ?? []); section.data.forEach((t: Tx) => (all ? n.delete(t.id) : n.add(t.id))); return n; }); }}
                    style={{ width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: all ? C.navy : 'transparent', borderWidth: all ? 0 : 2, borderColor: '#B5BDD0' }}>
                    {all && <Check size={14} color="#fff" strokeWidth={3} />}
                  </Pressable>
                );
              })()}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }} numberOfLines={1}>{section.title}</Text>
                <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3, marginTop: 1 }}>{n} {n === 1 ? 'entry' : 'entries'}</Text>
              </View>
              {section.net ? <Amt style={{ fontFamily: F.bold, fontSize: 13.5, color: section.net > 0 ? C.up : C.ink }}>{section.net > 0 ? '+' : '−'}{rs(Math.abs(section.net))}</Amt> : null}
              <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: shut ? '-90deg' : '0deg' }] }}>
                <ChevronDown size={15} color={C.navy} strokeWidth={2.6} />
              </View>
            </Pressable>
          );
        }}
        renderItem={({ item, index, section }) => {
          if (collapsed.has(section.key)) return null;
          const last = index === section.data.length - 1;
          const dated = f.sort === 'high' || f.sort === 'low' || f.sort === 'cat';
          return (
            <View style={{ backgroundColor: C.surface, overflow: 'hidden', borderBottomLeftRadius: last ? 14 : 0, borderBottomRightRadius: last ? 14 : 0 }}>
              <Divider inset={index === 0 ? 0 : 66} />
              <SwipeRow disabled={sel !== null} onDelete={() => undoable(`Deleted “${item.title}”`, () => s.removeTx(item.id))}>
                <View style={{ paddingHorizontal: 14, backgroundColor: sel?.has(item.id) ? '#EEF1F9' : undefined }}>
                  <TxRow t={item} noDate={!dated} selected={sel ? sel.has(item.id) : undefined}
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
            onAction={() => { if (activeCount || q) { setF(DEF); setQ(''); } else navigation.navigate('Add'); }} />
        </View>}
      />

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Filters" sub={`${base.length} entries match now`}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Reset" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setDraft(DEF)} />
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
        {s.cards.length > 0 && (
          <>
            <Label style={{ marginTop: 18 }}>Card</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {s.cards.map((c) => <Chip key={c.id} label={cardLabel(c)} on={draft.cards.includes(c.id)} onPress={() => setDraft({ ...draft, cards: toggle(draft.cards, c.id) })} />)}
            </View>
            <Label style={{ marginTop: 18 }}>Card spends</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {([['any', 'All'], ['unpaid', 'Not paid yet'], ['paid', 'Paid']] as [Paid, string][]).map(([k, l]) => <Chip key={k} label={l} on={draft.paid === k} onPress={() => setDraft({ ...draft, paid: k })} />)}
            </View>
          </>
        )}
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

      <TxDialog t={open} onClose={() => setOpen(null)} onEdit={(id) => navigation.navigate('Add', { id })} undoable={undoable} />
      <MoveSheet visible={move} onClose={() => setMove(false)} ids={sel ? [...sel] : []} />
      <AllocPickSheet visible={allocPick} onClose={() => setAllocPick(false)} ids={sel ? [...sel] : []} />
      <SelectSheet visible={catPick} onClose={() => setCatPick(false)} title={`Category for ${sel?.size ?? 0} ${sel?.size === 1 ? 'entry' : 'entries'}`}
        options={(selTx.every((t) => t.dir === 'in') ? IN_CATS : selTx.some((t) => t.dir === 'in') ? [...new Set([...OUT_CATS, ...IN_CATS])] : OUT_CATS).map((c) => ({ value: c, label: CATS[c].name, Icon: CAT_ICON[c] }))}
        onSelect={(v) => { s.patchTxs(selTx.filter((t) => t.dir !== 'transfer').map((t) => t.id), { cat: v as CatId }); thud(); }} />
      <ConfirmSheet visible={!!ask} onClose={() => setAsk(null)} title={ask?.title ?? ''} sub={ask?.sub} confirm="Delete"
        onConfirm={() => { const a = ask!; setSel(null); undoable(`Deleted ${a.ids.length} ${a.ids.length === 1 ? 'entry' : 'entries'}`, () => s.removeTxs(a.ids)); }} />
      {undoBar}
    </SafeAreaView>
    </View>
  );
}
