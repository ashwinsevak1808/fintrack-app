import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Archive, Check, Trash2 } from 'lucide-react-native';
import { Allocation, AllocKind } from '../types';
import { C, COLOR_KEYS, ColorKey, PALETTE } from '../theme';
import { monthKey, todayISO, uid } from '../lib/format';
import { ICONS, ICON_KEYS } from '../lib/icons';
import { useStore } from '../store';
import { FormScroll, KeyboardLift } from '../ui/keyboard';
import { Button, Field, Header, Choice, Sheet, T, tap } from '../ui/kit';
import { AllocListRow } from '../ui/parts';
import { Glow } from '../ui/brand';

export function EditAllocScreen({ navigation, route }: any) {
  const s = useStore();
  const existing = s.allocs.find((a) => a.id === route.params?.id);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<AllocKind>(existing?.kind ?? 'spend');
  const [amount, setAmount] = useState(existing ? String(existing.monthly || '') : '');
  const [color, setColor] = useState<ColorKey>(existing?.color ?? COLOR_KEYS[s.allocs.length % COLOR_KEYS.length]);
  const [icon, setIcon] = useState(existing?.icon ?? 'wallet');
  const [confirm, setConfirm] = useState<'archive' | 'delete' | null>(null);
  const used = existing ? s.tx.filter((t) => t.alloc === existing.id).length : 0;

  const monthly = Number(amount || 0);
  const draft: Allocation = {
    id: existing?.id ?? uid(), name: name.trim() || 'New allocation', icon, color, kind, monthly,
    since: existing?.since ?? monthKey(todayISO()),
  };
  const preview = { a: draft, carry: 0, planned: monthly, sweptIn: 0, avail: monthly, spent: 0, left: monthly, pct: 0, swept: 0 };

  const save = () => {
    if (!name.trim()) return;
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
                  style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.navy : C.surface, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                  <Icon size={21} color={on ? '#fff' : C.ink2} strokeWidth={2} />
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
        <Button title={existing ? 'Save changes' : 'Create allocation'} disabled={!name.trim()} onPress={save} />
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
