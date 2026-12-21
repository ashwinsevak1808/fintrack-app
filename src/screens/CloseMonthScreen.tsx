import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PartyPopper } from 'lucide-react-native';
import { C, F, PALETTE, shadow } from '../theme';
import { monthPlan } from '../lib/calc';
import { monthName } from '../lib/format';
import { useStore } from '../store';
import { BigMoney, Button, Chip, Header, Sheet, T, thud, useRupees } from '../ui/kit';
import { AllocIcon } from '../ui/parts';
import { iconOf } from '../lib/icons';

export function CloseMonthScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const month: string = route.params?.month ?? s.month;
  const plan = monthPlan(s, month);
  const pots = s.allocs.filter((a) => a.kind !== 'spend' && (!a.archived || month < a.archived));
  // Use the leftover as it was before any earlier close of this month.
  const rows = plan.spendRows.map((r) => ({ ...r, left: r.left + r.swept }));
  const withLeft = rows.filter((r) => r.left > 0);
  const over = rows.filter((r) => r.left < 0);
  const earlier = Object.fromEntries(s.sweeps.filter((x) => x.month === month).map((x) => [x.from, x.to]));
  const [dest, setDest] = useState<Record<string, string>>(() => Object.fromEntries(withLeft.map((r) => [r.a.id, earlier[r.a.id] ?? pots[0]?.id ?? ''])));
  const [done, setDone] = useState(false);
  const total = withLeft.reduce((x, r) => x + r.left, 0);
  const byPot = pots.map((p) => ({ p, amount: withLeft.filter((r) => dest[r.a.id] === p.id).reduce((x, r) => x + r.left, 0) }));

  const confirm = () => {
    s.closeMonth(month, withLeft.map((r) => ({ from: r.a.id, to: dest[r.a.id], amount: r.left })).filter((m) => m.to));
    thud();
    setDone(true);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title={`Close ${monthName(month)}`} onBack={() => navigation.goBack()} close />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 6, gap: 12 }} showsVerticalScrollIndicator={false}>
        <View style={{ borderRadius: 26, padding: 20, backgroundColor: PALETTE.emerald.soft }}>
          <T v="label" style={{ color: PALETTE.emerald.b }}>Left over in spending allocations</T>
          <BigMoney value={total} size={36} color={PALETTE.emerald.b} style={{ marginTop: 4 }} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {byPot.filter((x) => x.amount > 0).map(({ p, amount }) => {
              const Icon = iconOf(p.icon);
              return (
                <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 10, borderRadius: 15, backgroundColor: '#fff' }}>
                  <Icon size={14} color={PALETTE[p.color].solid} strokeWidth={2.4} />
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.ink }}>{rs(amount)} → {p.name}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {withLeft.length === 0 && <T v="label">No allocation has money left this month.</T>}

        {withLeft.map((r) => (
          <View key={r.a.id} style={[{ backgroundColor: C.surface, borderRadius: 22, padding: 16 }, shadow]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <AllocIcon a={r.a} size={42} />
              <View style={{ flex: 1 }}>
                <T v="title">{r.a.name}</T>
                <T v="caption">{rs(r.spent)} spent of {rs(r.planned)}</T>
              </View>
              <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.up }}>{rs(r.left)}</Text>
            </View>
            <T v="caption" style={{ marginTop: 14, marginBottom: 8 }}>Move to</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {pots.map((p) => (
                <Chip key={p.id} label={p.name} Icon={iconOf(p.icon)} color={PALETTE[p.color].solid} on={dest[r.a.id] === p.id}
                  onPress={() => setDest((d) => ({ ...d, [r.a.id]: p.id }))} />
              ))}
              <Chip label="Keep" on={!dest[r.a.id]} onPress={() => setDest((d) => ({ ...d, [r.a.id]: '' }))} />
            </View>
          </View>
        ))}

        {over.length > 0 && (
          <View style={{ borderRadius: 20, padding: 14, backgroundColor: C.downBg }}>
            <T v="title" style={{ color: C.down }}>Went over</T>
            {over.map((r) => (
              <T key={r.a.id} v="label" style={{ color: C.down, marginTop: 4 }}>{r.a.name}: {rs(-r.left)} more than planned</T>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface }}>
        <Button title={plan.closed ? 'Update and close' : `Close ${monthName(month)}`} color={PALETTE.emerald.b} onPress={confirm} />
        {plan.closed && <Button title="Reopen month" kind="ghost" size="md" style={{ marginTop: 8 }} onPress={() => { s.reopenMonth(month); navigation.goBack(); }} />}
      </View>

      <Sheet visible={done} onClose={() => navigation.goBack()}>
        <View style={{ alignItems: 'center', paddingVertical: 6 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: PALETTE.emerald.soft, alignItems: 'center', justifyContent: 'center' }}>
            <PartyPopper size={30} color={PALETTE.emerald.solid} strokeWidth={2} />
          </View>
          <T v="h1" style={{ marginTop: 14 }}>{monthName(month)} closed</T>
          <T v="label" style={{ marginTop: 4, textAlign: 'center' }}>
            {byPot.filter((x) => x.amount > 0).map(({ p, amount }) => `${rs(amount)} to ${p.name}`).join(' · ') || 'Nothing moved'}
          </T>
          <Button title="Done" style={{ marginTop: 20, alignSelf: 'stretch' }} onPress={() => { setDone(false); navigation.goBack(); }} />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
