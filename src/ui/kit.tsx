import React, { useEffect, useRef } from 'react';
import {
  Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleProp, StyleSheet,
  Switch, Text, TextInput, TextProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Delete, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { AVATAR_TINTS, C, F, shadow } from '../theme';
import { inr } from '../lib/format';
import { useStore } from '../store';

export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };
export const thud = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

/* ---------- Text ---------- */
const TS = StyleSheet.create({
  display: { fontFamily: F.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: C.ink },
  h1: { fontFamily: F.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, color: C.ink },
  h2: { fontFamily: F.semi, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: C.ink },
  title: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 20, color: C.ink },
  body: { fontFamily: F.med, fontSize: 14, lineHeight: 20, color: C.ink },
  label: { fontFamily: F.med, fontSize: 13, lineHeight: 18, color: C.ink2 },
  caption: { fontFamily: F.med, fontSize: 12, lineHeight: 16, color: C.ink3 },
  num: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 20, color: C.ink, fontVariant: ['tabular-nums'] },
  over: { fontFamily: F.semi, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, color: C.ink3, textTransform: 'uppercase' },
});
type TV = keyof typeof TS;
export function T({ v = 'body', style, ...p }: TextProps & { v?: TV }) {
  return <Text {...p} style={[TS[v], style]} />;
}

/* ---------- Money ---------- */
export function useRupees() {
  const { hidden } = useStore();
  return (n: number) => (hidden ? '₹ ••••' : (n < 0 ? '−' : '') + '₹' + inr(n));
}

export function BigMoney({ value, size = 40, color = C.ink, sub, decimals = false, sign, style }: {
  value: number; size?: number; color?: string; sub?: string; decimals?: boolean; sign?: '+' | '−'; style?: StyleProp<ViewStyle>;
}) {
  const { hidden } = useStore();
  const lh = Math.round(size * 1.15);
  const base: TextStyle = { fontFamily: F.bold, fontSize: size, lineHeight: lh, color, letterSpacing: -size * 0.035, fontVariant: ['tabular-nums'] };
  const paise = String(Math.round((Math.abs(value) % 1) * 100)).padStart(2, '0');
  const neg = value < 0 && !hidden;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start' }, style]}>
      {(neg || sign) && <Text style={base}>{neg ? '−' : sign}</Text>}
      <Text style={{ fontFamily: F.semi, fontSize: size * 0.52, lineHeight: size * 0.66, color: sub ?? color, opacity: sub ? 1 : 0.55, marginTop: size * 0.13, marginRight: size * 0.04 }}>₹</Text>
      <Text style={base}>{hidden ? '••••••' : inr(value)}</Text>
      {decimals && !hidden && (
        <Text style={{ fontFamily: F.semi, fontSize: size * 0.4, lineHeight: size * 0.5, color: sub ?? color, opacity: sub ? 1 : 0.5, alignSelf: 'flex-end', marginBottom: size * 0.18, marginLeft: 1 }}>.{paise}</Text>
      )}
    </View>
  );
}

/* ---------- Surfaces ---------- */
export const Card = ({ children, style, pad = 16 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) => (
  <View style={[{ backgroundColor: C.surface, borderRadius: 22, padding: pad }, shadow, style]}>{children}</View>
);

export const Divider = ({ inset = 0 }: { inset?: number }) => (
  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: inset }} />
);

export function Section({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 }, style]}>
      <T v="h2">{title}</T>
      {action ? (
        <Pressable hitSlop={10} onPress={() => { tap(); onAction?.(); }} style={{ height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.mist, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.navy }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Pill({ text, tone = 'mut', dir, style }: { text: string; tone?: 'up' | 'down' | 'warn' | 'mut' | 'navy' | 'glass'; dir?: 'up' | 'down'; style?: StyleProp<ViewStyle> }) {
  const map = { up: [C.upBg, C.up], down: [C.downBg, C.down], warn: [C.warnBg, C.warn], mut: [C.mist, C.ink2], navy: [C.navy, '#fff'], glass: ['rgba(255,255,255,0.18)', '#fff'] } as const;
  const [bg, fg] = map[tone];
  const Arrow = dir === 'up' ? ArrowUp : dir === 'down' ? ArrowDown : null;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: bg, alignSelf: 'flex-start' }, style]}>
      {Arrow && <Arrow size={12} color={fg} strokeWidth={2.6} />}
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: fg }}>{text}</Text>
    </View>
  );
}

