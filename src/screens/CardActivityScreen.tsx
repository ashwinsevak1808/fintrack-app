import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { ArrowLeftRight, CheckCheck, CircleCheck, CreditCard, Receipt, Trash2, X } from 'lucide-react-native';
import { Tx } from '../types';
import { C, F, NAVY } from '../theme';
import { byDateDesc, cardOwed } from '../lib/calc';
import { addMonths, fmtDay, monthKey, monthLabel, stampOf, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, Chip, Divider, Empty, Header, IconBtn, T, thud, useRupees } from '../ui/kit';
import { Glow } from '../ui/brand';
import { ConfirmSheet, useUndo } from '../ui/ds';
import { TxRow } from '../ui/parts';
import { MoveSheet, TxDialog, cardLabel } from '../ui/txui';

type Show = 'unpaid' | 'paid' | 'all';
type Span = 'month' | '3m' | 'all';

// Everything spent on one card, split by paid and not paid yet, by month.
export function CardActivityScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const card = s.cards.find((c) => c.id === route.params?.id);
  const { undoable, node: undoBar } = useUndo();
  const [show, setShow] = useState<Show>('all');
  const [span, setSpan] = useState<Span>('all');
  const [open, setOpen] = useState<Tx | null>(null);
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [move, setMove] = useState(false);
  const [ask, setAsk] = useState(false);
  useFocusEffect(useCallback(() => () => { setSel(null); setOpen(null); }, []));

  const mine = useMemo(() => s.tx.filter((t) => t.card === card?.id), [s.tx, card?.id]);
  const credit = card?.kind === 'Credit';
  const now = monthKey(todayISO());
  const list = mine.filter((t) => {
    const mk = monthKey(t.date);
    if (span === 'month' && mk !== now) return false;
    if (span === '3m' && mk <= addMonths(now, -3)) return false;
    if (show === 'unpaid') return !t.paid;
    if (show === 'paid') return !!t.paid;
    return true;
  }).sort(byDateDesc);
  const sections = useMemo(() => {
    const out: { key: string; title: string; total: number; data: Tx[] }[] = [];
    for (const t of list) {
      const mk = monthKey(t.date);
      const last = out[out.length - 1];
      if (last && last.key === mk) { last.data.push(t); last.total += t.amount; } else out.push({ key: mk, title: monthLabel(mk), total: t.amount, data: [t] });
    }
    return out;
  }, [list]);

  if (!card) return <View style={{ flex: 1, backgroundColor: C.bg }}><SafeAreaView style={{ padding: 20 }}><Header title="Card" onBack={() => navigation.goBack()} /><T>This card was removed.</T></SafeAreaView></View>;

  const owed = cardOwed(card, s.tx);
  const unpaid = mine.filter((t) => !t.paid && t.dir === 'out');
  const spentMonth = mine.filter((t) => monthKey(t.date) === now && t.dir === 'out').reduce((x, t) => x + t.amount, 0);
  const pickRow = (id: string) => setSel((cur) => { const n = new Set(cur ?? []); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selUnpaid = sel ? unpaid.filter((t) => sel.has(t.id)) : [];
  const allIn = sel !== null && list.length > 0 && list.every((t) => sel.has(t.id));

  const header = (
    <View>
      {sel !== null ? (
        <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <IconBtn Icon={X} label="Stop selecting" onPress={() => setSel(null)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.ink }}>{sel.size} selected</Text>
            <T v="caption">{rs(list.filter((t) => sel.has(t.id)).reduce((x, t) => x + t.amount, 0))} in total</T>
          </View>
          <IconBtn Icon={Trash2} label="Delete selected" onPress={() => sel.size && setAsk(true)} />
        </View>
      ) : (
        <Header title={cardLabel(card)} sub={`${card.kind} card${card.network ? ` · ${card.network}` : ''}`} onBack={() => navigation.goBack()} />
      )}
      {sel !== null ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
          <Chip label={allIn ? 'Clear all' : `Select all ${list.length}`} Icon={CheckCheck} on={allIn} onPress={() => setSel(allIn ? new Set() : new Set(list.map((t) => t.id)))} />
          {selUnpaid.length > 0 && <Chip label={`Mark ${selUnpaid.length} paid`} Icon={CircleCheck} onPress={() => { s.patchTxs(selUnpaid.map((t) => t.id), { paid: todayISO() }); thud(); setSel(null); }} />}
          {sel.size > 0 && <Chip label="Move to…" Icon={ArrowLeftRight} onPress={() => setMove(true)} />}
        </View>
      ) : (
        <View style={{ backgroundColor: NAVY[800], borderRadius: 14, padding: 16, marginTop: 4, overflow: 'hidden' }}>
          <Glow size={260} color="#8FA4FF" opacity={0.3} top={-130} right={-110} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <CreditCard size={15} color="rgba(255,255,255,0.7)" strokeWidth={2.3} />
            <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.72)' }}>{credit ? 'Not paid yet' : 'Spent this month'}</Text>
          </View>
          <Amt style={{ fontFamily: F.bold, fontSize: 30, color: '#fff', letterSpacing: -0.8, marginTop: 4 }}>{rs(credit ? owed : spentMonth)}</Amt>
          <View style={{ flexDirection: 'row', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 10, paddingVertical: 10 }}>
            {([
              ['This month', rs(spentMonth)],
              credit ? ['Unpaid', String(unpaid.length)] : ['Entries', String(mine.length)],
              credit && card.dueDate ? ['Pay by', fmtDay(card.dueDate)] : credit && card.outstanding !== undefined ? ['Statement', rs(card.outstanding)] : ['All time', String(mine.length)],
            ] as [string, string][]).map(([l, v], i) => (
              <View key={l} style={{ flex: 1, paddingHorizontal: 10, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.1)' }}>
                <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.6)' }} numberOfLines={1}>{l}</Text>
                <Amt style={{ fontFamily: F.bold, fontSize: 14, color: '#fff', marginTop: 2 }}>{v}</Amt>
              </View>
            ))}
          </View>
          {credit && (unpaid.length > 0 || owed > 0) && (
            <Pressable onPress={() => {
              s.patchTxs(unpaid.map((t) => t.id), { paid: todayISO() });
              // The bill is cleared, so the bank's figures start again from zero until the next SMS.
              const at = stampOf(Date.now());
              s.saveCard({ ...card, outstanding: card.outstanding !== undefined ? 0 : undefined, minDue: undefined, available: card.limit ?? undefined, availableAt: at, statementAt: at });
              thud();
            }} accessibilityRole="button"
              style={({ pressed }) => ({ height: 40, borderRadius: 12, backgroundColor: '#fff', marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: pressed ? 0.85 : 1 })}>
              <CircleCheck size={16} color={C.navy} strokeWidth={2.4} />
              <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: C.navy }}>{unpaid.length ? `Bill paid: mark all ${unpaid.length} paid` : 'I paid this bill'}</Text>
            </Pressable>
          )}
        </View>
      )}
      {sel === null && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {credit && ([['all', 'All'], ['unpaid', `Not paid ${unpaid.length}`], ['paid', 'Paid']] as [Show, string][]).map(([k, l]) => <Chip key={k} label={l} on={show === k} onPress={() => setShow(k)} />)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {([['all', 'All time'], ['3m', '3 months'], ['month', monthLabel(now)]] as [Span, string][]).map(([k, l]) => <Chip key={k} label={l} on={span === k} onPress={() => setSpan(k)} />)}
          </View>
          {credit && <T v="caption" style={{ marginTop: 10 }}>Card spends count against your bank only once marked paid. Long-press an entry to pick several.</T>}
        </>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <SectionList sections={sections} keyExtractor={(t) => t.id} stickySectionHeadersEnabled={false} showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} ListHeaderComponent={header}
          renderSectionHeader={({ section }) => (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: C.surface, borderTopLeftRadius: 14, borderTopRightRadius: 14 }}>
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{section.title}</Text>
              <Amt style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{rs(section.total)}</Amt>
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <View style={{ paddingHorizontal: 14, borderBottomLeftRadius: index === section.data.length - 1 ? 14 : 0, borderBottomRightRadius: index === section.data.length - 1 ? 14 : 0, backgroundColor: sel?.has(item.id) ? '#EEF1F9' : C.surface }}>
              <Divider inset={index ? 52 : 0} />
              <TxRow t={item} selected={sel ? sel.has(item.id) : undefined} onPress={() => (sel ? pickRow(item.id) : setOpen(item))} onLongPress={() => !sel && setSel(new Set([item.id]))} />
            </View>
          )}
          ListEmptyComponent={<View style={{ marginTop: 16, backgroundColor: C.surface, borderRadius: 14 }}>
            <Empty Icon={Receipt} title={mine.length ? 'Nothing here' : 'No card spends yet'}
              sub={mine.length ? 'Try another filter.' : 'Import this card’s SMS, or in Activity select spends and move them to this card.'} />
          </View>} />
      </SafeAreaView>
      <TxDialog t={open} onClose={() => setOpen(null)} onEdit={(id) => navigation.navigate('Add', { id })} undoable={undoable} />
      <MoveSheet visible={move} onClose={() => { setMove(false); setSel(null); }} ids={sel ? [...sel] : []} />
      <ConfirmSheet visible={ask} onClose={() => setAsk(false)} title={`Delete ${sel?.size ?? 0} entries?`} sub="You can undo for a few seconds." confirm="Delete"
        onConfirm={() => { const ids = [...(sel ?? [])]; setSel(null); undoable(`Deleted ${ids.length} entries`, () => s.removeTxs(ids)); }} />
      {undoBar}
    </View>
  );
}
