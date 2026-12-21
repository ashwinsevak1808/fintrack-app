import React, { useId, useRef } from 'react';
import {
  Animated, Modal, PanResponder, Pressable, ScrollView, StyleProp, StyleSheet, Switch,
  Text, TextInput, TextProps, TextStyle, View, ViewStyle, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Delete, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { AVATAR_TINTS, C, F, shadow } from '../theme';
import { inr } from '../lib/format';
import { useStore } from '../store';

export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

/* ---------- Text ---------- */
const TS = StyleSheet.create({
  display: { fontFamily: F.light, fontSize: 30, lineHeight: 36, letterSpacing: -0.7, color: C.ink },
  h1: { fontFamily: F.med, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: C.ink },
  h2: { fontFamily: F.med, fontSize: 16, lineHeight: 22, letterSpacing: -0.1, color: C.ink },
  title: { fontFamily: F.med, fontSize: 14, lineHeight: 19, color: C.ink },
  body: { fontFamily: F.reg, fontSize: 14, lineHeight: 20, color: C.ink },
  label: { fontFamily: F.reg, fontSize: 13, lineHeight: 18, color: C.ink2 },
  caption: { fontFamily: F.reg, fontSize: 11.5, lineHeight: 16, color: C.ink3 },
  num: { fontFamily: F.med, fontSize: 14, lineHeight: 19, color: C.ink, fontVariant: ['tabular-nums'] },
});
type TV = keyof typeof TS;
export function T({ v = 'body', style, ...p }: TextProps & { v?: TV }) {
  return <Text {...p} style={[TS[v], style]} />;
}
export const Serif = ({ children, size = 36, color = C.navy }: { children: React.ReactNode; size?: number; color?: string }) => (
  <Text style={{ fontFamily: F.serif, fontSize: size, lineHeight: size * 1.05, color, letterSpacing: 0 }}>{children}</Text>
);

/* ---------- Money ---------- */
export function useRupees() {
  const { hidden } = useStore();
  return (n: number) => (hidden ? '₹ ••••' : (n < 0 ? '−' : '') + '₹' + inr(n));
}

export function BigMoney({ value, size = 40, color = C.ink, sub = C.ink2, decimals = true, style }: {
  value: number; size?: number; color?: string; sub?: string; decimals?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { hidden } = useStore();
  const lh = Math.round(size * 1.12);
  const base: TextStyle = { fontFamily: F.light, fontSize: size, lineHeight: lh, color, letterSpacing: -size * 0.03, fontVariant: ['tabular-nums'] };
  const paise = String(Math.round((Math.abs(value) % 1) * 100)).padStart(2, '0');
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start' }, style]}>
      {value < 0 && !hidden && <Text style={base}>−</Text>}
      <Text style={{ fontFamily: F.reg, fontSize: size * 0.48, lineHeight: size * 0.6, color: sub, marginTop: size * 0.16, marginRight: size * 0.05 }}>₹</Text>
      <Text style={base}>{hidden ? '••••••' : inr(value)}</Text>
      {decimals && !hidden && (
        <Text style={{ fontFamily: F.light, fontSize: size * 0.42, lineHeight: size * 0.5, color: sub, alignSelf: 'flex-end', marginBottom: size * 0.17, marginLeft: 2 }}>.{paise}</Text>
      )}
    </View>
  );
}

/* ---------- Surfaces ---------- */
export const Card = ({ children, style, pad = 16 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) => (
  <View style={[{ backgroundColor: C.surface, borderRadius: 20, padding: pad, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line }, shadow, style]}>{children}</View>
);

export const Divider = ({ inset = 0 }: { inset?: number }) => (
  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: inset }} />
);

export function Section({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 }, style]}>
      <T v="h2">{title}</T>
      {action ? <Pressable hitSlop={10} onPress={onAction}><T v="label" style={{ color: C.navy2 }}>{action}</T></Pressable> : null}
    </View>
  );
}

export function Pill({ text, tone = 'mut', dir, style }: { text: string; tone?: 'up' | 'down' | 'warn' | 'mut' | 'navy'; dir?: 'up' | 'down'; style?: StyleProp<ViewStyle> }) {
  const map = { up: [C.upBg, C.up], down: [C.downBg, C.down], warn: [C.warnBg, C.warn], mut: [C.mist, C.ink2], navy: [C.navy, '#fff'] } as const;
  const [bg, fg] = map[tone];
  const Arrow = dir === 'up' ? ArrowUp : dir === 'down' ? ArrowDown : null;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: bg, alignSelf: 'flex-start' }, style]}>
      {Arrow && <Arrow size={11} color={fg} strokeWidth={2.4} />}
      <Text style={{ fontFamily: F.med, fontSize: 11, color: fg }}>{text}</Text>
    </View>
  );
}

