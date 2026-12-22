import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Pencil, Plus, Receipt } from 'lucide-react-native';
import { C, F } from '../theme';
import { allocRow, byDateDesc, monthPlan, plannedFor, potBalance, summary, inRange } from '../lib/calc';
import { compact, monthName, monthShort } from '../lib/format';
import { iconOf } from '../lib/icons';
import { useStore } from '../store';
import { Amt, BigMoney, Button, Card, Divider, Empty, IconBtn, Ring, Section, T, useRupees } from '../ui/kit';
import { KIND_LABEL, MonthFilter, SpendTree } from '../ui/parts';

export function AllocationScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const a = s.allocs.find((x) => x.id === route.params?.id);
  if (!a) return null;
  const Icon = iconOf(a.icon);
  const plan = monthPlan(s, s.month);
  const r = plan.rows.find((x) => x.a.id === a.id) ?? allocRow(s, a, s.month);
  const isPot = a.kind !== 'spend';
  const tx = s.tx.filter((t) => t.alloc === a.id && t.date.slice(0, 7) === s.month).sort(byDateDesc);
  const sweepsIn = s.sweeps.filter((x) => x.to === a.id);

  // Last six months that have data, oldest first.
  const months = [...s.months].filter((m) => m <= s.month).sort().slice(-6);
  const hist = months.map((m) => ({ m, planned: plannedFor(s, m, a), spent: summary(inRange(s.tx, { kind: 'month', month: m })).byAlloc[a.id] ?? 0 }));
  const hmax = Math.max(1, ...hist.map((h) => Math.max(h.planned, h.spent)));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#26387E', '#121A3E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, right: -120, top: -100, backgroundColor: 'rgba(130,150,255,0.12)' }} />
          <SafeAreaView edges={['top']} style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
            <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <IconBtn Icon={ChevronLeft} label="Back" tone="dark" onPress={() => navigation.goBack()} />
              <MonthFilter dark onStart={(m) => navigation.navigate('StartMonth', { month: m })} />
              <IconBtn Icon={Pencil} label="Edit allocation" tone="dark" onPress={() => navigation.navigate('EditAlloc', { id: a.id })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={20} color="#fff" strokeWidth={2.2} />
                  </View>
                  <View>
                    <Text style={{ fontFamily: F.bold, fontSize: 19, color: '#fff' }}>{a.name}</Text>
                    <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>{KIND_LABEL[a.kind]} · {compact(a.monthly)}/month</Text>
                  </View>
                </View>
                <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.78)', marginTop: 18 }}>{isPot ? 'Balance' : r.left < 0 ? 'Over budget by' : 'Left to spend'}</Text>
                <BigMoney value={isPot ? potBalance(s, a, s.month) : Math.abs(r.left)} size={32} color={r.left < 0 && !isPot ? '#FFB3C1' : '#fff'} />
              </View>
              {!isPot && (
                <Ring pct={r.pct} size={86} stroke={8} color={r.left < 0 ? '#FFB3C1' : '#9FB2FF'} track="rgba(255,255,255,0.14)">
                  <Text style={{ fontFamily: F.bold, fontSize: 18, color: '#fff' }}>{Math.round(r.pct)}%</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 10, color: 'rgba(255,255,255,0.75)' }}>used</Text>
                </Ring>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              {[['Carried in', r.carry], ['Added', r.planned + r.sweptIn], ['Spent', r.spent]].map(([l, v]) => (
                <View key={l as string} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 10 }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>{l as string}</Text>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: '#fff', marginTop: 3 }}>{rs(v as number)}</Amt>
                </View>
              ))}
            </View>
          </SafeAreaView>
        </LinearGradient>

        <View style={{ paddingHorizontal: 20 }}>
          <Button title={isPot ? 'Spend from this' : 'Add expense here'} Icon={Plus} style={{ marginTop: 16 }}
            onPress={() => navigation.navigate('Add', { type: 'out', alloc: a.id })} />

          {hist.length > 1 && (
            <>
              <Section title="Month by month" />
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
                  {hist.map((h) => (
                    <View key={h.m} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                        <View style={{ width: 9, height: Math.max(4, (h.planned / hmax) * 92), borderRadius: 5, backgroundColor: '#C5CFEC' }} />
                        <View style={{ width: 9, height: Math.max(4, (h.spent / hmax) * 92), borderRadius: 5, backgroundColor: h.spent > h.planned ? C.down : C.navy }} />
                      </View>
                      <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.ink3, marginTop: 6 }}>{monthShort(h.m)}</Text>
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: '#C5CFEC' }} /><T v="caption">Planned</T></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: C.navy }} /><T v="caption">Spent</T></View>
                </View>
              </Card>
            </>
          )}

          <Section title="Where it went" action={tx.length ? 'View all' : undefined} onAction={() => navigation.navigate('Activity', { alloc: a.id })} />
          {tx.length === 0 ? (
            <Card><Empty Icon={Receipt} title={`Nothing spent from ${a.name} yet`} sub={`Entries you add here in ${monthName(s.month)} show up as a tree by category.`} /></Card>
          ) : (
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 }}>
                <View>
                  <T v="caption">Spent in {monthName(s.month)}</T>
                  <BigMoney value={tx.filter((t) => t.dir === 'out').reduce((x, t) => x + t.amount, 0)} size={22} />
                </View>
                <T v="caption">{tx.length} {tx.length === 1 ? 'entry' : 'entries'}</T>
              </View>
              <Divider />
              <View style={{ marginTop: 6 }}>
                <SpendTree tx={tx} onOpen={(t) => navigation.navigate('Activity', { focus: t.id })} />
              </View>
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
