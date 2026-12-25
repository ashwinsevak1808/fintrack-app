import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import { ChevronLeft, FileDown } from 'lucide-react-native';
import { CatId } from '../types';
import { CATS } from '../data/seed';
import { C, F } from '../theme';
import { Range, dailyCumulative, inRange, monthPlan, monthSeries, summary, weekly } from '../lib/calc';
import { compact, daysIn, dayOf, fmtDay, fyLabel, fyMonths, fyStartYear, monthKey, monthLabel, monthShort, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, Avatar, Bar, Card, Divider, IconBtn, IconCircle, Rise, Section, Stat, T, UnderlineTabs, tap, useRupees, Header } from '../ui/kit';
import { Glow } from '../ui/brand';
import { BarChart, Donut, Legend, LineChart } from '../ui/charts';
import { CAT_ICON, MonthFilter } from '../ui/parts';
import { MoneyTree } from '../ui/tree';
import { buildTree } from '../lib/tree';

const SHADES = ['#1F2D66', '#5B6FB4', '#9FB0E3', '#2E3F86', '#7E90CC', '#545C78', '#B9C5EC', '#3A4E93'];
type Kind = 'month' | 'fy' | 'life';

export function InsightsScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const [kind, setKind] = useState<Kind>('month');
  const [sel, setSel] = useState<number | null>(null);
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
  // Payees you spent the most with in this period.
  const places = (() => {
    const m = new Map<string, { name: string; total: number; n: number; cat: CatId }>();
    for (const t of tx) {
      if (t.dir !== 'out') continue;
      const k = t.title.trim().toLowerCase();
      const g = m.get(k) ?? { name: t.title.trim(), total: 0, n: 0, cat: t.cat };
      g.total += t.amount; g.n++; m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.total - a.total).slice(0, 8);
  })();
  const people = Object.entries(sum.byPerson).sort((a, b) => b[1].amount - a[1].amount).slice(0, 5);
  const top = tx.filter((t) => t.dir === 'out').sort((a, b) => b.amount - a.amount).slice(0, 5);
  const label = kind === 'month' ? monthLabel(s.month) : kind === 'fy' ? fyLabel(fy) : 'All time';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <Header title="Insights" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
          right={<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><MonthFilter short onStart={(m) => navigation.navigate('StartMonth', { month: m })} /><IconBtn Icon={FileDown} label="PDF report" onPress={() => navigation.navigate('Report')} /></View>} />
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
              <View style={{ alignItems: 'center' }}>
                <Donut parts={[...byAlloc, { value: Math.max(0, unalloc), color: '#E1E5EE' }]} size={168} stroke={20} active={sel} onSelect={setSel}>
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.ink3 }} numberOfLines={1}>{sel !== null ? (byAlloc[sel]?.a.name ?? 'No allocation') : 'Spent'}</Text>
                  <Text style={{ fontFamily: F.bold, fontSize: 19, color: C.ink, letterSpacing: -0.4 }}>{compact(sel !== null ? (byAlloc[sel]?.value ?? unalloc) : sum.tout, s.hidden)}</Text>
                  {sel !== null && <Text style={{ fontFamily: F.bold, fontSize: 11, color: C.navy }}>{Math.round(((byAlloc[sel]?.value ?? unalloc) / Math.max(1, sum.tout)) * 100)}%</Text>}
                </Donut>
              </View>
              <View style={{ marginTop: 14 }}>
                {[...byAlloc.map((x, i) => ({ key: x.a.id, name: x.a.name, value: x.value, color: x.color, i, id: x.a.id as string | null })), ...(unalloc > 0 ? [{ key: 'none', name: 'No allocation', value: unalloc, color: '#C9D0E0', i: byAlloc.length, id: null }] : [])].map((x, k) => (
                  <Pressable key={x.key} onPress={() => { tap(); setSel(sel === x.i ? null : x.i); }} onLongPress={() => x.id && navigation.navigate('Allocation', { id: x.id })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 10, backgroundColor: sel === x.i ? C.bg : 'transparent', borderTopWidth: k && sel !== x.i && sel !== x.i - 1 ? StyleSheet.hairlineWidth : 0, borderTopColor: C.line }}>
                    <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: x.color }} />
                    <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13, color: C.ink }} numberOfLines={1}>{x.name}</Text>
                    <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.ink3, width: 40, textAlign: 'right' }}>{Math.round((x.value / Math.max(1, sum.tout)) * 100)}%</Text>
                    <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.ink, minWidth: 70, textAlign: 'right' }}>{compact(x.value, s.hidden)}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          </>
        )}

        {tx.length > 0 && (
          <>
            <Section title="Money tree" />
            <Card pad={0} style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
              <MoneyTree nodes={buildTree(tx, s.accounts, s.allocs)} onEntry={(id) => navigation.navigate('Activity', { focus: id })} />
            </Card>
          </>
        )}

        {cats.length > 0 && (
          <>
            <Section title="By category" />
            <Card style={{ gap: 14 }}>
              {cats.map(([c, v]) => (
                <Pressable key={c} accessibilityRole="button" onPress={() => navigation.navigate('Entries', { scope: { title: CATS[c].name, sub: 'Every entry in this category', cat: c } })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <IconCircle Icon={CAT_ICON[c]} size={30} square />
                    <T v="title" style={{ flex: 1 }}>{CATS[c].name}</T>
                    <Amt style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{rs(v)}</Amt>
                  </View>
                  <Bar pct={(v / catMax) * 100} color={C.navy} height={6} />
                </Pressable>
              ))}
            </Card>
          </>
        )}

        {places.length > 0 && (
          <>
            <Section title="Where you spent the most" />
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {places.map((p, i) => (
                <Pressable key={p.name} onPress={() => navigation.navigate('Tabs', { screen: 'Activity', params: { q: p.name } })} accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: i < 3 ? C.navy : C.mist, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.bold, fontSize: 12, color: i < 3 ? '#fff' : C.navy }}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="title" numberOfLines={1}>{p.name}</T>
                    <T v="caption">{p.n} {p.n === 1 ? 'time' : 'times'} · {CATS[p.cat].name}</T>
                  </View>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{rs(p.total)}</Amt>
                </Pressable>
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
                    <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(t.amount)}</Amt>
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
                    <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(v.amount)}</Amt>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
    </View>
  );
}
