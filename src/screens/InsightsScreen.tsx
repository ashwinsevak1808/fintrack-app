import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { CatId } from '../types';
import { CATS } from '../data/seed';
import { C, F } from '../theme';
import { Range, dailyCumulative, inRange, monthPlan, monthSeries, summary, weekly } from '../lib/calc';
import { compact, daysIn, dayOf, fmtDay, fyLabel, fyMonths, fyStartYear, monthKey, monthLabel, monthShort, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Avatar, Bar, Card, Divider, IconBtn, Rise, Section, Stat, T, UnderlineTabs, tap, useRupees } from '../ui/kit';
import { BarChart, Donut, Legend, LineChart } from '../ui/charts';
import { MonthFilter } from '../ui/parts';

const SHADES = ['#1F2D66', '#7E90CC', '#C5CFEC', '#3A4E93', '#A3B1DE', '#545C78', '#5B6FB4', '#DDE3F3'];
type Kind = 'month' | 'fy' | 'life';

export function InsightsScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const [kind, setKind] = useState<Kind>('month');
  const fy = fyStartYear(s.month + '-01');
  const range: Range = kind === 'month' ? { kind: 'month', month: s.month } : kind === 'fy' ? { kind: 'fy', year: fy } : { kind: 'life' };
  const tx = inRange(s.tx, range);
  const sum = summary(tx);
  const kept = sum.tin ? Math.round(((sum.tin - sum.tout) / sum.tin) * 1000) / 10 : 0;

  const months = kind === 'fy' ? fyMonths(fy).filter((m) => s.months.includes(m)) : [...s.months].sort();
  const series = monthSeries(s, months);

  const today = monthKey(todayISO());
  const upTo = s.month === today ? dayOf(todayISO()) : daysIn(s.month);
  const cumul = dailyCumulative(s.tx, s.month).slice(0, upTo);
  const plan = monthPlan(s, s.month);
  const budget = plan.spendRows.reduce((x, r) => x + r.avail, 0);
  const pace = cumul.map((_, i) => Math.round((budget * (i + 1)) / daysIn(s.month)));

  const byAlloc = s.allocs.map((a, i) => ({ a, value: sum.byAlloc[a.id] ?? 0 })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value)
    .map((x, i) => ({ ...x, color: SHADES[i % SHADES.length] }));
  const unalloc = sum.tout - byAlloc.reduce((x, y) => x + y.value, 0);
  const cats = (Object.entries(sum.byCat) as [CatId, number][]).sort((a, b) => b[1] - a[1]);
  const catMax = Math.max(1, ...cats.map(([, v]) => v));
  const people = Object.entries(sum.byPerson).sort((a, b) => b[1].amount - a[1].amount).slice(0, 5);
  const top = tx.filter((t) => t.dir === 'out').sort((a, b) => b.amount - a.amount).slice(0, 5);
  const label = kind === 'month' ? monthLabel(s.month) : kind === 'fy' ? fyLabel(fy) : 'All time';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {navigation.canGoBack() && <IconBtn Icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />}
            <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.ink, letterSpacing: -0.5 }}>Insights</Text>
          </View>
          <MonthFilter onStart={(m) => navigation.navigate('StartMonth', { month: m })} />
        </View>
        <UnderlineTabs value={kind} onChange={setKind} items={[['month', 'Month'], ['fy', 'Financial year'], ['life', 'All time']]} />

        <Rise>
          <Card style={{ marginTop: 16 }}>
            <T v="caption">{label}</T>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
              <Stat label="Money in" value={rs(sum.tin)} tone="up" />
              <Stat label="Money out" value={rs(sum.tout)} />
              <Stat label="Kept" value={`${kept}%`} sub={`goal ${s.profile.goalPct}%`} tone={kept >= s.profile.goalPct ? 'up' : 'down'} />
            </View>
          </Card>
        </Rise>

        {kind === 'month' ? (
          cumul.some((v) => v > 0) && (
            <>
              <Section title="Spending pace" />
              <Card>
                <LineChart height={150} series={[{ name: 'Spent', values: cumul, color: C.navy, area: true }, ...(budget ? [{ name: 'Even pace', values: pace, color: '#9AA6C8', dashed: true }] : [])]}
                  labels={cumul.map((_, i) => String(i + 1))} tipLabel={(i) => `By ${fmtDay(`${s.month}-${String(i + 1).padStart(2, '0')}`)}`} />
                <View style={{ marginTop: 10 }}><Legend items={[{ label: 'Spent so far', color: C.navy }, ...(budget ? [{ label: `Even pace of ${compact(budget, s.hidden)}`, color: '#9AA6C8', dashed: true }] : [])]} /></View>
              </Card>
              <Section title="By week" />
              <Card>
                <BarChart height={120} data={weekly(tx).map((w) => ({ label: w.label, values: [w.value] }))} colors={[C.navy]} names={['Spent']} />
              </Card>
            </>
          )
        ) : (
          <>
            <Section title="Money in and out" />
            <Card>
              {series.length ? (
                <>
                  <BarChart height={140} data={series.map((x) => ({ label: monthShort(x.m), values: [x.tin, x.tout] }))} colors={[C.navy, '#B7C2E6']} names={['In', 'Out']} />
                  <View style={{ marginTop: 10 }}><Legend items={[{ label: 'Money in', color: C.navy }, { label: 'Money out', color: '#B7C2E6' }]} /></View>
                </>
              ) : <T v="label">No months recorded in {label}.</T>}
            </Card>
            {series.length > 0 && (
              <>
                <Section title="Bank balance at month end" />
                <Card>
                  <LineChart height={140} series={[{ name: 'Banks', values: series.map((x) => x.bank), color: C.navy, area: true }, { name: 'Kept that month', values: series.map((x) => x.net), color: '#9AA6C8', dashed: true }]}
                    labels={series.map((x) => monthShort(x.m))} tipLabel={(i) => monthLabel(series[i].m)} />
                  <View style={{ marginTop: 10 }}><Legend items={[{ label: 'Bank balance', color: C.navy }, { label: 'Kept that month', color: '#9AA6C8', dashed: true }]} /></View>
                </Card>
              </>
            )}
          </>
        )}

        {byAlloc.length > 0 && (
          <>
            <Section title="By allocation" />
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Donut parts={[...byAlloc, { value: Math.max(0, unalloc), color: '#E1E5EE' }]} size={118} stroke={14}>
                  <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{compact(sum.tout, s.hidden)}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 10, color: C.ink3 }}>spent</Text>
                </Donut>
                <View style={{ flex: 1, gap: 8 }}>
                  {byAlloc.slice(0, 5).map((x) => (
                    <Pressable key={x.a.id} onPress={() => { tap(); navigation.navigate('Allocation', { id: x.a.id }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: x.color }} />
                      <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: C.ink }} numberOfLines={1}>{x.a.name}</Text>
                      <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.ink2 }}>{Math.round((x.value / Math.max(1, sum.tout)) * 100)}%</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </Card>
          </>
        )}

        {cats.length > 0 && (
          <>
            <Section title="By category" />
            <Card style={{ gap: 14 }}>
              {cats.map(([c, v]) => (
                <View key={c}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <T v="title">{CATS[c].name}</T>
                    <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{rs(v)}</Text>
                  </View>
                  <Bar pct={(v / catMax) * 100} color={C.navy} height={6} />
                </View>
              ))}
            </Card>
          </>
        )}

        {top.length > 0 && (
          <>
            <Section title="Largest spends" action="All" onAction={() => navigation.navigate('Activity', { sort: 'high' })} />
            <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {top.map((t, i) => (
                <View key={t.id}>
                  {i > 0 && <Divider />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 }}>
                    <Text style={{ width: 24, fontFamily: F.bold, fontSize: 13, color: C.ink3 }}>{i + 1}</Text>
                    <View style={{ flex: 1 }}><T v="title" numberOfLines={1}>{t.title}</T><T v="caption">{fmtDay(t.date)}</T></View>
                    <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(t.amount)}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}

        {people.length > 0 && (
          <>
            <Section title="Where family money went" />
            <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {people.map(([p, v], i) => (
                <View key={p}>
                  {i > 0 && <Divider inset={48} />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                    <Avatar name={p} size={36} />
                    <View style={{ flex: 1 }}><T v="title">{p}</T>{v.note ? <T v="caption" numberOfLines={1}>{v.note}</T> : null}</View>
                    <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(v.amount)}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