export function IconCircle({ Icon, size = 40, bg = C.mist, color = C.navy, square }: { Icon: LucideIcon; size?: number; bg?: string; color?: string; square?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: square ? size * 0.32 : size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size * 0.48} color={color} strokeWidth={2} />
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const tint = AVATAR_TINTS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_TINTS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.4, color: C.ink }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export function IconBtn({ Icon, onPress, label, size = 40, tone = 'light', dot }: { Icon: LucideIcon; onPress?: () => void; label: string; size?: number; tone?: 'light' | 'ghost' | 'dark'; dot?: boolean }) {
  const bg = tone === 'light' ? C.surface : tone === 'ghost' ? C.mist : 'rgba(255,255,255,0.16)';
  const fg = tone === 'dark' ? '#fff' : C.ink;
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={() => { tap(); onPress?.(); }} hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] },
        tone === 'light' && shadow, tone === 'light' && { shadowOpacity: 0.06, elevation: 1 }]}>
      <Icon size={size * 0.46} color={fg} strokeWidth={2} />
      {dot && <View style={{ position: 'absolute', top: size * 0.22, right: size * 0.24, width: 7, height: 7, borderRadius: 4, backgroundColor: C.down, borderWidth: 1.5, borderColor: '#fff' }} />}
    </Pressable>
  );
}

export function Button({ title, onPress, kind = 'primary', size = 'lg', Icon, style, disabled, color }: {
  title: string; onPress?: () => void; kind?: 'primary' | 'outline' | 'ghost' | 'danger' | 'white'; size?: 'md' | 'lg'; Icon?: LucideIcon; style?: StyleProp<ViewStyle>; disabled?: boolean; color?: string;
}) {
  const h = size === 'lg' ? 48 : 40;
  const bg = kind === 'primary' ? color ?? C.navy : kind === 'danger' ? C.downBg : kind === 'ghost' ? C.mist : kind === 'white' ? '#fff' : C.surface;
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.down : color ?? C.navy;
  return (
    <Pressable disabled={disabled} accessibilityRole="button" onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [{ height: h, borderRadius: h / 2, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        kind === 'outline' && { borderWidth: 1.5, borderColor: C.line }, style]}>
      {Icon && <Icon size={17} color={fg} strokeWidth={2.2} />}
      <Text style={{ fontFamily: F.semi, fontSize: size === 'lg' ? 15 : 14, color: fg }}>{title}</Text>
    </Pressable>
  );
}

