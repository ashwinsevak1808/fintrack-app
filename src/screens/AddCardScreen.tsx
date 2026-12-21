import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Lock } from 'lucide-react-native';
import { BankCard, CardTheme } from '../types';
import { C } from '../theme';
import { uid } from '../lib/format';
import { useStore } from '../store';
import { Button, Chip, Field, Header, Segmented, T, tap } from '../ui/kit';
import { CARD_THEMES, CardFace, cardColors } from '../ui/parts';

const BANKS = ['ICICI Bank', 'SBI', 'HDFC Bank', 'Axis Bank', 'Kotak', 'IDFC First'];
const NETWORKS = ['RuPay', 'VISA', 'Mastercard', 'Amex'];

export function AddCardScreen({ navigation, route }: any) {
  const s = useStore();
  const existing = s.cards.find((c) => c.id === route.params?.id);
  const [c, setC] = useState<BankCard>(existing ?? { id: uid(), bank: '', kind: 'Debit', network: '', last4: '', expiry: '', holder: '', theme: 'navy' });
  const pop = useRef(new Animated.Value(1)).current;
  const set = (patch: Partial<BankCard>) => setC((x) => ({ ...x, ...patch }));
  const bump = () => Animated.sequence([
    Animated.timing(pop, { toValue: 0.96, duration: 90, useNativeDriver: true }),
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, bounciness: 12 }),
  ]).start();

  const fmtExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };
  const valid = c.bank.trim().length > 0 && (c.last4 === '' || /^\d{4}$/.test(c.last4)) && (c.expiry === '' || /^(0[1-9]|1[0-2])\/\d{2}$/.test(c.expiry));
  const save = () => { if (!valid) return; s.saveCard({ ...c, bank: c.bank.trim(), holder: c.holder.trim() }); navigation.goBack(); };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title={existing ? 'Edit card' : 'Add card'} onBack={() => navigation.goBack()} close />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 18 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <CardFace c={c} />
        </Animated.View>

        <View>
          <T v="caption" style={{ marginBottom: 10 }}>Card colour</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {CARD_THEMES.map((t: CardTheme) => {
              const [a, b] = cardColors(t);
              const on = c.theme === t;
              return (
                <Pressable key={t} onPress={() => { tap(); set({ theme: t }); bump(); }} accessibilityLabel={`${t} card`} accessibilityState={{ selected: on }}
                  style={{ borderRadius: 12, borderWidth: 2.5, borderColor: on ? C.ink : 'transparent', padding: 2 }}>
                  <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={{ width: 52, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: t === 'silver' ? 1 : 0, borderColor: C.line }}>
                    {on && <Check size={16} color={t === 'silver' ? C.ink : '#fff'} strokeWidth={3} />}
                  </LinearGradient>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ gap: 10 }}>
          <Field label="Bank" value={c.bank} onChangeText={(v) => set({ bank: v })} placeholder="Bank name" maxLength={22} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {BANKS.map((b) => <Chip key={b} label={b} on={c.bank === b} onPress={() => set({ bank: b })} />)}
          </ScrollView>
        </View>

        <Segmented items={[['Debit', 'Debit'], ['Credit', 'Credit']]} value={c.kind} onChange={(k) => set({ kind: k })} />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Last 4 digits" value={c.last4} onChangeText={(v) => set({ last4: v.replace(/\D/g, '').slice(0, 4) })} placeholder="1234" numeric /></View>
          <View style={{ flex: 1 }}><Field label="Expiry" value={c.expiry} onChangeText={(v) => set({ expiry: fmtExpiry(v) })} placeholder="MM/YY" numeric /></View>
        </View>
        <Field label="Name on card" value={c.holder} onChangeText={(v) => set({ holder: v })} placeholder="Ashwin Sevak" maxLength={26} />

        <View>
          <T v="caption" style={{ marginBottom: 10 }}>Network</T>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {NETWORKS.map((n) => <Chip key={n} label={n} on={c.network === n} onPress={() => set({ network: c.network === n ? '' : n })} />)}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Lock size={14} color={C.ink3} strokeWidth={2.2} />
          <T v="caption" style={{ flex: 1 }}>No full number, CVV or PIN fields, on purpose. This is for recognising your cards, not paying with them.</T>
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface }}>
        <Button title={existing ? 'Save card' : 'Add to wallet'} disabled={!valid} onPress={save} />
      </View>
    </SafeAreaView>
  );
}