export function IconCircle({ Icon, size = 40, bg = C.mist, color = C.navy }: { Icon: LucideIcon; size?: number; bg?: string; color?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size * 0.45} color={color} strokeWidth={1.7} />
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const tint = AVATAR_TINTS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_TINTS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.med, fontSize: size * 0.38, color: C.ink }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export function IconBtn({ Icon, onPress, label, size = 40, tone = 'light', dot }: { Icon: LucideIcon; onPress?: () => void; label: string; size?: number; tone?: 'light' | 'ghost' | 'dark'; dot?: boolean }) {
  const bg = tone === 'light' ? C.surface : tone === 'ghost' ? C.mist : 'rgba(255,255,255,0.14)';
  const fg = tone === 'dark' ? '#fff' : C.ink;
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={() => { tap(); onPress?.(); }} hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 },
        tone === 'light' && { borderWidth: StyleSheet.hairlineWidth, borderColor: C.line }]}>
      <Icon size={size * 0.45} color={fg} strokeWidth={1.7} />
      {dot && <View style={{ position: 'absolute', top: size * 0.22, right: size * 0.24, width: 7, height: 7, borderRadius: 4, backgroundColor: C.down, borderWidth: 1.5, borderColor: '#fff' }} />}
    </Pressable>
  );
}

export function Button({ title, onPress, kind = 'primary', size = 'lg', Icon, style, disabled }: {
  title: string; onPress?: () => void; kind?: 'primary' | 'outline' | 'ghost' | 'danger'; size?: 'md' | 'lg'; Icon?: LucideIcon; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const h = size === 'lg' ? 48 : 40;
  const bg = kind === 'primary' ? C.navy : kind === 'danger' ? C.downBg : kind === 'ghost' ? C.mist : C.surface;
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.down : C.navy;
  return (
    <Pressable disabled={disabled} accessibilityRole="button" onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [{ height: h, borderRadius: h / 2, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        kind === 'outline' && { borderWidth: 1, borderColor: C.line }, style]}>
      {Icon && <Icon size={17} color={fg} strokeWidth={1.8} />}
      <Text style={{ fontFamily: F.med, fontSize: size === 'lg' ? 14.5 : 13.5, color: fg }}>{title}</Text>
    </Pressable>
  );
}

export function Segmented<K extends string>({ items, value, onChange, style }: { items: [K, string][]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: C.mist, borderRadius: 14, padding: 3 }, style]}>
      {items.map(([k, label]) => {
        const on = k === value;
        return (
          <Pressable key={k} onPress={() => { tap(); onChange(k); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[{ flex: 1, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, on && { backgroundColor: C.surface, ...shadow, shadowOpacity: 0.1 }]}>
            <Text style={{ fontFamily: on ? F.med : F.reg, fontSize: 13, color: on ? C.ink : C.ink2 }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, sub, on, onPress, Icon }: { label: string; sub?: string; on?: boolean; onPress?: () => void; Icon?: LucideIcon }) {
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 13, paddingVertical: 6, borderRadius: 13, borderWidth: 1, borderColor: on ? C.navy : C.line, backgroundColor: on ? '#F1F3FA' : C.surface }}>
      {Icon && <Icon size={15} color={on ? C.navy : C.ink2} strokeWidth={1.8} />}
      <View>
        <Text style={{ fontFamily: on ? F.med : F.reg, fontSize: 13, color: on ? C.navy : C.ink2 }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: F.reg, fontSize: 10.5, color: C.ink3, marginTop: 1 }}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

export const Toggle = ({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) => (
  <Switch accessibilityLabel={label} value={value} onValueChange={(v) => { tap(); onChange(v); }} trackColor={{ false: '#D7DCE8', true: C.navy }} thumbColor="#fff" />
);

export function StripedBar({ pct, tone = 'navy', height = 8 }: { pct: number; tone?: 'navy' | 'down' | 'up'; height?: number }) {
  const id = 'p' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = Math.min(Math.max(pct, 0), 100);
  const stripe = tone === 'down' ? '#E26A7E' : tone === 'up' ? '#3FA37A' : '#7584AF';
  const fill = tone === 'down' ? '#FBE1E6' : tone === 'up' ? '#DDF1E7' : '#E0E5F1';
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: '#EEF1F6', overflow: 'hidden' }}>
      <View style={{ width: `${w}%`, height: '100%', borderRadius: height / 2, overflow: 'hidden', backgroundColor: fill }}>
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id={id} patternUnits="userSpaceOnUse" width={4.5} height={4.5} patternTransform="rotate(40)">
              <Rect x={0} y={0} width={1.5} height={4.5} fill={stripe} />
            </Pattern>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
    </View>
  );
}

/* ---------- Layout ---------- */
export function Screen({ children, scroll = true, pad = 20 }: { children: React.ReactNode; scroll?: boolean; pad?: number }) {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      {scroll
        ? <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 36 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : <View style={{ flex: 1 }}>{children}</View>}
    </SafeAreaView>
  );
}

