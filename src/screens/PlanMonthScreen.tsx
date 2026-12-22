import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Minus, Plus, Sparkles } from 'lucide-react-native';
import { C, F, shadow } from '../theme';
import { monthPlan, plannedFor, summary, inRange } from '../lib/calc';
import { compact, monthName } from '../lib/format';
import { useStore } from '../store';
import { FormScroll, KeyboardLift, announceFocus } from '../ui/keyboard';
import { Glow } from '../ui/brand';
import { Amt, Button, Divider, Header, T, inputStyle, tap, thud, useRupees } from '../ui/kit';
import { AllocIcon, KIND_LABEL } from '../ui/parts';

const STEP = 1000;

export function PlanMonthScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const month: string = route.params?.month ?? s.month;
  const base = monthPlan(s, month);
  const list = s.allocs.filter((a) => !a.archived || month < a.archived || base.rows.some((r) => r.a.id === a.id));
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(list.map((a) => [a.id, plannedFor(s, month, a)])));

  // Before salary arrives, plan against last month's income so the numbers still mean something.
  const prev = [...s.months].filter((m) => m < month).sort().pop();
  const expected = base.income || (prev ? summary(inRange(s.tx, { kind: 'month', month: prev })).tin - summary(inRange(s.tx, { kind: 'month', month: prev })).opening : 0);
  const estimated = !base.income && expected > 0;
  const total = Object.values(vals).reduce((x, v) => x + v, 0);
  const free = expected - total;
  const set = (id: string, v: number) => setVals((o) => ({ ...o, [id]: Math.max(0, Math.min(99_999_999, Math.round(v))) }));
  const firstPot = list.find((a) => a.kind === 'save') ?? list.find((a) => a.kind === 'invest');
  const save = () => { s.setPlan(month, vals); thud(); navigation.goBack(); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
      <KeyboardLift style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title={`Plan ${monthName(month)}`} onBack={() => navigation.goBack()} close />
      </View>

      <LinearGradient colors={['#26387E', '#121A3E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ marginHorizontal: 20, marginTop: 4, borderRadius: 14, padding: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{free < 0 ? 'Planned more than income by' : free === 0 ? 'Every rupee has a job' : 'Still to allocate'}</Text>
            <Amt style={{ fontFamily: F.bold, fontSize: 28, color: free < 0 ? '#FFB3C1' : '#fff', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{rs(Math.abs(free))}</Amt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{estimated ? 'Expected income' : 'Income'}</Text>
            <Amt style={{ fontFamily: F.bold, fontSize: 16, color: '#fff' }}>{rs(expected)}</Amt>
          </View>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 12, overflow: 'hidden' }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, expected ? (total / expected) * 100 : 0)}%`, backgroundColor: free < 0 ? '#FFB3C1' : '#9FB2FF' }} />
        </View>
        <Text style={{ fontFamily: F.med, fontSize: 11.5, color: 'rgba(255,255,255,0.6)', marginTop: 8 }}>
          {estimated ? `No income added for ${monthName(month)} yet, so this uses ${monthName(prev!)}'s.` : `${rs(total)} planned across ${list.filter((a) => (vals[a.id] ?? 0) > 0).length} allocations`}
          {base.carry ? ` ${rs(base.carry)} is already carried in.` : ''}
        </Text>
        {free > 0 && firstPot && (
          <Pressable onPress={() => { tap(); set(firstPot.id, (vals[firstPot.id] ?? 0) + free); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, alignSelf: 'flex-start', height: 30, paddingHorizontal: 12, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <Sparkles size={13} color="#fff" strokeWidth={2.2} />
            <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: '#fff' }}>Put {compact(free, s.hidden)} into {firstPot.name}</Text>
          </Pressable>
        )}
      </LinearGradient>

      <FormScroll contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, ...shadow }}>
          {list.map((a, i) => {
            const v = vals[a.id] ?? 0;
            const share = expected ? Math.round((v / expected) * 100) : 0;
            return (
              <View key={a.id}>
                {i > 0 && <Divider inset={48} />}
                <View style={{ paddingVertical: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <AllocIcon a={a} size={36} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T v="title" numberOfLines={1}>{a.name}</T>
                      <T v="caption" numberOfLines={1}>{KIND_LABEL[a.kind]}</T>
                    </View>
                    <View style={{ height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: C.mist, justifyContent: 'center' }}>
                      <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: C.navy }}>{share}%</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, marginLeft: 46 }}>
                    <Pressable onPress={() => { tap(); set(a.id, v - STEP); }} accessibilityLabel={`Less for ${a.name}`} hitSlop={4}
                      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 10, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}>
                      <Minus size={15} color={C.ink} strokeWidth={2.6} />
                    </Pressable>
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: v ? C.navy : C.line, height: 34 }}>
                      <Text style={{ fontFamily: F.bold, fontSize: 16, color: v ? C.ink : C.ink3, marginRight: 2 }}>₹</Text>
                      <TextInput underlineColorAndroid="transparent" value={String(v)} keyboardType="number-pad" accessibilityLabel={`Amount for ${a.name}`} selectTextOnFocus onFocus={announceFocus}
                        onChangeText={(t) => set(a.id, Number(t.replace(/\D/g, '') || 0))}
                        style={[inputStyle, { flex: 1, minWidth: 0, fontFamily: F.bold, fontSize: 16, color: C.ink, textAlign: 'center', paddingVertical: 0 }]} />
                    </View>
                    <Pressable onPress={() => { tap(); set(a.id, v + STEP); }} accessibilityLabel={`More for ${a.name}`} hitSlop={4}
                      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 10, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}>
                      <Plus size={15} color="#fff" strokeWidth={2.6} />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
        <Pressable onPress={() => { tap(); setVals(Object.fromEntries(list.map((a) => [a.id, a.monthly]))); }} style={{ alignSelf: 'center', padding: 12 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.navy }}>Reset to each allocation's monthly amount</Text>
        </Pressable>
      </FormScroll>

      <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
        <Button title={free < 0 && !estimated ? `Save anyway · over by ${compact(-free, s.hidden)}` : 'Save plan'} Icon={Check} onPress={save} />
      </View>
      </KeyboardLift>
    </SafeAreaView>
    </View>
  );
}
