import React, { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { setStatusBarStyle } from 'expo-status-bar';
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, CalendarPlus, Check, CreditCard, Eye, EyeOff, HandCoins, Landmark, MessageSquareText, Minus, PieChart, Receipt, Search, TrendingUp,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F, NAVY, card } from '../theme';
import {
  accountMonth, byDateDesc, dailyBalance, dailyCumulative, inRange, investTotals, lendingTotals, monthPlan, netWorth,
} from '../lib/calc';
import { compact, daysIn, daysUntil, dayOf, firstName, fmtDay, greeting, initials, monthKey, monthLabel, monthName, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, BigMoney, Card, Divider, Empty, IconCircle, Pill, Rise, Section, Spring, T, tap, useRupees } from '../ui/kit';
import { AllocItem, CAT_ICON, MonthFilter, TxRow } from '../ui/parts';
import { dueText } from './BillsScreen';
import { BankMark } from '../ui/brand';
import { SliverScreen, SwipeRow, useUndo } from '../ui/ds';
import { Legend, LineChart, Spark } from '../ui/charts';

export function HomeScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const { undoable, node: undoBar } = useUndo();
  useFocusEffect(useCallback(() => { setStatusBarStyle('light'); return () => setStatusBarStyle('dark'); }, []));

  // Full figures where there is room, short ones (1.2L) in the three-column strip so nothing gets cut.
  const compactOr = (full: string, n: number) => (s.hidden ? full : n >= 1_00_000 ? compact(n) : full);
  const m = s.month;
  const today = monthKey(todayISO());
  const plan = monthPlan(s, m);
  const monthTx = inRange(s.tx, { kind: 'month', month: m });
  const recent = [...monthTx].sort(byDateDesc).slice(0, 6);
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
  const hasIncome = s.tx.some((t) => t.dir === 'in');
  const setup = accounts.length === 0 || s.allocs.length === 0 || !hasIncome;
  const spark = balanceLine.slice(0, upTo);
  const hasSpark = spark.some((v) => v !== spark[0]);

  const dueBills = (s.bills ?? []).filter((b) => !b.paused && daysUntil(b.next) <= 10).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 4);

  const quick = (Icon: LucideIcon, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: NAVY[50], alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={19} color={C.navy} strokeWidth={2.3} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink }}>{label}</Text>
    </Pressable>
  );

  const step = (done: boolean, n: number, title: string, sub: string, onPress: () => void, last?: boolean) => (
    <View key={title}>
      <Pressable onPress={() => { tap(); onPress(); }} disabled={done} accessibilityRole="button" accessibilityState={{ checked: done }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.upBg : C.navy }}>
          {done ? <Check size={16} color={C.up} strokeWidth={3} /> : <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: '#fff' }}>{n}</Text>}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="title" style={done ? { color: C.ink3, textDecorationLine: 'line-through' } : undefined}>{title}</T>
          <T v="caption" style={{ marginTop: 1 }}>{sub}</T>
        </View>
        {!done && <ArrowRight size={17} color={C.navy} strokeWidth={2.4} />}
      </Pressable>
      {!last && <Divider inset={44} />}
    </View>
  );

  const pinnedRight = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <MonthFilter onStart={start} dark short />
      <Spring onPress={() => { tap(); navigation.navigate('Search'); }} accessibilityRole="button" accessibilityLabel="Search" scaleTo={0.9}
        style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
        <Search size={18} color="#fff" strokeWidth={2.3} />
      </Spring>
    </View>
  );

  const expanded = (
    <Pressable onPress={() => { tap(); navigation.navigate('Profile'); }} accessibilityLabel="Profile" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: '#fff' }}>{s.profile.name ? initials(s.profile.name) : 'Me'}</Text>
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>{greeting()}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: '#fff', letterSpacing: -0.2 }}>{s.profile.name ? firstName(s.profile.name) : 'Welcome'}</Text>
      </View>
    </Pressable>
  );

  const collapsed = (
    <View>
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: 'rgba(255,255,255,0.65)' }}>Net worth</Text>
      <Amt style={{ fontFamily: F.bold, fontSize: 18, color: '#fff', letterSpacing: -0.4 }}>{rs(nw.total)}</Amt>
    </View>
  );

  // Net worth first; what it is made of right under it, each part opening its own screen.
  const parts = ([
    ['Banks', nw.banks, Landmark, () => navigation.navigate('Wallet', { tab: 'accounts' })],
    ['Invested', nw.inv, TrendingUp, () => navigation.navigate('Investments')],
    ...(nw.owedToMe - nw.iOwe !== 0 ? [['To collect', nw.owedToMe - nw.iOwe, HandCoins, () => navigation.navigate('Lending')]] : []),
    ...(nw.cards > 0 ? [['Card dues', -nw.cards, CreditCard, () => navigation.navigate('Wallet', { tab: 'cards' })]] : []),
  ] as [string, number, LucideIcon, () => void][]);

  const hero = (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.72)' }}>Net worth · {monthName(m)}</Text>
        <Pressable onPress={() => { tap(); s.toggleHidden(); }} accessibilityRole="button" accessibilityLabel={s.hidden ? 'Show amounts' : 'Hide amounts'} hitSlop={10}
          style={({ pressed }) => ({ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)', opacity: pressed ? 0.7 : 1 })}>
          {s.hidden ? <EyeOff size={14} color="#fff" strokeWidth={2.2} /> : <Eye size={14} color="#fff" strokeWidth={2.2} />}
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6, gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <BigMoney value={nw.total} size={36} color="#fff" />
          {accounts.length > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Pill text={s.hidden ? 'banks this month' : `${closing - opening >= 0 ? '+' : '−'}${compact(Math.abs(closing - opening))} in banks this month`} tone="glass" dir={closing >= opening ? 'up' : 'down'} />
            </View>
          )}
        </View>
        {hasSpark && <Spark values={spark} color="#9FB2FF" width={84} height={38} />}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {parts.map(([l, v, I, go]) => (
          <Pressable key={l} onPress={() => { tap(); go(); }} accessibilityRole="button" accessibilityLabel={l}
            style={({ pressed }) => ({ flexGrow: 1, flexBasis: '45%', minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, paddingHorizontal: 10,
              borderRadius: 12, backgroundColor: pressed ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.08)' })}>
            <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <I size={14} color="#fff" strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: 'rgba(255,255,255,0.6)' }} numberOfLines={1}>{l}</Text>
              <Amt style={{ fontFamily: F.bold, fontSize: 13.5, color: '#fff' }}>{compactOr(rs(v), Math.abs(v))}</Amt>
            </View>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => { tap(); navigation.navigate('Insights'); }} accessibilityRole="button" accessibilityLabel="Insights"
        style={({ pressed }) => ({ flexDirection: 'row', marginTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 10, opacity: pressed ? 0.75 : 1 })}>
        {([['In', rs(plan.income), ArrowDownLeft], ['Out', rs(plan.spent), ArrowUpRight], ['Kept', `${savedPct}%`, TrendingUp]] as [string, string, LucideIcon][]).map(([l, v, I], i) => (
          <View key={l} style={{ flex: 1, minWidth: 0, paddingHorizontal: i ? 12 : 2, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.1)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <I size={12} color="rgba(255,255,255,0.6)" strokeWidth={2.4} />
              <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.6)' }} numberOfLines={1}>{l} · {monthName(m).slice(0, 3)}</Text>
            </View>
            <View style={{ marginTop: 3 }}><Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: '#fff' }}>{i < 2 ? compactOr(v, i === 0 ? plan.income : plan.spent) : v}</Amt></View>
          </View>
        ))}
      </Pressable>
    </View>
  );

  return (
    <SliverScreen expanded={expanded} collapsed={collapsed} right={pinnedRight} hero={hero} overlay={undoBar}>
      <View style={{ paddingHorizontal: 20 }}>
        <Rise>
          <Card style={{ marginTop: 12, flexDirection: 'row', paddingVertical: 14 }} pad={8}>
            {quick(Minus, 'Expense', () => navigation.navigate('Add', { type: 'out' }))}
            {quick(ArrowDownLeft, 'Income', () => navigation.navigate('Add', { type: 'in' }))}
            {quick(ArrowLeftRight, 'Transfer', () => navigation.navigate('Add', { type: 'transfer' }))}
            {quick(Receipt, 'Bills', () => navigation.navigate('Bills'))}
            {quick(HandCoins, 'Lent', () => navigation.navigate('Lending'))}
          </Card>
        </Rise>

        {!(s.seen ?? []).length && (
          <Rise delay={20}>
            <Pressable onPress={() => { tap(); navigation.navigate('Import'); }} accessibilityRole="button"
              style={({ pressed }) => ({ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.navy, opacity: pressed ? 0.9 : 1 })}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
                <MessageSquareText size={18} color="#fff" strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: '#fff' }}>Fetch from bank SMS</Text>
                <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.7)' }} numberOfLines={2}>Or a statement PDF. Read on this phone, reviewed before saving.</Text>
              </View>
              <ArrowRight size={17} color="#fff" strokeWidth={2.4} />
            </Pressable>
          </Rise>
        )}

        {setup && (
          <Rise delay={40}>
            <Section title="Get started" />
            <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 2 }}>
              {step(accounts.length > 0, 1, 'Add a bank account', 'Where your salary lands, and any others', () => navigation.navigate('Wallet', { tab: 'accounts', add: Date.now() }))}
              {step(s.allocs.length > 0, 2, 'Create an allocation', 'A pot for each kind of spending, e.g. Family', () => navigation.navigate('EditAlloc'))}
              {step(hasIncome, 3, 'Add your income', 'Your salary or any money coming in', () => navigation.navigate('Add', { type: 'in' }), true)}
            </Card>
          </Rise>
        )}

        {notStarted && !setup && (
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

        {dueBills.length > 0 && (
          <>
            <Section title="Bills due soon" action="All bills" onAction={() => navigation.navigate('Bills')} />
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {dueBills.map((b, i) => (
                <Pressable key={b.id} onPress={() => { tap(); navigation.navigate('Bills'); }} accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <IconCircle Icon={CAT_ICON[b.cat]} size={36} square />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="title" numberOfLines={1}>{b.name}</T>
                    <T v="caption">{dueText(b.next)}{b.autopay ? ' · Autopay' : ''}</T>
                  </View>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(b.amount)}</Amt>
                </Pressable>
              ))}
            </Card>
          </>
        )}

        {accounts.length > 0 && (
          <>
            <Section title="Bank accounts" action="Manage" onAction={() => navigation.navigate('Wallet', { tab: 'accounts' })} />
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {accounts.map((a, i) => {
                const d = a.closing - a.opening;
                return (
                  <View key={a.acc.id}>
                    {i > 0 && <Divider inset={54} />}
                    <Pressable onPress={() => { tap(); navigation.navigate('Account', { id: a.acc.id }); }}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                      <BankMark name={a.acc.name} size={42} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T v="title" numberOfLines={1}>{a.acc.name}</T>
                        <T v="caption" numberOfLines={1} style={{ marginTop: 1 }}>{a.acc.type}{a.acc.last4 ? ` ·· ${a.acc.last4}` : ''}</T>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{rs(a.closing)}</Amt>
                        {!s.hidden && d !== 0 && <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: d > 0 ? C.up : C.down, marginTop: 1 }}>{d > 0 ? '+' : '−'}{compact(Math.abs(d))}</Text>}
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          </>
        )}

        {s.allocs.length > 0 && (
          <>
            <Section title="Allocations" action="All" onAction={() => navigation.navigate('Plan')} />
            <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 2 }}>
              {allocRows.length ? allocRows.map((r, i) => (
                <View key={r.a.id}>{i > 0 && <Divider inset={50} />}<AllocItem r={r} onPress={() => navigation.navigate('Allocation', { id: r.a.id })} /></View>
              )) : <Empty Icon={PieChart} title="Nothing planned this month" action="Plan the month" onAction={() => navigation.navigate('PlanMonth', { month: m })} />}
            </Card>
          </>
        )}

        {cumul.some((v) => v > 0) && (
          <>
            <Section title="Spending pace" action="Insights" onAction={() => navigation.navigate('Insights')} />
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
              {inv.current > 0 && <Pill text={`${inv.pct >= 0 ? '+' : ''}${Math.round(inv.pct * 10) / 10}%`} tone={inv.gain >= 0 ? 'up' : 'down'} />}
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

        <Section title="Recent" action={recent.length ? 'See all' : undefined} onAction={() => navigation.navigate('Activity')} />
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {recent.length ? recent.map((t, i) => (
            <View key={t.id}>
              {i > 0 && <Divider inset={68} />}
              <SwipeRow onDelete={() => undoable(`Deleted “${t.title}”`, () => s.removeTx(t.id))}>
                <View style={{ paddingHorizontal: 16 }}><TxRow t={t} onPress={() => navigation.navigate('Activity', { focus: t.id })} /></View>
              </SwipeRow>
            </View>
          )) : (
            <Empty Icon={Receipt} title={`Nothing in ${monthLabel(m)} yet`}
              sub={plan.carry ? `${rs(plan.carry)} carried into your allocations. Add your salary to plan the month.` : 'Entries you add show up here. Swipe one left to delete it.'}
              action="Add an entry" onAction={() => navigation.navigate('Add', { type: hasIncome ? 'out' : 'in' })} />
          )}
        </Card>
        {prevRec && accounts.length > 0 && <T v="caption" style={{ textAlign: 'center', marginTop: 14 }}>Carried from {monthName(prevRec)} into this month: {rs(opening)} in banks</T>}
      </View>
    </SliverScreen>
  );
}
