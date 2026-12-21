import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ArrowDownLeft, FileUp, HandCoins, Plus, Search } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F, shadow } from '../theme';
import { BUCKETS } from '../data/seed';
import { budgetsFor, byDateDesc, inRange, summary, weekly } from '../lib/calc';
import { greeting, monthName, pct1 } from '../lib/format';
import { useStore } from '../store';
import { BigMoney, Button, Card, Divider, IconBtn, Pill, Screen, Section, T, tap } from '../ui/kit';
import { BucketTile, Hero, MonthStrip, TxRow, WeekBars } from '../ui/parts';

export function HomeScreen({ navigation }: any) {
  const s = useStore();
  const monthTx = inRange(s.tx, { kind: 'month', month: s.month });
  const sum = summary(monthTx);
  const budgets = budgetsFor(sum.tin);
  const recent = [...monthTx].sort(byDateDesc).slice(0, 5);
  const empty = monthTx.length === 0;

  const action = (Icon: LucideIcon, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={() => { tap(); onPress(); }} accessibilityRole="button" style={{ alignItems: 'center', gap: 8, flex: 1 }}>
      <View style={[{ width: 54, height: 54, borderRadius: 18, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }, shadow]}>
        <Icon size={21} color={C.navy} strokeWidth={1.7} />
      </View>
      <Text style={{ fontFamily: F.reg, fontSize: 12, color: C.ink2 }}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.med, fontSize: 14, color: '#fff' }}>AS</Text>
          </View>
          <View>
            <T v="caption">{greeting()}</T>
            <T v="title" style={{ fontSize: 15.5 }}>Ashwin Sevak</T>
          </View>
        </View>
        <IconBtn Icon={Search} label="Search entries" onPress={() => navigation.navigate('Transactions')} />
      </View>

      <MonthStrip />
      <Hero month={s.month} tin={sum.tin} tout={sum.tout} opening={sum.opening} />

      <View style={{ flexDirection: 'row', marginTop: 22 }}>
        {action(Plus, 'Expense', () => navigation.navigate('Add', { type: 'out' }))}
        {action(ArrowDownLeft, 'Income', () => navigation.navigate('Add', { type: 'in' }))}
        {action(HandCoins, 'Lending', () => navigation.navigate('Lending'))}
        {action(FileUp, 'Import', () => navigation.navigate('Import'))}
      </View>

      {empty ? (
        <Card style={{ marginTop: 28, alignItems: 'center' }} pad={24}>
          <T v="h2">Nothing in {monthName(s.month)} yet</T>
          <T v="label" style={{ textAlign: 'center', marginTop: 6 }}>Add your salary and spends, or import a bank statement.</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Button title="Add entry" size="md" Icon={Plus} onPress={() => navigation.navigate('Add', { type: 'in' })} />
            <Button title="Import" size="md" kind="outline" Icon={FileUp} onPress={() => navigation.navigate('Import')} />
          </View>
        </Card>
      ) : (
        <>
          <Section title="Budget buckets" action="All entries" onAction={() => navigation.navigate('Transactions')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
            {BUCKETS.map((b) => (
              <BucketTile key={b.id} id={b.id} spent={sum.byBucket[b.id] ?? 0} budget={budgets[b.id]} onPress={() => navigation.navigate('Transactions', { bucket: b.id })} />
            ))}
          </View>

          <Section title="Spending by week" />
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View>
                <T v="caption">Spent in {monthName(s.month)}</T>
                <BigMoney value={sum.tout} size={26} decimals={false} style={{ marginTop: 4 }} />
              </View>
              <Pill text={`${pct1(sum.tout, sum.tin)}% of income`} tone={sum.tout > sum.tin ? 'down' : 'mut'} />
            </View>
            <WeekBars weeks={weekly(monthTx)} />
          </Card>

          <Section title="Recent" action="See all" onAction={() => navigation.navigate('Transactions')} />
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {recent.map((t, i) => (
              <View key={t.id}>
                {i > 0 && <Divider inset={52} />}
                <TxRow t={t} onPress={() => navigation.navigate('Transactions', { focus: t.id })} />
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
