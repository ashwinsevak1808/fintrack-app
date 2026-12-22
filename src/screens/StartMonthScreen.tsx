import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Landmark } from 'lucide-react-native';
import { C, F, PALETTE, shadow } from '../theme';
import { accountMonth, allocRow, isActive } from '../lib/calc';
import { compact, inr, monthLabel, monthName } from '../lib/format';
import { iconOf } from '../lib/icons';
import { useStore } from '../store';
import { FormScroll, KeyboardLift } from '../ui/keyboard';
import { Glow } from '../ui/brand';
import { Amt, Button, Card, Chip, Divider, Field, Header, Label, Section, T, thud, useRupees } from '../ui/kit';
import { AllocIcon } from '../ui/parts';

export function StartMonthScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const month: string = route.params?.month;
  const from = [...s.months].filter((m) => m < month).sort().pop() ?? null;
  const pots = s.allocs.filter((a) => a.kind !== 'spend' && isActive(a, month));
  const accounts = s.accounts.filter((a) => !a.archived);

  // Leftovers before any earlier end-of-month moves, so starting again can change them.
  const rows = useMemo(() => (from ? s.allocs.filter((a) => a.kind === 'spend').map((a) => {
    const r = allocRow(s, a, from);
    return { a, left: r.carry + r.planned - r.spent };
  }).filter((x) => Math.round(x.left) !== 0) : []), [from]);
  const earlier = from ? s.sweeps.filter((x) => x.month === from) : [];
  const [dest, setDest] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => {
    const prev = r.left > 0 ? earlier.find((x) => x.from === r.a.id)?.to : earlier.find((x) => x.to === r.a.id)?.from;
    return [r.a.id, prev ?? ''];
  })));
  const carried = Object.fromEntries(accounts.map((a) => [a.id, from ? accountMonth(s, a, from).closing : a.opening]));
  const [bal, setBal] = useState<Record<string, string>>(() => Object.fromEntries(accounts.map((a) => [a.id, String(Math.round(carried[a.id]))])));

  const moves = rows.filter((r) => dest[r.a.id]).map((r) => (r.left > 0
    ? { from: r.a.id, to: dest[r.a.id], amount: r.left }
    : { from: dest[r.a.id], to: r.a.id, amount: -r.left }));
  const carryAlloc = rows.filter((r) => !dest[r.a.id]).reduce((x, r) => x + r.left, 0);
  const bankTotal = accounts.reduce((x, a) => x + Number(bal[a.id] || 0), 0);
  const planTotal = s.allocs.filter((a) => isActive(a, month)).reduce((x, a) => x + (s.plans[month]?.[a.id] ?? a.monthly), 0);

  const start = () => {
    const openings: Record<string, number> = {};
    for (const a of accounts) {
      const v = Number(bal[a.id] || 0);
      if (Math.round(v) !== Math.round(carried[a.id])) openings[a.id] = v;
    }
    s.startMonth({ month, from, moves, openings });
    thud();
    navigation.replace('PlanMonth', { month, fresh: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
      <KeyboardLift style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title="New month" onBack={() => navigation.goBack()} close />
      </View>
      <FormScroll contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={['#26387E', '#121A3E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 14, padding: 18 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.65)' }}>{from ? `Carrying forward from ${monthLabel(from)}` : 'First record'}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 24, color: '#fff', letterSpacing: -0.5, marginTop: 4 }}>Start {monthLabel(month)}</Text>
          <View style={{ flexDirection: 'row', marginTop: 14, gap: 10 }}>
            {[['Banks', bankTotal], ['Allocations', carryAlloc], ['To plan', planTotal]].map(([l, v]) => (
              <View key={l as string} style={{ flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 10, padding: 10 }}>
                <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.6)' }} numberOfLines={1}>{l as string}</Text>
                <Amt style={{ fontFamily: F.bold, fontSize: 14, color: '#fff', marginTop: 3 }}>{(v as number) >= 1_00_000 && !s.hidden ? compact(v as number) : rs(v as number)}</Amt>
              </View>
            ))}
          </View>
        </LinearGradient>

        <Section title="Opening balances" />
        <T v="caption" style={{ marginTop: -4, marginBottom: 10 }}>Each account starts {monthName(month)} with what it closed at. Change a number if the bank app says something else.</T>
        <Card>
          {accounts.map((a, i) => (
            <View key={a.id} style={{ marginTop: i ? 16 : 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Landmark size={14} color={C.navy} strokeWidth={2.3} />
                <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{a.name}</Text>
              </View>
              <Field label={from ? `Closed ${monthName(from)} at ₹${inr(carried[a.id])}` : 'Balance today'} prefix="₹" value={bal[a.id]} keyboard="number-pad"
                onChangeText={(v) => setBal((b) => ({ ...b, [a.id]: v.replace(/[^\d]/g, '') }))}
                hint={Number(bal[a.id] || 0) !== Math.round(carried[a.id]) ? `Corrected by ${rs(Number(bal[a.id] || 0) - carried[a.id])}` : undefined} />
            </View>
          ))}
        </Card>

        {rows.length > 0 && (
          <>
            <Section title="Allocation leftovers" />
            <T v="caption" style={{ marginTop: -4, marginBottom: 10 }}>Keep what is left in the same allocation, or move it. Overspends can be covered from a pot.</T>
            <View style={{ gap: 10 }}>
              {rows.map((r) => {
                const over = r.left < 0;
                return (
                  <View key={r.a.id} style={[{ backgroundColor: C.surface, borderRadius: 14, padding: 14 }, shadow]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <AllocIcon a={r.a} size={36} />
                      <View style={{ flex: 1 }}>
                        <T v="title">{r.a.name}</T>
                        <T v="caption">{over ? `Went over in ${monthName(from!)}` : `Left in ${monthName(from!)}`}</T>
                      </View>
                      <Amt style={{ fontFamily: F.bold, fontSize: 15, color: over ? C.down : C.up }}>{over ? '−' : '+'}{rs(Math.abs(r.left))}</Amt>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                      <Chip label={over ? 'Carry the overspend' : `Carry into ${monthName(month)}`} on={!dest[r.a.id]} onPress={() => setDest((d) => ({ ...d, [r.a.id]: '' }))} />
                      {pots.map((p) => (
                        <Chip key={p.id} label={over ? `Cover from ${p.name}` : `Move to ${p.name}`} Icon={iconOf(p.icon)}
                          on={dest[r.a.id] === p.id} onPress={() => setDest((d) => ({ ...d, [r.a.id]: p.id }))} />
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {moves.length > 0 && (
          <Card style={{ marginTop: 12 }}>
            <Label>Moves at the end of {from && monthName(from)}</Label>
            {moves.map((m, i) => (
              <View key={i}>
                {i > 0 && <Divider />}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
                  <T v="label" style={{ flex: 1 }} numberOfLines={1}>{s.allocs.find((a) => a.id === m.from)?.name}</T>
                  <ArrowRight size={14} color={C.ink3} />
                  <T v="label" style={{ flex: 1 }} numberOfLines={1}>{s.allocs.find((a) => a.id === m.to)?.name}</T>
                  <Amt style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{rs(m.amount)}</Amt>
                </View>
              </View>
            ))}
          </Card>
        )}
      </FormScroll>
      <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
        <Button title={`Start ${monthName(month)} and plan it`} Icon={ArrowRight} onPress={start} />
      </View>
      </KeyboardLift>
    </SafeAreaView>
    </View>
  );
}
