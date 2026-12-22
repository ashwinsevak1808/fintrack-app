import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { CalendarCheck, PieChart, Plus, SlidersHorizontal } from 'lucide-react-native';
import { C, F, card } from '../theme';

const SHADES = ['#1F2D66', '#5B6FB4', '#A3B1DE', '#3A4E93', '#7E90CC', '#C5CFEC', '#545C78'];
import { monthPlan, potBalance } from '../lib/calc';
import { addMonths, monthKey, monthName, todayISO } from '../lib/format';
import { iconOf } from '../lib/icons';
import { useStore } from '../store';
import { Amt, Button, Card, Divider, Empty, IconBtn, IconCircle, Pill, Rise, Screen, Section, SplitBar, T, TitleBar, tap, useRupees } from '../ui/kit';
import { SwipeRow, useUndo } from '../ui/ds';
import { AllocItem, KIND_LABEL, MonthFilter } from '../ui/parts';

export function PlanScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const plan = monthPlan(s, s.month);
  const pots = s.allocs.filter((a) => a.kind !== 'spend' && !a.archived);
  const leftover = plan.spendRows.reduce((x, r) => x + Math.max(0, r.left), 0);
  const past = s.month < monthKey(todayISO());
  const { undoable, node: undoBar } = useUndo();
  const del = (id: string, name: string) => undoable(`Deleted ${name}`, () => s.removeAlloc(id));
  const swept = s.sweeps.filter((x) => x.month === s.month).reduce((a, x) => a + x.amount, 0);

  return (
    <Screen overlay={undoBar}>
      <TitleBar title="Allocations" sub="Your money plan" right={
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <MonthFilter short onStart={(m) => navigation.navigate('StartMonth', { month: m })} />
          <IconBtn Icon={Plus} label="New allocation" onPress={() => navigation.navigate('EditAlloc')} />
        </View>} />

      {s.allocs.filter((a) => !a.archived).length === 0 ? (
        <Card style={{ marginTop: 6 }}>
          <Empty Icon={PieChart} title="No allocations yet" sub="Split your income into pots, like Family, Rent, Savings or Investments. Each month every pot gets its share."
            action="Create allocation" onAction={() => navigation.navigate('EditAlloc')} />
        </Card>
      ) : <>

      <Rise>
        <Card style={{ marginTop: 14 }} pad={18}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View>
              <T v="caption">Income</T>
              <Amt style={{ fontFamily: F.bold, fontSize: 22, color: C.ink, letterSpacing: -0.5 }}>{rs(plan.income)}</Amt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="caption">{plan.income === 0 ? 'Planned' : plan.unallocated < 0 ? 'Over-allocated' : 'Unallocated'}</T>
              <Amt style={{ fontFamily: F.bold, fontSize: 22, color: plan.income === 0 ? C.ink : plan.unallocated < 0 ? C.down : plan.unallocated > 0 ? C.navy : C.up, letterSpacing: -0.5 }}>
                {rs(plan.income === 0 ? plan.rows.reduce((x, r) => x + r.planned, 0) : Math.abs(plan.unallocated))}
              </Amt>
            </View>
          </View>
          <View style={{ marginTop: 14 }}>
            <SplitBar height={12} parts={[...plan.rows.map((r, i) => ({ value: r.planned, color: SHADES[i % SHADES.length] })), { value: Math.max(0, plan.unallocated), color: '#E1E5EE' }]} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Button title="Plan month" size="md" Icon={SlidersHorizontal} style={{ flex: 1 }} onPress={() => navigation.navigate('PlanMonth', { month: s.month })} />
            {past && !s.months.includes(addMonths(s.month, 1)) && (
              <Button title={`Start ${monthName(addMonths(s.month, 1))}`} size="md" kind="outline" Icon={CalendarCheck} style={{ flex: 1 }}
                onPress={() => navigation.navigate('StartMonth', { month: addMonths(s.month, 1) })} />
            )}
          </View>
          {plan.income === 0 && <T v="caption" style={{ marginTop: 10 }}>Add this month's income to fund your allocations.</T>}
          {plan.closed && <T v="caption" style={{ marginTop: 10, color: C.up }}>{monthName(s.month)} is closed. {rs(swept)} moved to savings and investments.</T>}
          {!plan.closed && past && leftover > 0 && <T v="caption" style={{ marginTop: 10 }}>{rs(leftover)} left in spending allocations carries into next month unless you move it.</T>}
        </Card>
      </Rise>

      {pots.length > 0 && <Section title="Savings & investments" />}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {pots.map((a) => {
          const Icon = iconOf(a.icon);
          return (
            <Pressable key={a.id} style={({ pressed }) => [card, { flex: 1, minWidth: 0, padding: 14, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
              onPress={() => { tap(); navigation.navigate('Allocation', { id: a.id }); }}>
              <IconCircle Icon={Icon} size={34} square />
              <T v="caption" style={{ marginTop: 12 }} numberOfLines={1}>{a.name}</T>
              <View style={{ marginTop: 2 }}><Amt style={{ fontFamily: F.bold, fontSize: 18, color: C.ink, letterSpacing: -0.4 }}>{rs(potBalance(s, a, s.month))}</Amt></View>
              <T v="caption" style={{ marginTop: 1 }}>{KIND_LABEL[a.kind]} balance</T>
            </Pressable>
          );
        })}
      </View>

      {plan.spendRows.length > 0 && <Section title={`Spending · ${monthName(s.month)}`} />}
      {plan.spendRows.length > 0 && (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {plan.spendRows.map((r, i) => (
            <View key={r.a.id}>
              {i > 0 && <Divider inset={66} />}
              <SwipeRow onDelete={() => del(r.a.id, r.a.name)}>
                <View style={{ paddingHorizontal: 16 }}><AllocItem r={r} onPress={() => navigation.navigate('Allocation', { id: r.a.id })} /></View>
              </SwipeRow>
            </View>
          ))}
        </Card>
      )}
      {plan.unallocatedSpend > 0 && (
        <View style={[{ marginTop: 12, borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.warnBg }]}>
          <Pill text="Heads up" tone="warn" />
          <T v="label" style={{ flex: 1, color: C.warn }}>{rs(plan.unallocatedSpend)} spent without an allocation.</T>
        </View>
      )}

      <Button title="Create allocation" kind="tonal" size="md" Icon={Plus} style={{ marginTop: 12 }} onPress={() => navigation.navigate('EditAlloc')} />
      </>}
    </Screen>
  );
}

