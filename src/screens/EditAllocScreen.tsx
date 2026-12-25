import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Archive, Check, Trash2 } from 'lucide-react-native';
import { Allocation, AllocKind } from '../types';
import { C, COLOR_KEYS, ColorKey, F, PALETTE } from '../theme';
import { monthKey, todayISO, uid } from '../lib/format';
import { ICON_SET, iconOf } from '../lib/icons';
import { monthPlan } from '../lib/calc';
import { useStore } from '../store';
import { FormScroll, KeyboardLift } from '../ui/keyboard';
import { Button, Field, Header, Choice, Sheet, T, tap, useRupees } from '../ui/kit';
import { AllocListRow } from '../ui/parts';
import { Glow } from '../ui/brand';

export function EditAllocScreen({ navigation, route }: any) {
  const s = useStore();
  const existing = s.allocs.find((a) => a.id === route.params?.id);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<AllocKind>(existing?.kind ?? 'spend');
  const [amount, setAmount] = useState(existing ? String(existing.monthly || '') : '');
  const [color, setColor] = useState<ColorKey>(existing?.color ?? COLOR_KEYS[s.allocs.length % COLOR_KEYS.length]);
  const [icon, setIcon] = useState(existing?.icon ?? 'family');
  const rs = useRupees();
  const [confirm, setConfirm] = useState<'archive' | 'delete' | null>(null);
  const used = existing ? s.tx.filter((t) => t.alloc === existing.id).length : 0;

  const monthly = Number(amount || 0);
  const draft: Allocation = {
    id: existing?.id ?? uid(), name: name.trim() || 'New allocation', icon, color, kind, monthly,
    since: existing?.since ?? monthKey(todayISO()),
  };
  const preview = { a: draft, carry: 0, planned: monthly, sweptIn: 0, avail: monthly, spent: 0, left: monthly, pct: 0, swept: 0 };

  // Is the plan more than you earn? Uses your monthly salary from Profile, else this month's (or last month's) income.
  const plan = monthPlan(s, s.month);
  const prevIncome = monthPlan(s, (() => { const [y, m] = s.month.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; })()).income;
  const income = s.profile.salary || plan.income || prevIncome;
  const others = s.allocs.filter((a) => !a.archived && a.id !== existing?.id).reduce((x, a) => x + (a.monthly || 0), 0);
  const free = income - others;
  const over = income > 0 && monthly > free;
  const blocked = over && !s.profile.planOver;

  const save = () => {
    if (!name.trim() || blocked) return;
    s.saveAlloc({ ...draft, name: name.trim() });
    navigation.goBack();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
      <KeyboardLift style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title={existing ? 'Edit allocation' : 'New allocation'} onBack={() => navigation.goBack()} close />
      </View>
      <FormScroll contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 18 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <AllocListRow r={preview} />

        <Field label="Name" value={name} onChangeText={setName} placeholder="Business, Learning, Travel…" maxLength={28} />

        <View>
          <T v="caption" style={{ marginBottom: 8 }}>Type</T>
          <Choice items={[['spend', 'Spending'], ['save', 'Savings'], ['invest', 'Investment']]} value={kind} onChange={setKind} />
          <T v="caption" style={{ marginTop: 8 }}>
            {kind === 'spend' ? 'Money you plan to spend. Whatever is left at month end can move to savings or investments.' : 'Money you put aside. It builds up month after month.'}
          </T>
        </View>

        <View style={{ gap: 10 }}>
          <Field label="Every month" value={amount} onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 8))} placeholder="10000" numeric prefix="₹"
            hint={income > 0 ? `${rs(Math.max(0, free))} of your ${rs(income)} income is not planned yet` : 'Add your monthly salary in Profile to check plans against it'} />
          {over && (
            <View style={{ padding: 12, borderRadius: 10, backgroundColor: blocked ? C.downBg : C.mist, gap: 4 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 13, color: blocked ? C.down : C.navy }}>
                {rs(monthly - Math.max(0, free))} more than your income
              </Text>
              <T v="caption">{blocked ? 'Lower the amount, or tick the box below to plan more than you earn (from savings, a bonus or credit).' : 'Allowed: allocations can add up to more than your income.'}</T>
            </View>
          )}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!s.profile.planOver }} onPress={() => { tap(); s.setProfile({ ...s.profile, planOver: !s.profile.planOver }); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
            <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: s.profile.planOver ? C.navy : 'transparent', borderWidth: s.profile.planOver ? 0 : 2, borderColor: '#B5BDD0' }}>
              {s.profile.planOver && <Check size={14} color="#fff" strokeWidth={3} />}
            </View>
            <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13.5, color: C.ink }}>Allow allocations to add up to more than my monthly income</Text>
          </Pressable>
        </View>

        <View>
          <T v="caption" style={{ marginBottom: 10 }}>Colour</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {COLOR_KEYS.map((k) => (
              <Pressable key={k} onPress={() => { tap(); setColor(k); }} accessibilityLabel={k} accessibilityState={{ selected: k === color }}
                style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: PALETTE[k].solid, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: k === color ? C.ink : 'transparent' }}>
                {k === color && <Check size={18} color="#fff" strokeWidth={3} />}
              </Pressable>
            ))}
          </View>
        </View>

        <View>
          <T v="caption" style={{ marginBottom: 10 }}>Icon</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
            {ICON_SET.map(([k, Icon, label]) => {
              const on = k === icon;
              return (
                <Pressable key={k} onPress={() => { tap(); setIcon(k); }} accessibilityLabel={label} accessibilityState={{ selected: on }}
                  style={({ pressed }) => ({ width: '25%', padding: 4, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                  <View style={{ height: 64, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: on ? C.navy : C.surface }}>
                    <Icon size={20} color={on ? '#fff' : C.navy} strokeWidth={2.2} />
                    <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 11, color: on ? '#fff' : C.ink2 }}>{label}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {existing && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Archive" kind="tonal" size="md" Icon={Archive} style={{ flex: 1 }} onPress={() => setConfirm('archive')} />
            <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }} onPress={() => setConfirm('delete')} />
          </View>
        )}
      </FormScroll>
      <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
        <Button title={existing ? 'Save changes' : 'Create allocation'} disabled={!name.trim() || blocked} onPress={save} />
      </View>

      <Sheet visible={!!confirm} onClose={() => setConfirm(null)}>
        <T v="h2">{confirm === 'delete' ? 'Delete' : 'Archive'} {existing?.name}?</T>
        <T v="label" style={{ marginTop: 6 }}>
          {confirm === 'delete'
            ? `It is removed from every month's plan.${used ? ` Its ${used} ${used === 1 ? 'entry stays' : 'entries stay'}, without an allocation.` : ''} This can't be undone.`
            : 'It stops getting money from next month. Past entries and months keep it.'}
        </T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Button title="Cancel" kind="tonal" style={{ flex: 1 }} onPress={() => setConfirm(null)} />
          {confirm === 'delete'
            ? <Button title="Delete" Icon={Trash2} color={C.down} style={{ flex: 1 }} onPress={() => { setConfirm(null); s.removeAlloc(existing!.id); navigation.navigate('Tabs'); }} />
            : <Button title="Archive" style={{ flex: 1 }} onPress={() => { setConfirm(null); s.archiveAlloc(existing!.id); navigation.navigate('Tabs'); }} />}
        </View>
      </Sheet>
      </KeyboardLift>
    </SafeAreaView>
    </View>
  );
}
