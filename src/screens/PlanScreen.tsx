import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ArrowRight, CalendarCheck, Plus, SlidersHorizontal } from 'lucide-react-native';
import { C, F, PALETTE, shadow } from '../theme';
import { monthPlan, potBalance } from '../lib/calc';
import { addMonths, monthKey, monthName, todayISO } from '../lib/format';
import { iconOf } from '../lib/icons';
import { useStore } from '../store';
import { Button, Card, IconBtn, Pill, Rise, Screen, Section, SplitBar, T, TitleBar, tap, useRupees } from '../ui/kit';
import { AllocListRow, KIND_LABEL, MonthFilter } from '../ui/parts';

export function PlanScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const plan = monthPlan(s, s.month);
  const pots = s.allocs.filter((a) => a.kind !== 'spend' && !a.archived);
  const leftover = plan.spendRows.reduce((x, r) => x + Math.max(0, r.left), 0);
  const past = s.month < monthKey(todayISO());
  const swept = s.sweeps.filter((x) => x.month === s.month).reduce((a, x) => a + x.amount, 0);

  return (
    <Screen>
      <TitleBar title="Allocations" sub="Your money plan" right={<IconBtn Icon={Plus} label="New allocation" onPress={() => navigation.navigate('EditAlloc')} />} />
      <MonthFilter onStart={(m) => navigation.navigate('StartMonth', { month: m })} />

      <Rise>
        <Card style={{ marginTop: 14 }} pad={18}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View>
              <T v="caption">Income</T>
              <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.ink, letterSpacing: -0.5 }}>{rs(plan.income)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="caption">{plan.unallocated < 0 ? 'Over-allocated' : 'Unallocated'}</T>
              <Text style={{ fontFamily: F.bold, fontSize: 22, color: plan.unallocated < 0 ? C.down : plan.unallocated > 0 ? C.warn : C.up, letterSpacing: -0.5 }}>{rs(Math.abs(plan.unallocated))}</Text>
            </View>
          </View>
          <View style={{ marginTop: 14 }}>
            <SplitBar height={14} parts={[...plan.rows.map((r) => ({ value: r.planned, color: PALETTE[r.a.color].solid })), { value: Math.max(0, plan.unallocated), color: '#E1E5EE' }]} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Button title="Plan month" size="md" Icon={SlidersHorizontal} style={{ flex: 1 }} onPress={() => navigation.navigate('PlanMonth', { month: s.month })} />
            {past && !s.months.includes(addMonths(s.month, 1)) && (
              <Button title={`Start ${monthName(addMonths(s.month, 1))}`} size="md" kind="outline" Icon={CalendarCheck} style={{ flex: 1 }}
                onPress={() => navigation.navigate('StartMonth', { month: addMonths(s.month, 1) })} />
            )}
          </View>
          {plan.closed && <T v="caption" style={{ marginTop: 10, color: C.up }}>{monthName(s.month)} is closed. {rs(swept)} moved to savings and investments.</T>}
          {!plan.closed && past && leftover > 0 && <T v="caption" style={{ marginTop: 10 }}>{rs(leftover)} left in spending allocations carries into next month unless you move it.</T>}
        </Card>
      </Rise>

      <Section title="Savings & investments" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {pots.map((a) => {
          const p = PALETTE[a.color];
          const Icon = iconOf(a.icon);
          return (
            <Pressable key={a.id} style={({ pressed }) => [{ flex: 1, borderRadius: 22, padding: 16, backgroundColor: p.soft, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
              onPress={() => { tap(); navigation.navigate('Allocation', { id: a.id }); }}>
              <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: p.solid, alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={19} color="#fff" strokeWidth={2.2} />
              </View>
              <Text style={{ fontFamily: F.semi, fontSize: 13, color: p.b, marginTop: 12 }}>{a.name}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.ink, letterSpacing: -0.4, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>{rs(potBalance(s, a, s.month))}</Text>
              <T v="caption" style={{ color: p.b, opacity: 0.8 }}>{KIND_LABEL[a.kind]} balance</T>
            </Pressable>
          );
        })}
      </View>

      <Section title={`Spending · ${monthName(s.month)}`} />
      <View style={{ gap: 12 }}>
        {plan.spendRows.map((r, i) => (
          <Rise key={r.a.id} delay={50 * i}><AllocListRow r={r} onPress={() => navigation.navigate('Allocation', { id: r.a.id })} /></Rise>
        ))}
      </View>
      {plan.unallocatedSpend > 0 && (
        <View style={[{ marginTop: 12, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.warnBg }]}>
          <Pill text="Heads up" tone="warn" />
          <T v="label" style={{ flex: 1, color: C.warn }}>{rs(plan.unallocatedSpend)} spent without an allocation.</T>
        </View>
      )}

      <Pressable onPress={() => { tap(); navigation.navigate('EditAlloc'); }}
        style={({ pressed }) => [{ marginTop: 14, height: 56, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: '#C9D0E0', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <Plus size={18} color={C.ink} strokeWidth={2.4} />
        <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>Create allocation</Text>
        <ArrowRight size={16} color={C.ink3} />
      </Pressable>
    </Screen>
  );
}

