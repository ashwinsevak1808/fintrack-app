import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Bell, CalendarPlus, ChartLine, Eye, EyeOff, HandCoins, Landmark, Minus, Receipt, Search, TrendingUp,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F, card } from '../theme';
import {
  accountMonth, byDateDesc, dailyBalance, dailyCumulative, inRange, investTotals, lendingTotals, monthPlan, netWorth,
} from '../lib/calc';
import { addMonths, compact, daysIn, dayOf, firstName, fmtDay, greeting, initials, monthKey, monthLabel, monthName, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, BigMoney, Card, Divider, Empty, IconBtn, IconCircle, Pill, Rise, Screen, Section, T, tap, useRupees } from '../ui/kit';
import { AllocItem, MonthFilter, TxRow } from '../ui/parts';
import { Legend, LineChart, Spark } from '../ui/charts';

export function HomeScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  // Full figures where there is room, short ones (1.2L) in the three-column strip so nothing gets cut.
  const compactOr = (full: string, n: number) => (s.hidden ? full : n >= 1_00_000 ? compact(n) : full);
  const m = s.month;
  const today = monthKey(todayISO());
  const plan = monthPlan(s, m);
  const monthTx = inRange(s.tx, { kind: 'month', month: m });
  const recent = [...monthTx].sort(byDateDesc).slice(0, 5);
  const big = monthTx.filter((t) => t.dir === 'out').sort((a, b) => b.amount - a.amount).slice(0, 3);
  const accounts = s.accounts.filter((a) => !a.archived).map((a) => accountMonth(s, a, m));
  const opening = accounts.reduce((x, a) => x + a.opening, 0);
  const closing = accounts.reduce((x, a) => x + a.closing, 0);
  const nw = netWorth(s, m);
  const inv = investTotals(s.investments);
  const lend = lendingTotals(s.loans);
  const savedPct = plan.income ? Math.round(((plan.income - plan.spent) / plan.income) * 1000) / 10 : 0;
  const balanceLine = dailyBalance(s, m);
  const upTo = m === today ? dayOf(todayISO()) : daysIn(m);
  const cumul = dailyCumulative(s.tx, m).slice(0, upTo);
  const budget = plan.spendRows.reduce((x, r) => x + r.avail, 0);
  const pace = cumul.map((_, i) => Math.round((budget * (i + 1)) / daysIn(m)));
  const notStarted = !s.months.includes(today);
  const prev = [...s.months].filter((x) => x < today).sort().pop();
  const carryNow = prev ? s.accounts.filter((a) => !a.archived).reduce((x, a) => x + accountMonth(s, a, prev).closing, 0) : 0;
  const allocRows = [...plan.spendRows].sort((a, b) => b.avail - a.avail).slice(0, 4);
  const prevRec = [...s.months].filter((x) => x < m).sort().pop();
  const start = (mk: string) => navigation.navigate('StartMonth', { month: mk });

  const quick = (Icon: LucideIcon, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={19} color={C.navy} strokeWidth={2.3} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink }}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 60 }}>
        <Pressable onPress={() => { tap(); navigation.navigate('Profile'); }} accessibilityLabel="Profile" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LinearGradient colors={['#3A4E93', '#18224D']} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: '#fff' }}>{initials(s.profile.name)}</Text>
          </LinearGradient>
          <View>
            <T v="caption">{greeting()}</T>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, letterSpacing: -0.2 }}>{firstName(s.profile.name)}</Text>
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn Icon={Search} label="Search" size={38} onPress={() => navigation.navigate('Search')} />
          <IconBtn Icon={Bell} label="Reminders" size={38} onPress={() => navigation.navigate('Notifications')} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
        <MonthFilter onStart={start} />
      </View>

      {notStarted && (
        <Rise>
          <Pressable onPress={() => { tap(); start(today); }} accessibilityRole="button"
            style={({ pressed }) => [card, { marginTop: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
              <CalendarPlus size={19} color="#fff" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="title">Start {monthName(today)}</T>
              <T v="caption" style={{ marginTop: 1 }}>{prev ? `Carry ${rs(carryNow)} in banks and allocation leftovers from ${monthName(prev)}` : 'Begin a new monthly record'}</T>
            </View>
            <ArrowRight size={18} color={C.navy} strokeWidth={2.4} />
          </Pressable>
        </Rise>
      )}

      <Rise delay={40}>
        <LinearGradient colors={['#26387E', '#121A3E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 18, marginTop: 12, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -90, top: -110, backgroundColor: 'rgba(130,150,255,0.14)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.72)' }}>Bank balance · {monthName(m)}</Text>
            <Pressable onPress={() => { tap(); s.toggleHidden(); }} accessibilityRole="button" accessibilityLabel={s.hidden ? 'Show amounts' : 'Hide amounts'} hitSlop={10}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', opacity: pressed ? 0.7 : 1 })}>
              {s.hidden ? <EyeOff size={14} color="#fff" strokeWidth={2.2} /> : <Eye size={14} color="#fff" strokeWidth={2.2} />}
              <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: '#fff' }}>{s.hidden ? 'Show' : 'Hide'}</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6, gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <BigMoney value={closing} size={32} color="#fff" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                <Pill text={s.hidden ? 'this month' : `${closing - opening >= 0 ? '+' : '−'}${compact(Math.abs(closing - opening))} this month`} tone="glass" dir={closing >= opening ? 'up' : 'down'} />
                {opening && !s.hidden ? <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: 'rgba(255,255,255,0.6)' }}>from {compact(opening)}</Text> : null}
              </View>
            </View>
            <Spark values={balanceLine.slice(0, upTo)} color="#9FB2FF" width={84} height={38} />
          </View>
          <View style={{ flexDirection: 'row', marginTop: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 10 }}>
            {([['In', rs(plan.income), ArrowDownLeft], ['Out', rs(plan.spent), ArrowUpRight], ['Kept', `${savedPct}%`, TrendingUp]] as [string, string, LucideIcon][]).map(([l, v, I], i) => (
              <View key={l} style={{ flex: 1, minWidth: 0, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.1)' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <I size={12} color="rgba(255,255,255,0.6)" strokeWidth={2.4} />
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.6)' }} numberOfLines={1}>{l}</Text>
                </View>
                <View style={{ marginTop: 3 }}><Amt style={{ fontFamily: F.bold, fontSize: 14, color: '#fff' }}>{i < 2 ? compactOr(v, i === 0 ? plan.income : plan.spent) : v}</Amt></View>
              </View>
            ))}
          </View>
          {plan.income > 0 && (
            <Text style={{ fontFamily: F.med, fontSize: 11.5, color: 'rgba(255,255,255,0.6)', marginTop: 10 }}>
              Goal is to keep {s.profile.goalPct}% · {savedPct >= s.profile.goalPct ? 'on track' : `${Math.round((s.profile.goalPct - savedPct) * 10) / 10}% short`}
            </Text>
          )}
        </LinearGradient>
      </Rise>

      <Rise delay={80}>
        <Card style={{ marginTop: 12, flexDirection: 'row', paddingVertical: 14 }} pad={8}>
          {quick(Minus, 'Expense', () => navigation.navigate('Add', { type: 'out' }))}
          {quick(ArrowDownLeft, 'Income', () => navigation.navigate('Add', { type: 'in' }))}
          {quick(ArrowLeftRight, 'Transfer', () => navigation.navigate('Add', { type: 'transfer' }))}
          {quick(HandCoins, 'Lending', () => navigation.navigate('Lending'))}
        </Card>
      </Rise>

      <Section title="Net worth" action="Insights" onAction={() => navigation.navigate('Insights')} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <BigMoney value={nw.total} size={26} />
          <T v="caption">end of {monthName(m)}</T>
        </View>
        <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 3, marginTop: 12, backgroundColor: C.mist }}>
          {[[nw.banks, C.navy], [nw.inv, '#6E80C4'], [nw.owedToMe, '#B7C2E6']].filter(([v]) => (v as number) > 0).map(([v, c], i) => (
            <View key={i} style={{ flex: v as number, backgroundColor: c as string, borderRadius: 2 }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          {[['Banks', nw.banks, C.navy, 'Wallet'], ['Investments', nw.inv, '#6E80C4', 'Investments'], ['Lent out', nw.owedToMe - nw.iOwe, '#B7C2E6', 'Lending']].map(([l, v, c, to]) => (
            <Pressable key={l as string} style={{ flex: 1, minWidth: 0 }} onPress={() => { tap(); navigation.navigate(to as string); }} accessibilityRole="button">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: c as string }} />
                <T v="caption">{l as string}</T>
              </View>
              <View style={{ marginTop: 2 }}><Amt style={{ fontFamily: F.bold, fontSize: 14, color: (v as number) < 0 ? C.down : C.ink }}>{compact(v as number, s.hidden)}</Amt></View>
            </Pressable>
          ))}
        </View>
      </Card>

      <Section title="Bank accounts" action="Manage" onAction={() => navigation.navigate('Wallet', { tab: 'accounts' })} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {accounts.map((a, i) => {
          const d = a.closing - a.opening;
          return (
            <View key={a.acc.id}>
              {i > 0 && <Divider inset={50} />}
              <Pressable onPress={() => { tap(); navigation.navigate('Account', { id: a.acc.id }); }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                <IconCircle Icon={Landmark} size={38} square />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="title" numberOfLines={1}>{a.acc.name}</T>
                  <T v="caption" numberOfLines={1} style={{ marginTop: 1 }}>{a.acc.type}{a.acc.last4 ? ` ·· ${a.acc.last4}` : ''} · opened {compact(a.opening, s.hidden)}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{rs(a.closing)}</Amt>
                  {!s.hidden && <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: d > 0 ? C.up : d < 0 ? C.down : C.ink3, marginTop: 1 }}>{d > 0 ? '+' : d < 0 ? '−' : ''}{compact(Math.abs(d))}</Text>}
                </View>
              </Pressable>
            </View>
          );
        })}
      </Card>

      <Section title="Allocations" action="All" onAction={() => navigation.navigate('Plan')} />
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 2 }}>
        {allocRows.length ? allocRows.map((r, i) => (
          <View key={r.a.id}>{i > 0 && <Divider inset={50} />}<AllocItem r={r} onPress={() => navigation.navigate('Allocation', { id: r.a.id })} /></View>
        )) : <Empty Icon={ChartLine} title="No allocations yet" action="Create one" onAction={() => navigation.navigate('EditAlloc')} />}
      </Card>

      {cumul.some((v) => v > 0) && (
        <>
          <Section title="Spending pace" />
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View>
                <T v="caption">Spent by {fmtDay(`${m}-${String(upTo).padStart(2, '0')}`)}</T>
                <BigMoney value={cumul[cumul.length - 1] ?? 0} size={22} style={{ marginTop: 2 }} />
              </View>
              {budget > 0 && <Pill text={`${Math.round(((cumul[cumul.length - 1] ?? 0) / budget) * 100)}% of ${compact(budget, s.hidden)}`} tone={(cumul[cumul.length - 1] ?? 0) > budget ? 'down' : 'mut'} />}
            </View>
            <View style={{ marginTop: 12 }}>
              <LineChart height={130}
                series={[{ name: 'Spent', values: cumul, color: C.navy, area: true }, ...(budget ? [{ name: 'Even pace', values: pace, color: '#9AA6C8', dashed: true }] : [])]}
                labels={cumul.map((_, i) => String(i + 1))} tipLabel={(i) => `By ${fmtDay(`${m}-${String(i + 1).padStart(2, '0')}`)}`} />
            </View>
            <View style={{ marginTop: 10 }}><Legend items={[{ label: 'Spent so far', color: C.navy }, ...(budget ? [{ label: 'Even pace of plan', color: '#9AA6C8', dashed: true }] : [])]} /></View>
          </Card>
        </>
      )}

      {big.length > 0 && (
        <>
          <Section title="Biggest spends" action="All" onAction={() => navigation.navigate('Activity', { sort: 'high' })} />
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {big.map((t, i) => (
              <View key={t.id}>
                {i > 0 && <Divider inset={40} />}
                <Pressable onPress={() => { tap(); navigation.navigate('Activity', { focus: t.id }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: i === 0 ? C.navy : C.mist, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, fontSize: 12.5, color: i === 0 ? '#fff' : C.ink2 }}>{i + 1}</Text></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="title" numberOfLines={1}>{t.title}</T>
                    <T v="caption">{fmtDay(t.date)} · {Math.round((t.amount / Math.max(1, plan.spent)) * 100)}% of spending</T>
                  </View>
                  <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{rs(t.amount)}</Amt>
                </Pressable>
              </View>
            ))}
          </Card>
        </>
      )}

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <Pressable onPress={() => { tap(); navigation.navigate('Investments'); }} style={({ pressed }) => [card, { flex: 1, minWidth: 0, padding: 14, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconCircle Icon={TrendingUp} size={34} square />
            <Pill text={`${inv.pct >= 0 ? '+' : ''}${Math.round(inv.pct * 10) / 10}%`} tone={inv.gain >= 0 ? 'up' : 'down'} />
          </View>
          <T v="caption" style={{ marginTop: 10 }}>Investments</T>
          <View style={{ marginTop: 1 }}><Amt style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{rs(inv.current)}</Amt></View>
        </Pressable>
        <Pressable onPress={() => { tap(); navigation.navigate('Lending'); }} style={({ pressed }) => [card, { flex: 1, minWidth: 0, padding: 14, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconCircle Icon={HandCoins} size={34} square />
            {lend.iOwe > 0 ? <Pill text={`owe ${compact(lend.iOwe, s.hidden)}`} tone="down" /> : null}
          </View>
          <T v="caption" style={{ marginTop: 10 }}>To collect</T>
          <View style={{ marginTop: 1 }}><Amt style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{rs(lend.owedToMe)}</Amt></View>
        </Pressable>
      </View>

      <Section title="Recent" action="See all" onAction={() => navigation.navigate('Activity')} />
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {recent.length ? recent.map((t, i) => (
          <View key={t.id}>
            {i > 0 && <Divider inset={52} />}
            <TxRow t={t} onPress={() => navigation.navigate('Activity', { focus: t.id })} />
          </View>
        )) : (
          <Empty Icon={Receipt} title={`Nothing in ${monthLabel(m)} yet`} sub={plan.carry ? `${rs(plan.carry)} carried into your allocations. Add your salary to plan the month.` : 'Add your salary first, then split it across your allocations.'}
            action="Add income" onAction={() => navigation.navigate('Add', { type: 'in' })} />
        )}
      </Card>
      {prevRec && <T v="caption" style={{ textAlign: 'center', marginTop: 14 }}>Carried from {monthName(prevRec)} into this month: {rs(opening)} in banks</T>}
    </Screen>
  );
}
