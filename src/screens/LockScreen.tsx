import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Fingerprint } from 'lucide-react-native';
import { C, F } from '../theme';
import { Keypad, PinDots, T, shakeAnim, tap } from '../ui/kit';
import { PIN_KEY, biometricCheck, biometricReady, secureGet, secureSet } from '../lib/secure';
import { useStore } from '../store';

type Mode = 'loading' | 'create' | 'confirm' | 'unlock';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { bio } = useStore();
  const [mode, setMode] = useState<Mode>('loading');
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [hint, setHint] = useState('');
  const [canBio, setCanBio] = useState(false);
  const saved = useRef<string | null>(null);
  const shake = useRef(new Animated.Value(0)).current;

  const tryBio = async () => {
    if (await biometricCheck('Unlock FinTrack')) onUnlock();
  };

  useEffect(() => {
    (async () => {
      saved.current = await secureGet(PIN_KEY);
      const ready = bio && (await biometricReady());
      setCanBio(ready);
      setMode(saved.current ? 'unlock' : 'create');
      if (saved.current && ready) tryBio();
    })();
  }, []);

  // A ref keeps fast taps from reading a stale PIN between renders.
  const pinRef = useRef('');
  const put = (v: string): void => { pinRef.current = v; setPin(v); };

  const fail = (msg: string): void => {
    shakeAnim(shake);
    setHint(msg);
    put('');
  };

  const onKey = (k: string): void => {
    const cur = pinRef.current;
    if (k === 'del') { put(cur.slice(0, -1)); return; }
    if (cur.length >= 4) return;
    const next = cur + k;
    put(next);
    if (next.length === 4) submit(next);
  };

  const submit = (entered: string): void => {
    const m: Mode = mode;
    if (m === 'create') {
      setFirst(entered); setMode('confirm'); setHint(''); put('');
    } else if (m === 'confirm') {
      if (entered === first) secureSet(PIN_KEY, entered).then(onUnlock);
      else { setMode('create'); fail("PINs didn't match. Start again."); }
    } else if (m === 'unlock') {
      if (entered === saved.current) onUnlock();
      else fail('Wrong PIN. Try again.');
    }
  };

  const heading = mode === 'create' ? 'Create a PIN' : mode === 'confirm' ? 'Enter it again' : 'Welcome back,';
  const sub = mode === 'unlock' ? (canBio ? 'Touch the sensor or enter your PIN' : 'Enter your PIN') : 'Four digits. You can also unlock with your fingerprint.';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 }}>
          <View style={{ width: 20, height: 20, borderRadius: 7, backgroundColor: C.navy }} />
          <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.navy, letterSpacing: -0.2 }}>fintrack</Text>
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#fff' }}>
            <Text style={{ fontFamily: F.med, fontSize: 21, color: '#fff' }}>AS</Text>
          </View>
          <T v="display" style={{ marginTop: 20, textAlign: 'center' }}>{heading}</T>
          {mode === 'unlock' && <T v="display" style={{ color: C.navy }}>Ashwin</T>}
          <T v="caption" style={{ marginTop: 10, textAlign: 'center', maxWidth: 260 }}>{sub}</T>
          <View style={{ marginTop: 24 }}><PinDots count={pin.length} shake={shake} /></View>
          <T v="caption" style={{ marginTop: 12, color: C.down, height: 16 }}>{hint}</T>
        </View>

        <View style={{ width: '100%', maxWidth: 320 }}>
          <Keypad onKey={onKey} />
          {mode === 'unlock' && canBio && (
            <Pressable onPress={() => { tap(); tryBio(); }} accessibilityRole="button" accessibilityLabel="Unlock with fingerprint"
              style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, marginTop: 6 }}>
              <Fingerprint size={20} color={C.navy} strokeWidth={1.6} />
              <Text style={{ fontFamily: F.med, fontSize: 13.5, color: C.navy }}>Use fingerprint</Text>
            </Pressable>
          )}
          <View style={{ height: 12 }} />
        </View>
      </View>
    </SafeAreaView>
  );
}
