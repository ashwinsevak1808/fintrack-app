import React, { useMemo, useState } from 'react';
import { ScrollView, SectionList, TextInput, TextStyle, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, Trash2 } from 'lucide-react-native';
import { Tx } from '../types';
import { ACCOUNTS, CATS } from '../data/seed';
import { C, F, PALETTE } from '../theme';
import { byDateDesc } from '../lib/calc';
import { relDay } from '../lib/format';
import { useStore } from '../store';
import { BigMoney, Button, Chip, Header, Sheet, T, useRupees } from '../ui/kit';
import { TxRow } from '../ui/parts';

type Filter = string;

export function TransactionsScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>(route.params?.alloc ?? 'all');
  const [open, setOpen] = useState<Tx | null>(s.tx.find((t) => t.id === route.params?.focus) ?? null);

  const sections = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = s.tx
      .filter((t) => filter === 'all' || (filter === 'in' || filter === 'out' ? t.dir === filter : t.alloc === filter))
      .filter((t) => !needle || [t.title, t.note, t.person, String(t.amount)].some((x) => x?.toLowerCase().includes(needle)))
      .sort(byDateDesc);
    const groups: { title: string; total: number; data: Tx[] }[] = [];
    for (const t of list) {
      const g = groups[groups.length - 1];
      const signed = t.dir === 'in' ? t.amount : t.dir === 'out' ? -t.amount : 0;
      if (g && g.title === t.date) { g.data.push(t); g.total += signed; }
      else groups.push({ title: t.date, total: signed, data: [t] });
    }
    return groups;
  }, [s.tx, q, filter]);

  const filters: [Filter, string][] = [['all', 'All'], ['out', 'Spent'], ['in', 'Received'], ...s.allocs.filter((a) => s.tx.some((t) => t.alloc === a.id)).map((a) => [a.id, a.name] as [Filter, string])];
  const colorOf = (id: string) => { const a = s.allocs.find((x) => x.id === id); return a ? PALETTE[a.color].solid : undefined; };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title="All entries" onBack={() => navigation.goBack()} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, marginTop: 4 }}>
          <Search size={17} color={C.ink3} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search name, note or amount" placeholderTextColor={C.ink3}
            style={{ flex: 1, fontFamily: F.reg, fontSize: 14, color: C.ink, outlineStyle: 'none' } as unknown as TextStyle} />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 12 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {filters.map(([k, l]) => <Chip key={k} label={l} color={colorOf(k)} on={filter === k} onPress={() => setFilter(k)} />)}
      </ScrollView>

      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 4 }}>
            <T v="caption" style={{ color: C.ink2 }}>{relDay(section.title)}</T>
            <T v="caption" style={{ color: section.total >= 0 ? C.up : C.ink3 }}>{section.total >= 0 ? '+' : '−'}{rs(Math.abs(section.total))}</T>
          </View>
        )}
        renderItem={({ item }) => <TxRow t={item} onPress={() => setOpen(item)} />}
        ListEmptyComponent={<T v="label" style={{ textAlign: 'center', marginTop: 40 }}>No entries match.</T>}
      />

      <Sheet visible={!!open} onClose={() => setOpen(null)}>
        {open && (
          <>
            <T v="caption">{open.dir === 'in' ? 'Received' : open.dir === 'out' ? 'Spent' : 'Transfer'} · {relDay(open.date)}</T>
            <T v="h1" style={{ marginTop: 4 }}>{open.title}</T>
            <BigMoney value={open.amount} size={34} color={open.dir === 'in' ? C.up : C.ink} style={{ marginTop: 10 }} />
            <View style={{ marginTop: 14, gap: 8 }}>
              {[
                ['Category', CATS[open.cat].name],
                ['Allocation', s.allocs.find((a) => a.id === open.alloc)?.name ?? ''],
                ['Account', ACCOUNTS.find((a) => a.id === open.account)?.name ?? ''],
                ['To', open.toAccount ? ACCOUNTS.find((a) => a.id === open.toAccount)?.name ?? '' : ''],
                ['Person', open.person ?? ''],
                ['Note', open.note ?? ''],
              ].filter(([, v]) => v).map(([k, v]) => (
                <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="label">{k}</T>
                  <T v="title">{v}</T>
                </View>
              ))}
            </View>
            {open.id.startsWith('seed-') && <T v="caption" style={{ marginTop: 12 }}>From your April sheet. The sheet has no dates, so the day is approximate.</T>}
            <Button title="Delete entry" kind="danger" size="md" Icon={Trash2} style={{ marginTop: 18 }} onPress={() => { s.removeTx(open.id); setOpen(null); }} />
          </>
        )}
      </Sheet>
    </SafeAreaView>
  );
}
