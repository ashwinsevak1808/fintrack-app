import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Pencil, Plus } from 'lucide-react-native';
import { C, F, PALETTE } from '../theme';
import { byDateDesc, monthPlan, plannedFor, potBalance, summary, inRange } from '../lib/calc';
import { compact, monthName, monthShort } from '../lib/format';
import { iconOf } from '../lib/icons';
import { useStore } from '../store';
import { Button, Card, Divider, IconBtn, Ring, Section, T, useRupees } from '../ui/kit';
import { KIND_LABEL, TxRow } from '../ui/parts';

export function AllocationScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const a = s.allocs.find((x) => x.id === route.params?.id);
  if (!a) return null;
  const p = PALETTE[a.color];
  const Icon = iconOf(a.icon);
  const plan = monthPlan(s, s.month);
  const r = plan.rows.find((x) => x.a.id === a.id) ?? { planned: 0, spent: 0, left: 0, pct: 0, swept: 0 };
  const isPot = a.kind !== 'spend';
  const tx = s.tx.filter((t) => t.alloc === a.id && t.date.slice(0, 7) === s.month).sort(byDateDesc);
  const sweepsIn = s.sweeps.filter((x) => x.to === a.id);

  // Last six months that have data, oldest first.
  const months = [...new Set(s.tx.map((t) => t.date.slice(0, 7)))].sort().slice(-6);
  const hist = months.map((m) => ({ m, planned: plannedFor(s, m, a), spent: summary(inRange(s.tx, { kind: 'month', month: m })).byAlloc[a.id] ?? 0 }));
  const hmax = Math.max(1, ...hist.map((h) => Math.max(h.planned, h.spent)));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={[p.a, p.b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, right: -120, top: -100, backgroundColor: 'rgba(255,255,255,0.12)' }} />
          <SafeAreaView edges={['top']} style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
            <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <IconBtn Icon={ChevronLeft} label="Back" tone="dark" onPress={() => navigation.goBack()} />
              <Text style={{ fontFamily: F.semi, fontSize: 15, color: 'rgba(255,255,255,0.9)' }}>{monthName(s.month)}</Text>
              <IconBtn Icon={Pencil} label="Edit allocation" tone="dark" onPress={() => navigation.navigate('EditAlloc', { id: a.id })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={20} color="#fff" strokeWidth={2.2} />
                  </View>
                  <View>
                    <Text style={{ fontFamily: F.bold, fontSize: 19, color: '#fff' }}>{a.name}</Text>
                    <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>{KIND_LABEL[a.kind]} · {compact(a.monthly)}/month</Text>
                  </View>
                </View>
                <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.78)', marginTop: 18 }}>{isPot ? 'Balance' : r.left < 0 ? 'Over budget by' : 'Left to spend'}</Text>
                <Text style={{ fontFamily: F.bold, fontSize: 38, color: '#fff', letterSpacing: -1.2, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                  {rs(isPot ? potBalance(s, a) : Math.abs(r.left))}
                </Text>
              </View>
              {!isPot && (
                <Ring pct={r.pct} size={92} stroke={9} color="#fff" track="rgba(255,255,255,0.22)">
                  <Text style={{ fontFamily: F.bold, fontSize: 18, color: '#fff' }}>{Math.round(r.pct)}%</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 10, color: 'rgba(255,255,255,0.75)' }}>used</Text>
                </Ring>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              {[['Planned', r.planned], ['Spent', r.spent], [isPot ? 'Moved in' : 'Moved out', isPot ? sweepsIn.reduce((x, y) => x + y.amount, 0) : r.swept]].map(([l, v]) => (
                <View key={l as string} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 16, padding: 10 }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>{l as string}</Text>
                  <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: '#fff', marginTop: 3 }} numberOfLines={1} adjustsFontSizeToFit>{rs(v as number)}</Text>
                </View>
              ))}
            </View>
          </SafeAreaView>
        </LinearGradient>

        <View style={{ paddingHorizontal: 20 }}>
          <Button title={isPot ? 'Spend from this' : 'Add expense here'} Icon={Plus} color={p.solid} style={{ marginTop: 18 }}
            onPress={() => navigation.navigate('Add', { type: 'out', alloc: a.id })} />

          {hist.length > 1 && (
            <>
              <Section title="Month by month" />
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
                  {hist.map((h) => (
                    <View key={h.m} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                        <View style={{ width: 9, height: Math.max(4, (h.planned / hmax) * 92), borderRadius: 5, backgroundColor: p.soft }} />
                        <View style={{ width: 9, height: Math.max(4, (h.spent / hmax) * 92), borderRadius: 5, backgroundColor: h.spent > h.planned ? C.down : p.solid }} />
                      </View>
                      <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.ink3, marginTop: 6 }}>{monthShort(h.m)}</Text>
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: p.soft }} /><T v="caption">Planned</T></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: p.solid }} /><T v="caption">Spent</T></View>
                </View>
              </Card>
            </>
          )}

          <Section title={`Entries · ${monthName(s.month)}`} />
          {tx.length === 0 ? (
            <Card><T v="label">Nothing spent from {a.name} in {monthName(s.month)}.</T></Card>
          ) : (
            <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {tx.map((t, i) => (
                <View key={t.id}>{i > 0 && <Divider inset={52} />}<TxRow t={t} onPress={() => navigation.navigate('Transactions', { focus: t.id })} /></View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
