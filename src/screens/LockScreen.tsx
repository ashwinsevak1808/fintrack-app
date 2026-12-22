import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Delete, Fingerprint, ShieldCheck, X } from 'lucide-react-native';
import { C, F, NAVY } from '../theme';
import { Glow, Logo, Wordmark } from '../ui/brand';
import { T, shakeAnim, tap, thud } from '../ui/kit';
import { PIN_KEY, biometricCheck, biometricReady, secureGet, secureSet } from '../lib/secure';
import { firstName, greeting, initials, monthLabel, monthKey, todayISO } from '../lib/format';
import { useStore } from '../store';

type Mode = 'loading' | 'verify' | 'create' | 'confirm' | 'unlock';

// One underline slot of the PIN: the line turns navy when it is next or filled, and a dot pops in above it.
function Slot({ filled, active, ok, error }: { filled: boolean; active: boolean; ok: boolean; error: boolean }) {
  const v = useRef(new Animated.Value(filled ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: filled ? 1 : 0, useNativeDriver: true, speed: 30, bounciness: 14 }).start(); }, [filled]);
  const color = ok ? C.up : error ? C.down : C.navy;
  return (
    <View style={{ width: 48, alignItems: 'center' }}>
      <View style={{ height: 40, justifyContent: 'center' }}>
        <Animated.View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color, transform: [{ scale: v }] }} />
      </View>
      <View style={{ width: 48, height: filled || active ? 3 : 2, borderRadius: 2, backgroundColor: filled || active || ok || error ? color : '#D3D9E6', opacity: active && !filled ? 0.5 : 1 }} />
    </View>
  );
}

function Key({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }}
        style={({ pressed }) => ({ width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? NAVY[100] : C.surface, transform: [{ scale: pressed ? 0.93 : 1 }] })}>
        {children}
      </Pressable>
    </View>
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
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow size={520} top={-220} right={-200} opacity={0.28} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, height: 56 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Logo size={26} />
            <Wordmark size={16} />
          </View>
          {change && onCancel ? (
            <Pressable accessibilityLabel="Cancel" onPress={onCancel} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
              <X size={18} color={C.ink} strokeWidth={2.4} />
            </Pressable>
          ) : <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.ink2 }}>{monthLabel(monthKey(todayISO()))}</Text>}
        </View>

        <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }, rise(18)]}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
            {profile.name ? <Text style={{ fontFamily: F.bold, fontSize: 21, color: '#fff' }}>{initials(profile.name)}</Text> : <ShieldCheck size={28} color="#fff" strokeWidth={2} />}
          </View>
          <Text style={{ fontFamily: F.bold, fontSize: 24, color: C.ink, letterSpacing: -0.5, marginTop: 18, textAlign: 'center' }}>
            {title}{mode === 'unlock' && profile.name ? <Text style={{ color: C.navy }}>{' '}{name}</Text> : null}
          </Text>
          <T v="label" style={{ marginTop: 6, textAlign: 'center' }}>{sub}</T>
          {step > 0 && (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              {[1, 2].map((i) => <View key={i} style={{ width: i === step ? 22 : 8, height: 6, borderRadius: 3, backgroundColor: i <= step ? C.navy : C.line }} />)}
            </View>
          )}
          <Animated.View style={{ flexDirection: 'row', gap: 16, marginTop: 26, transform: [{ translateX: shake }] }}>
            {[0, 1, 2, 3].map((i) => <Slot key={i} filled={i < pin.length || ok} active={i === pin.length && !ok} ok={ok} error={!!hint && !pin.length} />)}
          </Animated.View>
          <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.down, marginTop: 14, height: 18 }}>{hint}</Text>
        </Animated.View>

        <Animated.View style={[{ paddingHorizontal: 30, paddingBottom: 10, gap: 12 }, rise(30)]}>
          {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']].map((row) => (
            <View key={row[0]} style={{ flexDirection: 'row' }}>
              {row.map((k) => <Key key={k} label={k} onPress={() => onKey(k)}><Text style={{ fontFamily: F.semi, fontSize: 24, color: C.ink }}>{k}</Text></Key>)}
            </View>
          ))}
          <View style={{ flexDirection: 'row' }}>
            {mode === 'unlock' && canBio ? (
              <Key label="Unlock with fingerprint" onPress={tryBio}><Fingerprint size={26} color={C.navy} strokeWidth={2} /></Key>
            ) : <View style={{ flex: 1 }} />}
            <Key label="0" onPress={() => onKey('0')}><Text style={{ fontFamily: F.semi, fontSize: 24, color: C.ink }}>0</Text></Key>
            <Key label="Delete" onPress={() => onKey('del')}><Delete size={23} color={C.ink} strokeWidth={2} /></Key>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 }}>
            <ShieldCheck size={13} color={C.ink3} strokeWidth={2.2} />
            <T v="caption">Encrypted on this phone. Nothing is uploaded.</T>
          </View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}
