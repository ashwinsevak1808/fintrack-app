import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { CatId } from '../types';
import { CATS } from '../data/seed';
import { C, F, PALETTE } from '../theme';
import { Range, byDateDesc, inRange, summary } from '../lib/calc';
import { compact, fmtDay, fyLabel, fyStartYear, monthName, pct1 } from '../lib/format';
import { useStore } from '../store';
import { Avatar, BigMoney, Card, Divider, IconCircle, Pill, Screen, Bar, Section, Segmented, T, TitleBar, useRupees } from '../ui/kit';
import { CAT_ICON } from '../ui/parts';

type Span = 'month' | 'fy' | 'life';

function Donut({ parts, size = 132, stroke = 16 }: { parts: { value: number; color: string }[]; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const gap = parts.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.mist} strokeWidth={stroke} fill="none" />
      <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
        {parts.map((p, i) => {
          const len = Math.max(0, (p.value / total) * circ - gap);
          const el = <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={p.color} strokeWidth={stroke} fill="none" strokeDasharray={`${len} ${circ}`} strokeDashoffset={-offset} />;
          offset += (p.value / total) * circ;
          return el;
        })}
      </G>
    </Svg>
  );
}

export function InsightsScreen() {
  const s = useStore();
  const rs = useRupees();
  const [span, setSpan] = useState<Span>('month');
  const fy = fyStartYear(s.month + '-01');
  const range: Range = span === 'month' ? { kind: 'month', month: s.month } : span === 'fy' ? { kind: 'fy', year: fy } : { kind: 'life' };
  const tx = inRange(s.tx, range);
  const sum = summary(tx);
  const label = span === 'month' ? monthName(s.month) : span === 'fy' ? fyLabel(fy) : 'all time';

  const cats = (Object.entries(sum.byCat) as [CatId, number][]).sort((a, b) => b[1] - a[1]);
  const incomes = tx.filter((t) => t.dir === 'in').reduce<Record<string, number>>((m, t) => ((m[t.cat] = (m[t.cat] ?? 0) + t.amount), m), {});
  const people = Object.entries(sum.byPerson).sort((a, b) => b[1].amount - a[1].amount);
  const big = tx.filter((t) => t.dir === 'out').sort((a, b) => b.amount - a.amount || byDateDesc(a, b)).slice(0, 5);
  const familyTotal = people.reduce((s2, [, p]) => s2 + p.amount, 0);
  const kept = pct1(sum.left, sum.tin);
  const months = new Set(tx.map((t) => t.date.slice(0, 7))).size || 1;

  return (
    <Screen>
      <TitleBar title="Insights" />
      <Segmented items={[['month', 'Month'], ['fy', 'Fiscal year'], ['life', 'Lifetime']]} value={span} onChange={setSpan} />

      <View style={{ marginTop: 24 }}>
        <T v="h1">Where it went</T>
        <T v="caption" style={{ marginTop: 4 }}>Spending in {label}</T>
      </View>

      <Card style={{ marginTop: 16 }}>
        {cats.length === 0 ? <T v="label">No spending recorded for {label}.</T> : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              <Donut parts={cats.map(([c, v]) => ({ value: v, color: CATS[c].color }))} />
              <View style={{ position: 'absolute', alignItems: 'center' }}>
                <T v="caption">Spent</T>
                <Text style={{ fontFamily: F.med, fontSize: 15, color: C.ink, fontVariant: ['tabular-nums'] }}>{compact(sum.tout, s.hidden)}</Text>
              </View>
            </View>
            <View style={{ flex: 1, gap: 9 }}>
              {cats.map(([c, v]) => (
                <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: CATS[c].color }} />
                  <T v="label" style={{ flex: 1, color: C.ink }} numberOfLines={1}>{CATS[c].name}</T>
                  <T v="caption" style={{ color: C.ink2, fontVariant: ['tabular-nums'] }}>{pct1(v, sum.tout)}%</T>
                </View>
              ))}
            </View>
          </View>
        )}
      </Card>

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <Card style={{ flex: 1 }} pad={14}>
          <T v="caption">Kept</T>
          <Text style={{ fontFamily: F.bold, fontSize: 26, color: kept >= 20 ? C.up : kept < 0 ? C.down : C.ink, marginTop: 4 }}>{s.hidden ? '••' : kept}%</Text>
          <Pill text={kept >= 20 ? 'On goal' : 'Below 20% goal'} tone={kept >= 20 ? 'up' : 'warn'} dir={kept >= 20 ? 'up' : 'down'} style={{ marginTop: 8 }} />
        </Card>
        <Card style={{ flex: 1 }} pad={14}>
          <T v="caption">Avg spend / month</T>
          <Text style={{ fontFamily: F.bold, fontSize: 24, color: C.ink, marginTop: 4, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>{rs(Math.round(sum.tout / months))}</Text>
          <T v="caption" style={{ marginTop: 10 }}>{months} {months === 1 ? 'month' : 'months'} of data</T>
        </Card>
      </View>

      {Object.keys(sum.byAlloc).length > 0 && (
        <>
          <Section title="By allocation" />
          <Card>
            <View style={{ gap: 14 }}>
              {Object.entries(sum.byAlloc).sort((a, b) => b[1] - a[1]).map(([id, v]) => {
                const a = s.allocs.find((x) => x.id === id);
                const col = a ? PALETTE[a.color] : null;
                return (
                  <View key={id}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 10, height: 10, borderRadius: 4, backgroundColor: col?.solid ?? C.steel }} />
                        <T v="title">{a?.name ?? 'Other'}</T>
                      </View>
                      <T v="num">{rs(v)}</T>
                    </View>
                    <Bar pct={(v / (sum.tout || 1)) * 100} color={col?.solid ?? C.steel} track={col?.soft ?? C.mist} height={10} />
                  </View>
                );
              })}
            </View>
          </Card>
        </>
      )}

      <Section title="Money in" />
      <Card>
        <BigMoney value={sum.tin} size={30} decimals={false} />
        <View style={{ marginTop: 14, gap: 14 }}>
          {Object.entries(incomes).sort((a, b) => b[1] - a[1]).map(([c, v]) => (
            <View key={c}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 }}>
                <T v="label" style={{ color: C.ink }}>{CATS[c as CatId].name}</T>
                <T v="num">{rs(v)}</T>
              </View>
              <Bar pct={(v / (sum.tin || 1)) * 100} color={c === 'salary' ? C.navy : C.up} height={8} />
            </View>
          ))}
          {sum.tin === 0 && <T v="label">No income recorded for {label}.</T>}
        </View>
      </Card>

      {people.length > 0 && (
        <>
          <Section title="To family" />
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {people.map(([name, p], i) => (
              <View key={name}>
                {i > 0 && <Divider inset={52} />}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }}>
                  <Avatar name={name} />
                  <View style={{ flex: 1 }}>
                    <T v="title">{name}</T>
                    <T v="caption" numberOfLines={1}>{p.note ?? ''}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T v="num">{rs(p.amount)}</T>
                    <T v="caption">{pct1(p.amount, familyTotal)}%</T>
                  </View>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}

      {big.length > 0 && (
        <>
          <Section title="Biggest moves" />
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {big.map((t, i) => (
              <View key={t.id}>
                {i > 0 && <Divider inset={52} />}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }}>
                  <View style={{ width: 40, alignItems: 'center' }}>
                    <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.steel }}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T v="title" numberOfLines={1}>{t.title}</T>
                    <T v="caption">{fmtDay(t.date)} · {pct1(t.amount, sum.tout)}% of spend</T>
                  </View>
                  <IconCircle Icon={CAT_ICON[t.cat]} size={28} />
                  <T v="num" style={{ minWidth: 76, textAlign: 'right' }}>{rs(t.amount)}</T>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