export function Segmented<K extends string>({ items, value, onChange, style }: { items: [K, string, LucideIcon?][]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: '#E6E9F1', borderRadius: 14, padding: 3 }, style]}>
      {items.map(([k, label, Icon]) => {
        const on = k === value;
        return (
          <Pressable key={k} onPress={() => { tap(); onChange(k); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label || k}
            style={[{ flex: 1, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }, on && { backgroundColor: C.surface, ...shadow, shadowOpacity: 0.1, elevation: 2 }]}>
            {Icon && <Icon size={15} color={on ? C.ink : C.ink3} strokeWidth={2.2} />}
            {label ? <Text style={{ fontFamily: F.semi, fontSize: 13, color: on ? C.ink : C.ink3 }}>{label}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, sub, on, onPress, Icon, color }: { label: string; sub?: string; on?: boolean; onPress?: () => void; Icon?: LucideIcon; color?: string }) {
  const accent = color ?? C.navy;
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 13, paddingVertical: 6, borderRadius: 14, borderWidth: 1.5,
        borderColor: on ? accent : C.line, backgroundColor: on ? accent : C.surface, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      {Icon && <Icon size={15} color={on ? '#fff' : accent} strokeWidth={2.2} />}
      <View>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: on ? '#fff' : C.ink }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: F.med, fontSize: 10.5, color: on ? 'rgba(255,255,255,0.75)' : C.ink3, marginTop: 1 }}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

export const Toggle = ({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) => (
  <Switch accessibilityLabel={label} value={value} onValueChange={(v) => { tap(); onChange(v); }} trackColor={{ false: '#D7DCE8', true: C.navy }} thumbColor="#fff" />
);

/* ---------- Progress ---------- */
export function Bar({ pct, color = C.navy, track = C.mist, height = 8, animate = true }: { pct: number; color?: string; track?: string; height?: number; animate?: boolean }) {
  const w = useRef(new Animated.Value(animate ? 0 : Math.min(Math.max(pct, 0), 100))).current;
  useEffect(() => {
    Animated.timing(w, { toValue: Math.min(Math.max(pct, 0), 100), duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [pct]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={{ height: '100%', borderRadius: height / 2, backgroundColor: color, width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

// Several colours in one bar, e.g. how income splits across allocations.
export function SplitBar({ parts, height = 10, track = C.mist, gap = 3 }: { parts: { value: number; color: string }[]; height?: number; track?: string; gap?: number }) {
  const total = Math.max(1, parts.reduce((s, p) => s + Math.max(0, p.value), 0));
  return (
    <View style={{ flexDirection: 'row', height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: track, gap }}>
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <View key={i} style={{ flex: p.value / total, backgroundColor: p.color, borderRadius: 2 }} />
      ))}
    </View>
  );
}

const ACircle = Animated.createAnimatedComponent(Circle);
export function Ring({ pct, size = 64, stroke = 7, color = C.navy, track = C.mist, children }: { pct: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: Math.min(Math.max(pct, 0), 100), duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [pct]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`} strokeDashoffset={v.interpolate({ inputRange: [0, 100], outputRange: [circ, 0] })} />
      </Svg>
      {children}
    </View>
  );
}

/* ---------- Layout ---------- */
export function Screen({ children, scroll = true, pad = 20 }: { children: React.ReactNode; scroll?: boolean; pad?: number }) {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      {scroll
        ? <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : <View style={{ flex: 1 }}>{children}</View>}
    </SafeAreaView>
  );
}

export function Header({ title, onBack, close, right }: { title: string; onBack?: () => void; close?: boolean; right?: React.ReactNode }) {
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {onBack ? <IconBtn Icon={close ? X : ChevronLeft} label={close ? 'Close' : 'Back'} onPress={onBack} /> : <View style={{ width: 40 }} />}
      <T v="h2">{title}</T>
      {right ?? <View style={{ width: 40 }} />}
    </View>
  );
}

export function TitleBar({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <View style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
      <View>
        {sub ? <T v="over">{sub}</T> : null}
        <T v="h1">{title}</T>
      </View>
      {right}
    </View>
  );
}

export function Row({ left, title, sub, right, onPress, chevron }: { left?: React.ReactNode; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; chevron?: boolean }) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 60 }}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="title" numberOfLines={1}>{title}</T>
        {sub ? <T v="caption" numberOfLines={1} style={{ marginTop: 2 }}>{sub}</T> : null}
      </View>
      {right}
      {chevron && <ChevronRight size={17} color={C.ink3} strokeWidth={2.2} />}
    </View>
  );
  return onPress ? <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{body}</Pressable> : body;
}

export const inputStyle = { fontFamily: F.semi, fontSize: 15, color: C.ink, paddingVertical: 4, outlineStyle: 'none' } as unknown as TextStyle;

export function Field({ label, value, onChangeText, placeholder, secure, numeric, autoFocus, maxLength, prefix }: {
  label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; secure?: boolean; numeric?: boolean; autoFocus?: boolean; maxLength?: number; prefix?: string;
}) {
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 6 }}>
      <T v="caption">{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {prefix ? <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.ink3, marginRight: 4 }}>{prefix}</Text> : null}
        <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.ink3} secureTextEntry={secure} maxLength={maxLength}
          autoFocus={autoFocus} keyboardType={numeric ? 'number-pad' : 'default'} autoCapitalize={numeric || secure ? 'none' : 'words'} style={[inputStyle, { flex: 1 }]} />
      </View>
    </View>
  );
}

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,21,48,0.4)' }]} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.surface, borderTopLeftRadius: 30, borderTopRightRadius: 30, maxHeight: '92%' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: 10 }} />
          <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------- Keypad & PIN ---------- */
export function Keypad({ onKey, dark, decimal }: { onKey: (k: string) => void; dark?: boolean; decimal?: boolean }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', decimal ? '.' : '', '0', 'del'];
  const fg = dark ? '#fff' : C.ink;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {keys.map((k, i) => (
        <View key={i} style={{ width: '33.333%', alignItems: 'center', paddingVertical: 3 }}>
          {k === '' ? <View style={{ height: dark ? 50 : 60 }} /> : (
            <Pressable accessibilityLabel={k === 'del' ? 'Delete' : k} onPress={() => { tap(); onKey(k); }}
              style={({ pressed }) => ({ width: dark ? '88%' : 70, height: dark ? 50 : 60, borderRadius: dark ? 16 : 35, alignItems: 'center', justifyContent: 'center',
                backgroundColor: pressed ? (dark ? 'rgba(255,255,255,0.16)' : C.mist) : dark ? 'rgba(255,255,255,0.06)' : C.surface,
                transform: [{ scale: pressed ? 0.94 : 1 }] })}>
              {k === 'del' ? <Delete size={22} color={fg} strokeWidth={2} /> : <Text style={{ fontFamily: F.semi, fontSize: 24, color: fg }}>{k}</Text>}
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

export function PinDots({ count, shake }: { count: number; shake: Animated.Value }) {
  return (
    <Animated.View style={{ flexDirection: 'row', gap: 18, transform: [{ translateX: shake }] }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: i < count ? C.navy : '#C2C8D8', backgroundColor: i < count ? C.navy : 'transparent' }} />
      ))}
    </Animated.View>
  );
}

export function shakeAnim(v: Animated.Value) {
  Animated.sequence([10, -9, 6, -3, 0].map((x) => Animated.timing(v, { toValue: x, duration: 60, useNativeDriver: true }))).start();
}

/* ---------- Swipe to confirm ---------- */
export function SwipeToConfirm({ label, onConfirm, disabled }: { label: string; onConfirm: () => void; disabled?: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  const width = useRef(0);
  const cb = useRef(onConfirm);
  cb.current = onConfirm;
  const max = () => Math.max(0, width.current - 52);
  const finish = () => Animated.timing(x, { toValue: max(), duration: 160, useNativeDriver: false }).start(() => { thud(); cb.current(); x.setValue(0); });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
    onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(0, g.dx), max())),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 6 || g.dx > max() * 0.78) finish();
      else Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
    },
  })).current;
  const fill = x.interpolate({ inputRange: [0, 400], outputRange: [52, 452], extrapolate: 'clamp' });
  return (
    <View onLayout={(e) => (width.current = e.nativeEvent.layout.width)} pointerEvents={disabled ? 'none' : 'auto'}
      style={{ height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', overflow: 'hidden', opacity: disabled ? 0.5 : 1 }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fill, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.16)' }} />
      <Text style={{ textAlign: 'center', fontFamily: F.semi, fontSize: 14.5, color: '#fff' }}>{label}</Text>
      <Animated.View {...pan.panHandlers} accessible accessibilityRole="button" accessibilityLabel={label}
        onAccessibilityTap={onConfirm}
        style={{ position: 'absolute', left: 4, top: 4, width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }] }}>
        <ChevronRight size={24} color={C.navy} strokeWidth={2.6} />
      </Animated.View>
    </View>
  );
}

/* ---------- Entrance animation ---------- */
export function Rise({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>
  );
}