export function Header({ title, onBack, close, right }: { title: string; onBack?: () => void; close?: boolean; right?: React.ReactNode }) {
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {onBack ? <IconBtn Icon={close ? X : ChevronLeft} label={close ? 'Close' : 'Back'} onPress={onBack} /> : <View style={{ width: 40 }} />}
      <T v="h2" style={{ fontSize: 17 }}>{title}</T>
      {right ?? <View style={{ width: 40 }} />}
    </View>
  );
}

export function TitleBar({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <T v="h1">{title}</T>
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
      {chevron && <ChevronRight size={16} color={C.ink3} />}
    </View>
  );
  return onPress ? <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{body}</Pressable> : body;
}

export function Field({ label, value, onChangeText, placeholder, secure, numeric, autoFocus }: {
  label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; secure?: boolean; numeric?: boolean; autoFocus?: boolean;
}) {
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6 }}>
      <T v="caption">{label}</T>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.ink3} secureTextEntry={secure}
        autoFocus={autoFocus} keyboardType={numeric ? 'number-pad' : 'default'} autoCapitalize="none"
        style={{ fontFamily: F.reg, fontSize: 15, color: C.ink, paddingVertical: 4, outlineStyle: 'none' } as unknown as TextStyle} />
    </View>
  );
}

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,27,52,0.32)' }]} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, marginTop: 10 }} />
          <View style={{ padding: 20, paddingTop: 16 }}>{children}</View>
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
          {k === '' ? <View style={{ height: dark ? 50 : 58 }} /> : (
            <Pressable accessibilityLabel={k === 'del' ? 'Delete' : k} onPress={() => { tap(); onKey(k); }}
              style={({ pressed }) => ({ width: dark ? '86%' : 68, height: dark ? 50 : 58, borderRadius: dark ? 16 : 34, alignItems: 'center', justifyContent: 'center',
                backgroundColor: pressed ? (dark ? 'rgba(255,255,255,0.14)' : C.mist) : dark ? 'transparent' : C.surface,
                borderWidth: dark ? 0 : StyleSheet.hairlineWidth, borderColor: C.line })}>
              {k === 'del' ? <Delete size={22} color={fg} strokeWidth={1.6} /> : <Text style={{ fontFamily: F.light, fontSize: 26, color: fg }}>{k}</Text>}
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

export function PinDots({ count, shake }: { count: number; shake: Animated.Value }) {
  return (
    <Animated.View style={{ flexDirection: 'row', gap: 16, transform: [{ translateX: shake }] }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: i < count ? C.navy : '#B9C0D3', backgroundColor: i < count ? C.navy : 'transparent' }} />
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
  const max = () => Math.max(0, width.current - 52);
  const finish = () => Animated.timing(x, { toValue: max(), duration: 160, useNativeDriver: false }).start(() => { onConfirm(); x.setValue(0); });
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
      style={{ height: 56, borderRadius: 28, backgroundColor: 'rgba(8,14,40,0.38)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', justifyContent: 'center', overflow: 'hidden', opacity: disabled ? 0.5 : 1 }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fill, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.12)' }} />
      <Text style={{ textAlign: 'center', fontFamily: F.med, fontSize: 14, color: '#fff' }}>{label}</Text>
      <Animated.View {...pan.panHandlers} accessible accessibilityRole="button" accessibilityLabel={label}
        onAccessibilityTap={onConfirm}
        style={{ position: 'absolute', left: 4, top: 4, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }] }}>
        <ChevronRight size={22} color={C.navy} strokeWidth={2} />
      </Animated.View>
    </View>
  );
}
