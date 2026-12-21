import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownLeft, ArrowRight, CalendarCheck, Eye, EyeOff, FileUp, HandCoins, Minus, Search } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F, PALETTE, shadow } from '../theme';
import { byDateDesc, inRange, monthPlan, weekly } from '../lib/calc';
import { compact, greeting, monthKey, monthName, todayISO } from '../lib/format';
import { useStore } from '../store';
import { BigMoney, Button, Card, Divider, IconBtn, Rise, Screen, Section, SplitBar, T, tap, useRupees } from '../ui/kit';
import { AllocCard, MonthStrip, NewAllocCard, TxRow, WeekBars } from '../ui/parts';

export function HomeScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const plan = monthPlan(s, s.month);
  const monthTx = inRange(s.tx, { kind: 'month', month: s.month });
  const recent = [...monthTx].sort(byDateDesc).slice(0, 5);
  const leftover = plan.spendRows.reduce((x, r) => x + Math.max(0, r.left), 0);
  const canClose = s.month < monthKey(todayISO()) && plan.income > 0 && !plan.closed && leftover > 0;
  const cards = [...plan.spendRows, ...plan.potRows];

  const action = (Icon: LucideIcon, label: string, tint: keyof typeof PALETTE, onPress: () => void) => (
    <Pressable key={label} onPress={() => { tap(); onPress(); }} accessibilityRole="button"
      style={({ pressed }) => ({ alignItems: 'center', gap: 8, flex: 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: PALETTE[tint].soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={23} color={PALETTE[tint].solid} strokeWidth={2.2} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.ink }}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 66 }}>
        <Pressable onPress={() => { tap(); navigation.navigate('Profile'); }} accessibilityLabel="Profile" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <LinearGradient colors={['#3A4E93', '#18224D']} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: '#fff' }}>AS</Text>
          </LinearGradient>
          <View>
            <T v="caption">{greeting()}</T>
            <T v="h2">Ashwin</T>
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn Icon={s.hidden ? EyeOff : Eye} label={s.hidden ? 'Show amounts' : 'Hide amounts'} onPress={s.toggleHidden} />
          <IconBtn Icon={Search} label="Search entries" onPress={() => navigation.navigate('Transactions')} />
        </View>
      </View>

      <MonthStrip />

      <Rise>
        <LinearGradient colors={['#24357A', '#0F1530']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 20, marginTop: 14, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, right: -100, top: -120, backgroundColor: 'rgba(120,140,255,0.16)' }} />
          <View style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, left: -60, bottom: -90, backgroundColor: 'rgba(80,220,170,0.10)' }} />
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>Income in {monthName(s.month)}</Text>
          <BigMoney value={plan.income} size={40} color="#fff" style={{ marginTop: 4 }} />

          <View style={{ marginTop: 16 }}>
            <SplitBar track="rgba(255,255,255,0.14)" height={12}
              parts={[...plan.rows.map((r) => ({ value: r.planned, color: PALETTE[r.a.color].a })), { value: Math.max(0, plan.unallocated), color: 'rgba(255,255,255,0.22)' }]} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              {plan.rows.filter((r) => r.planned > 0).map((r) => (
                <View key={r.a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: PALETTE[r.a.color].a }} />
                  <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: 'rgba(255,255,255,0.8)' }}>{r.a.name.split(' ')[0]} {compact(r.planned, s.hidden)}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            {[['Spent', plan.spent, '#FF9AAE'], ['Left', plan.left, '#7FE0B0'], ['Unallocated', plan.unallocated, plan.unallocated < 0 ? '#FF9AAE' : '#FFD27A']].map(([l, v, c]) => (
              <View key={l as string} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 11 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c as string }} />
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>{l as string}</Text>
                </View>
                <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: '#fff', marginTop: 4, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>{rs(v as number)}</Text>
              </View>
            ))}
          </View>

          <Pressable onPress={() => { tap(); navigation.navigate('PlanMonth', { month: s.month }); }} accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 16, height: 44, borderRadius: 22, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{plan.allocated ? 'Adjust month plan' : 'Split this income'}</Text>
            <ArrowRight size={17} color={C.ink} strokeWidth={2.4} />
          </Pressable>
        </LinearGradient>
      </Rise>

      {canClose && (
        <Rise delay={80}>
          <Pressable onPress={() => { tap(); navigation.navigate('CloseMonth', { month: s.month }); }}
            style={[{ marginTop: 14, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: PALETTE.emerald.soft }]}>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: PALETTE.emerald.solid, alignItems: 'center', justifyContent: 'center' }}>
              <CalendarCheck size={21} color="#fff" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="title">Close {monthName(s.month)}</T>
              <T v="label" style={{ marginTop: 1 }}>Move {rs(leftover)} left over into savings or investments</T>
            </View>
            <ArrowRight size={18} color={PALETTE.emerald.b} strokeWidth={2.4} />
          </Pressable>
        </Rise>
      )}

      <View style={{ flexDirection: 'row', marginTop: 22 }}>
        {action(Minus, 'Expense', 'rose', () => navigation.navigate('Add', { type: 'out' }))}
        {action(ArrowDownLeft, 'Income', 'emerald', () => navigation.navigate('Add', { type: 'in' }))}
        {action(HandCoins, 'Lending', 'amber', () => navigation.navigate('Lending'))}
        {action(FileUp, 'Import', 'sky', () => navigation.navigate('Import'))}
      </View>

      <Section title="Allocations" action="Manage" onAction={() => navigation.navigate('Plan')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingBottom: 6 }}
        decelerationRate="fast" snapToInterval={184}>
        {cards.map((r, i) => (
          <Rise key={r.a.id} delay={60 * i}><AllocCard r={r} onPress={() => navigation.navigate('Allocation', { id: r.a.id })} /></Rise>
        ))}
        <NewAllocCard onPress={() => navigation.navigate('EditAlloc')} />
      </ScrollView>

      {monthTx.length > 0 && (
        <>
          <Section title="Spending by week" />
          <Card>
            <T v="caption">Spent in {monthName(s.month)}</T>
            <BigMoney value={plan.spent} size={28} style={{ marginTop: 2 }} />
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

      {monthTx.length === 0 && (
        <Card style={{ marginTop: 24, alignItems: 'center' }} pad={24}>
          <T v="h2">Nothing in {monthName(s.month)} yet</T>
          <T v="label" style={{ textAlign: 'center', marginTop: 6 }}>Add your salary first, then split it across your allocations.</T>
          <Button title="Add income" size="md" style={{ marginTop: 16 }} Icon={ArrowDownLeft} onPress={() => navigation.navigate('Add', { type: 'in' })} />
        </Card>
      )}
    </Screen>
  );
}

