import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Delete, Fingerprint, ShieldCheck, X } from 'lucide-react-native';
import { C, F, shadow } from '../theme';
import { T, shakeAnim, tap, thud } from '../ui/kit';
import { PIN_KEY, biometricCheck, biometricReady, secureGet, secureSet } from '../lib/secure';
import { firstName, greeting, initials, monthLabel, monthKey, todayISO } from '../lib/format';
import { useStore } from '../store';

type Mode = 'loading' | 'verify' | 'create' | 'confirm' | 'unlock';

function Dot({ filled, ok }: { filled: boolean; ok: boolean }) {
  const s = useRef(new Animated.Value(filled ? 1 : 0)).current;
  useEffect(() => { Animated.spring(s, { toValue: filled ? 1 : 0, useNativeDriver: true, speed: 30, bounciness: 14 }).start(); }, [filled]);
  return (
    <View style={{ width: 46, height: 52, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1.5, borderColor: ok ? C.up : filled ? C.navy : C.line, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: ok ? C.up : C.navy, transform: [{ scale: s }] }} />
    </View>
  );
}

function Key({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{ flex: 1, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.mist : C.surface, transform: [{ scale: pressed ? 0.95 : 1 }] },
        shadow, { shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }]}>
      {children}
    </Pressable>
  );
}

export function LockScreen({ onUnlock, change, onCancel }: { onUnlock: () => void; change?: boolean; onCancel?: () => void }) {
  const { bio, profile } = useStore();
  const [mode, setMode] = useState<Mode>('loading');
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [hint, setHint] = useState('');
  const [ok, setOk] = useState(false);
  const [canBio, setCanBio] = useState(false);
  const saved = useRef<string | null>(null);
  const shake = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;

  const finish = () => { thud(); setOk(true); setTimeout(onUnlock, 260); };
  const tryBio = async () => { if (await biometricCheck('Unlock FinTrack')) finish(); };

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    (async () => {
      saved.current = await secureGet(PIN_KEY);
      const ready = bio && (await biometricReady());
      setCanBio(ready && !change);
      if (change) setMode(saved.current ? 'verify' : 'create');
      else setMode(saved.current ? 'unlock' : 'create');
      if (saved.current && ready && !change) tryBio();
    })();
  }, []);

  // A ref keeps fast taps from reading a stale PIN between renders.
  const pinRef = useRef('');
  const modeRef = useRef<Mode>('loading');
  modeRef.current = mode;
  const put = (v: string): void => { pinRef.current = v; setPin(v); };
  const fail = (msg: string): void => { shakeAnim(shake); setHint(msg); setTimeout(() => put(''), 140); };

  const submit = (entered: string): void => {
    const m = modeRef.current;
    if (m === 'verify') {
      if (entered === saved.current) { setMode('create'); setHint(''); put(''); } else fail('That is not your current PIN.');
    } else if (m === 'create') {
      setFirst(entered); setMode('confirm'); setHint(''); setTimeout(() => put(''), 120);
    } else if (m === 'confirm') {
      if (entered === first) secureSet(PIN_KEY, entered).then(finish);
      else { setMode('create'); fail("PINs didn't match. Start again."); }
    } else if (m === 'unlock') {
      if (entered === saved.current) finish(); else fail('Wrong PIN. Try again.');
    }
  };

  const onKey = (k: string): void => {
    const cur = pinRef.current;
    if (k === 'del') { put(cur.slice(0, -1)); setHint(''); return; }
    if (cur.length >= 4) return;
    const next = cur + k;
    put(next);
    if (next.length === 4) setTimeout(() => submit(next), 90);
  };

  const name = firstName(profile.name);
  const title = mode === 'verify' ? 'Current PIN' : mode === 'create' ? (change ? 'New PIN' : 'Create your PIN') : mode === 'confirm' ? 'Confirm PIN' : `${greeting()},`;
  const sub = mode === 'unlock'
    ? (canBio ? 'Touch the fingerprint sensor or enter your PIN' : 'Enter your 4-digit PIN')
    : mode === 'verify' ? 'Enter the PIN you use now' : mode === 'create' ? 'Pick 4 digits you will remember' : 'Type the same 4 digits again';
  const step = mode === 'create' ? 1 : mode === 'confirm' ? 2 : 0;
  const rise = (d: number) => ({ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={['#E3E8F6', C.bg]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 360 }} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, height: 52 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.bold, fontSize: 12, color: '#fff', marginTop: -1 }}>₹</Text>
            </View>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, letterSpacing: -0.3 }}>FinTrack</Text>
          </View>
          {change && onCancel ? (
            <Pressable accessibilityLabel="Cancel" onPress={onCancel} hitSlop={10} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
              <X size={17} color={C.ink} strokeWidth={2.4} />
            </Pressable>
          ) : <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.ink2 }}>{monthLabel(monthKey(todayISO()))}</Text>}
        </View>

        <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }, rise(18)]}>
          <View style={{ width: 76, height: 76, borderRadius: 38, padding: 4, backgroundColor: C.surface, ...shadow }}>
            <LinearGradient colors={['#3A4E93', '#18224D']} style={{ flex: 1, borderRadius: 34, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.bold, fontSize: 22, color: '#fff' }}>{initials(profile.name)}</Text>
            </LinearGradient>
          </View>
          <Text style={{ fontFamily: F.bold, fontSize: 24, color: C.ink, letterSpacing: -0.5, marginTop: 18 }}>{title}</Text>
          {mode === 'unlock' && <Text style={{ fontFamily: F.bold, fontSize: 24, color: C.navy, letterSpacing: -0.5 }}>{name}</Text>}
          <T v="label" style={{ marginTop: 6, textAlign: 'center' }}>{sub}</T>
          {step > 0 && (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              {[1, 2].map((i) => <View key={i} style={{ width: i === step ? 22 : 8, height: 6, borderRadius: 3, backgroundColor: i <= step ? C.navy : C.line }} />)}
            </View>
          )}
          <Animated.View style={{ flexDirection: 'row', gap: 12, marginTop: 24, transform: [{ translateX: shake }] }}>
            {[0, 1, 2, 3].map((i) => <Dot key={i} filled={i < pin.length || ok} ok={ok} />)}
          </Animated.View>
          <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.down, marginTop: 12, height: 18 }}>{hint}</Text>
        </Animated.View>

        <Animated.View style={[{ paddingHorizontal: 22, paddingBottom: 10, gap: 10 }, rise(30)]}>
          {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']].map((row) => (
            <View key={row[0]} style={{ flexDirection: 'row', gap: 10 }}>
              {row.map((k) => <Key key={k} label={k} onPress={() => onKey(k)}><Text style={{ fontFamily: F.semi, fontSize: 22, color: C.ink }}>{k}</Text></Key>)}
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {mode === 'unlock' && canBio ? (
              <Key label="Unlock with fingerprint" onPress={tryBio}><Fingerprint size={24} color={C.navy} strokeWidth={2} /></Key>
            ) : <View style={{ flex: 1 }} />}
            <Key label="0" onPress={() => onKey('0')}><Text style={{ fontFamily: F.semi, fontSize: 22, color: C.ink }}>0</Text></Key>
            <Key label="Delete" onPress={() => onKey('del')}><Delete size={22} color={C.ink} strokeWidth={2} /></Key>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 }}>
            <ShieldCheck size={13} color={C.ink3} strokeWidth={2.2} />
            <T v="caption">Encrypted on this phone. Nothing is uploaded.</T>
          </View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}
