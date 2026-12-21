import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Archive, Check } from 'lucide-react-native';
import { Allocation, AllocKind } from '../types';
import { C, COLOR_KEYS, ColorKey, PALETTE } from '../theme';
import { monthKey, todayISO, uid } from '../lib/format';
import { ICONS, ICON_KEYS } from '../lib/icons';
import { useStore } from '../store';
import { Button, Field, Header, Segmented, Sheet, T, tap } from '../ui/kit';
import { AllocCard } from '../ui/parts';

export function EditAllocScreen({ navigation, route }: any) {
  const s = useStore();
  const existing = s.allocs.find((a) => a.id === route.params?.id);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<AllocKind>(existing?.kind ?? 'spend');
  const [amount, setAmount] = useState(existing ? String(existing.monthly || '') : '');
  const [color, setColor] = useState<ColorKey>(existing?.color ?? COLOR_KEYS[s.allocs.length % COLOR_KEYS.length]);
  const [icon, setIcon] = useState(existing?.icon ?? 'wallet');
  const [confirm, setConfirm] = useState(false);

  const monthly = Number(amount || 0);
  const draft: Allocation = {
    id: existing?.id ?? uid(), name: name.trim() || 'New allocation', icon, color, kind, monthly,
    since: existing?.since ?? monthKey(todayISO()),
  };
  const preview = { a: draft, planned: monthly, spent: 0, left: monthly, pct: 0, swept: 0 };

  const save = () => {
    if (!name.trim()) return;
    s.saveAlloc({ ...draft, name: name.trim() });
    navigation.goBack();
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title={existing ? 'Edit allocation' : 'New allocation'} onBack={() => navigation.goBack()} close />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 18 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: 'center', paddingVertical: 6 }}>
          <AllocCard r={preview} width={210} />
        </View>

        <Field label="Name" value={name} onChangeText={setName} placeholder="Business, Learning, Travel…" maxLength={28} />

        <View>
          <T v="caption" style={{ marginBottom: 8 }}>Type</T>
          <Segmented items={[['spend', 'Spending'], ['save', 'Savings'], ['invest', 'Investment']]} value={kind} onChange={setKind} />
          <T v="caption" style={{ marginTop: 8 }}>
            {kind === 'spend' ? 'Money you plan to spend. Whatever is left at month end can move to savings or investments.' : 'Money you put aside. It builds up month after month.'}
          </T>
        </View>

        <Field label="Every month" value={amount} onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 8))} placeholder="10000" numeric prefix="₹" />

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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {ICON_KEYS.map((k) => {
              const Icon = ICONS[k];
              const on = k === icon;
              return (
                <Pressable key={k} onPress={() => { tap(); setIcon(k); }} accessibilityLabel={k} accessibilityState={{ selected: on }}
                  style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? PALETTE[color].solid : C.surface, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                  <Icon size={21} color={on ? '#fff' : C.ink2} strokeWidth={2} />
                </Pressable>
              );
            })}
          </View>
        </View>

        {existing && (
          <Button title="Archive allocation" kind="danger" size="md" Icon={Archive} onPress={() => setConfirm(true)} />
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface }}>
        <Button title={existing ? 'Save changes' : 'Create allocation'} color={PALETTE[color].b} disabled={!name.trim()} onPress={save} />
      </View>

      <Sheet visible={confirm} onClose={() => setConfirm(false)}>
        <T v="h2">Archive {existing?.name}?</T>
        <T v="label" style={{ marginTop: 6 }}>It stops getting money from next month. Past entries and months keep it.</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Button title="Cancel" kind="outline" style={{ flex: 1 }} onPress={() => setConfirm(false)} />
          <Button title="Archive" style={{ flex: 1 }} onPress={() => { setConfirm(false); s.archiveAlloc(existing!.id); navigation.navigate('Tabs'); }} />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
