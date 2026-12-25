import React from 'react';
import { Text, View } from 'react-native';
import { Pencil, Plus, Receipt } from 'lucide-react-native';
import { C, F } from '../theme';
import { allocRow, byDateDesc, monthPlan, plannedFor, potBalance, summary, inRange } from '../lib/calc';
import { compact, monthName, monthShort } from '../lib/format';
import { iconOf } from '../lib/icons';
import { useStore } from '../store';
import { Amt, BackButton, BigMoney, Button, Card, Divider, Empty, IconBtn, Ring, Section, T, useRupees } from '../ui/kit';
import { SliverScreen } from '../ui/ds';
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

  const label = isPot ? 'Balance' : r.left < 0 ? 'Over budget by' : 'Left to spend';
  const value = isPot ? potBalance(s, a, s.month) : Math.abs(r.left);
  return (
    <SliverScreen
      left={<BackButton dark onPress={() => navigation.goBack()} />}
      expanded={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={18} color="#fff" strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: '#fff' }} numberOfLines={1}>{a.name}</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: 'rgba(255,255,255,0.72)' }} numberOfLines={1}>{KIND_LABEL[a.kind]} · {compact(a.monthly)}/month</Text>
          </View>
        </View>
      }
      collapsed={
        <View>
          <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: 'rgba(255,255,255,0.72)' }} numberOfLines={1}>{a.name} · {label}</Text>
          <Amt style={{ fontFamily: F.bold, fontSize: 17, color: '#fff' }}>{rs(value)}</Amt>
        </View>
      }
      right={
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <MonthFilter dark short onStart={(m) => navigation.navigate('StartMonth', { month: m })} />
          <IconBtn Icon={Pencil} label="Edit allocation" tone="dark" onPress={() => navigation.navigate('EditAlloc', { id: a.id })} />
        </View>
      }
      hero={
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.78)' }}>{label} · {monthName(s.month)}</Text>
              <BigMoney value={value} size={34} color={r.left < 0 && !isPot ? '#FFB3C1' : '#fff'} />
            </View>
            {!isPot && (
              <Ring pct={r.pct} size={80} stroke={8} color={r.left < 0 ? '#FFB3C1' : '#9FB2FF'} track="rgba(255,255,255,0.14)">
                <Text style={{ fontFamily: F.bold, fontSize: 17, color: '#fff' }}>{Math.round(r.pct)}%</Text>
                <Text style={{ fontFamily: F.semi, fontSize: 10, color: 'rgba(255,255,255,0.75)' }}>used</Text>
              </Ring>
            )}
          </View>
          <View style={{ flexDirection: 'row', marginTop: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingVertical: 10 }}>
            {[['Carried in', r.carry], ['Added', r.planned + r.sweptIn], ['Spent', r.spent]].map(([l, v], i) => (
              <View key={l as string} style={{ flex: 1, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.12)' }}>
                <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.72)' }}>{l as string}</Text>
                <Amt style={{ fontFamily: F.bold, fontSize: 14, color: '#fff', marginTop: 3 }}>{rs(v as number)}</Amt>
              </View>
            ))}
          </View>
        </View>
      }>
        <View style={{ paddingHorizontal: 20 }}>
          <Button title={isPot ? 'Spend from this' : 'Add expense here'} Icon={Plus} style={{ marginTop: 12 }}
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

          <Section title="Where it went" action={tx.length ? 'View all' : undefined} onAction={() => navigation.navigate('Entries', { scope: { title: a.name, sub: 'Every spend in this allocation', alloc: a.id } })} />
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
    </SliverScreen>
  );
}
