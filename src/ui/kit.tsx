import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, StyleProp, StyleSheet,
  Switch, Text, TextInput, TextProps, TextStyle, View, ViewStyle, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Delete, SlidersHorizontal, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F, R } from '../theme';
import { inr } from '../lib/format';
import { useStore } from '../store';
import { Glow } from './brand';
import { FormScroll, KeyboardLift, announceFocus } from './keyboard';
import { Backdrop } from './blur';

export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };
export const thud = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

/* ---------- Spring press ---------- */
const OUTER = new Set(['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'height', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  'width', 'minWidth', 'maxWidth', 'position', 'top', 'left', 'right', 'bottom', 'zIndex']);
// Every tappable thing shrinks a little while pressed and springs back, so taps feel the same across the app.
export function Spring({ onPress, style, children, scaleTo = 0.96, disabled, hitSlop, accessibilityLabel, accessibilityRole, accessibilityState, onLayout }: {
  onPress?: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; scaleTo?: number; disabled?: boolean; hitSlop?: number;
  accessibilityLabel?: string; accessibilityRole?: any; accessibilityState?: any; onLayout?: (e: any) => void;
}) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number, soft?: boolean) => Animated.spring(v, { toValue: x, useNativeDriver: true, speed: soft ? 18 : 40, bounciness: soft ? 10 : 0 }).start();
  // Sizing and placement go on the outer touch area, looks go on the inner view that springs.
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, any>;
  const outer: Record<string, any> = {};
  const inner: Record<string, any> = {};
  for (const k of Object.keys(flat)) (OUTER.has(k) ? outer : inner)[k] = flat[k];
  // Only fill when the outer box has a set height (or is stretched by its row). Growing into an open space
  // made round buttons turn into tall capsules inside headers on Android.
  if (outer.height !== undefined || outer.flex !== undefined || outer.alignSelf === 'stretch') inner.flexGrow = 1;
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={hitSlop} onPressIn={() => to(scaleTo)} onPressOut={() => to(1, true)} onLayout={onLayout} style={outer}
      accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole} accessibilityState={accessibilityState}>
      <Animated.View style={[inner, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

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
export const HIDDEN = '₹ ••••';
export function useRupees() {
  const { hidden } = useStore();
  return (n: number) => (hidden ? HIDDEN : (n < 0 ? '−' : '') + '₹' + inr(n));
}

// What a hidden amount looks like everywhere: the rupee sign and four even dots sized to the text,
// instead of bullet characters that render at different sizes in different places.
export function MaskDots({ size = 15, color = C.ink, rupee = true }: { size?: number; color?: string; rupee?: boolean }) {
  const d = Math.max(4, Math.round(size * 0.3));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: Math.round(size * 1.3), gap: Math.max(3, Math.round(size * 0.16)) }}
      accessibilityLabel="Amount hidden">
      {rupee && <Text style={{ fontFamily: F.bold, fontSize: size, color, marginRight: Math.round(size * 0.1) }}>₹</Text>}
      {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: color, opacity: 0.8 }} />)}
    </View>
  );
}

// Text for an amount. Shows MaskDots when amounts are hidden, so hidden values look the same in every list and card.
export function Amt({ children, style, numberOfLines = 1 }: { children: React.ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const str = React.Children.toArray(children).join('');
  if (str.includes('••••')) {
    const f = StyleSheet.flatten(style) ?? {};
    const prefix = str.slice(0, str.indexOf('₹')).replace(/[+−-]/g, '').trim();
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: f.marginTop, marginBottom: f.marginBottom, alignSelf: f.alignSelf }}>
        {prefix ? <Text style={[style, { flexShrink: 1 }]} numberOfLines={1}>{prefix}</Text> : null}
        <MaskDots size={(f.fontSize as number) ?? 15} color={(f.color as string) ?? C.ink} />
      </View>
    );
  }
  return <Text style={[{ fontVariant: ['tabular-nums'] }, style]} numberOfLines={numberOfLines}>{children}</Text>;
}

export function BigMoney({ value, size = 40, color = C.ink, sub, decimals = false, sign, style }: {
  value: number; size?: number; color?: string; sub?: string; decimals?: boolean; sign?: '+' | '−'; style?: StyleProp<ViewStyle>;
}) {
  const { hidden } = useStore();
  const lh = Math.round(size * 1.15);
  const base: TextStyle = { fontFamily: F.bold, fontSize: size, lineHeight: lh, color, letterSpacing: -size * 0.035, fontVariant: ['tabular-nums'] };
  const paise = String(Math.round((Math.abs(value) % 1) * 100)).padStart(2, '0');
  const neg = value < 0 && !hidden;
  // The rupee sign is the same size, weight and colour as the digits, everywhere.
  const rupee = <Text style={[base, { marginRight: size * 0.03 }]}>₹</Text>;
  if (hidden) {
    return (
      <View style={[{ flexDirection: 'row', alignItems: 'center', height: lh }, style]}>
        {rupee}
        <View style={{ flexDirection: 'row', gap: size * 0.2, marginLeft: size * 0.08 }}>
          {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ width: size * 0.26, height: size * 0.26, borderRadius: size, backgroundColor: color, opacity: 0.85 }} />)}
        </View>
      </View>
    );
  }
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start' }, style]}>
      {(neg || sign) && <Text style={base}>{neg ? '−' : sign}</Text>}
      {rupee}
      <Text style={base} numberOfLines={1}>{inr(value)}</Text>
      {decimals && (
        <Text style={{ fontFamily: F.semi, fontSize: size * 0.4, lineHeight: size * 0.5, color: sub ?? color, opacity: sub ? 1 : 0.5, alignSelf: 'flex-end', marginBottom: size * 0.18, marginLeft: 1 }}>.{paise}</Text>
      )}
    </View>
  );
}

/* ---------- Surfaces ---------- */
export const Card = ({ children, style, pad = 16 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) => (
  <View style={[{ backgroundColor: C.surface, borderRadius: R.card, padding: pad }, style]}>{children}</View>
);

export const Divider = ({ inset = 0 }: { inset?: number }) => (
  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: inset }} />
);

export function Section({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 }, style]}>
      <T v="h2">{title}</T>
      {action ? (
        <Pressable hitSlop={10} onPress={() => { tap(); onAction?.(); }} style={{ height: 28, paddingHorizontal: 12, borderRadius: 8, backgroundColor: C.mist, justifyContent: 'center' }}>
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
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 24, paddingHorizontal: 8, borderRadius: 6, backgroundColor: bg, alignSelf: 'flex-start' }, style]}>
      {Arrow && <Arrow size={12} color={fg} strokeWidth={2.6} />}
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: fg }}>{text}</Text>
    </View>
  );
}

export function IconCircle({ Icon, size = 40, bg = C.mist, color = C.navy, square }: { Icon: LucideIcon; size?: number; bg?: string; color?: string; square?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: square ? size * 0.26 : size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size * 0.48} color={color} strokeWidth={2} />
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#E3E8F6', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.4, color: C.navy }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export function IconBtn({ Icon, onPress, label, size = 40, tone = 'light', dot, active }: { Icon: LucideIcon; onPress?: () => void; label: string; size?: number; tone?: 'light' | 'ghost' | 'dark'; dot?: boolean; active?: boolean }) {
  const bg = active ? C.navy : tone === 'light' ? C.surface : tone === 'ghost' ? C.mist : 'rgba(255,255,255,0.16)';
  const fg = active || tone === 'dark' ? '#fff' : C.ink;
  return (
    <Spring accessibilityLabel={label} accessibilityRole="button" accessibilityState={active === undefined ? undefined : { selected: active }} onPress={() => { tap(); onPress?.(); }} hitSlop={6} scaleTo={0.9}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size * 0.46} color={fg} strokeWidth={2.1} fill={active ? fg : 'none'} />
      {dot && <View style={{ position: 'absolute', top: size * 0.22, right: size * 0.24, width: 7, height: 7, borderRadius: 4, backgroundColor: C.down, borderWidth: 1.5, borderColor: '#fff' }} />}
    </Spring>
  );
}

export function Button({ title, onPress, kind = 'primary', size = 'lg', Icon, style, disabled, color }: {
  title: string; onPress?: () => void; kind?: 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger' | 'white'; size?: 'sm' | 'md' | 'lg'; Icon?: LucideIcon; style?: StyleProp<ViewStyle>; disabled?: boolean; color?: string;
}) {
  const h = size === 'lg' ? 48 : size === 'md' ? 40 : 32;
  const accent = color ?? C.navy;
  // Flat fills only: no borders, no shadows.
  // primary: solid accent. tonal / outline: soft navy fill. danger: soft red fill. ghost: text only.
  const bg = kind === 'primary' ? accent : kind === 'tonal' || kind === 'outline' ? '#E9EDF7' : kind === 'danger' ? C.downBg : kind === 'ghost' ? 'transparent' : '#fff';
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.down : accent;
  const border = null;
  return (
    <Spring disabled={disabled} accessibilityRole="button" accessibilityLabel={title} onPress={() => { tap(); onPress?.(); }} scaleTo={0.97}
      style={[{ height: h, borderRadius: size === 'sm' ? 8 : R.btn, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
        paddingHorizontal: size === 'sm' ? 12 : size === 'md' ? 14 : 18, opacity: disabled ? 0.4 : 1 }, border, style]}>
      {Icon && <Icon size={size === 'sm' ? 14 : 17} color={fg} strokeWidth={2.4} />}
      <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bold, fontSize: size === 'lg' ? 15 : size === 'md' ? 13.5 : 12.5, color: fg, letterSpacing: -0.1 }}>{title}</Text>
    </Spring>
  );
}

// A choice between a few options, shown as chips (used in place of segmented tabs).
export function Choice<K extends string>({ items, value, onChange, style }: { items: [K, string, LucideIcon?][]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>
      {items.map(([k, label, Icon]) => <Chip key={k} label={label} Icon={Icon} on={k === value} onPress={() => onChange(k)} />)}
    </View>
  );
}

export function Chip({ label, sub, on, onPress, Icon, color, onRemove }: { label: string; sub?: string; on?: boolean; onPress?: () => void; Icon?: LucideIcon; color?: string; onRemove?: () => void }) {
  const accent = color ?? C.navy;
  return (
    <Spring onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={label} scaleTo={0.94}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: sub ? 42 : 34, paddingHorizontal: 12, paddingVertical: 5, borderRadius: R.chip,
        backgroundColor: on ? accent : '#E9EDF7' }}>
      {on && !Icon && !onRemove ? <Check size={13} color="#fff" strokeWidth={3} /> : null}
      {Icon && <Icon size={14} color={on ? '#fff' : accent} strokeWidth={2.3} />}
      <View>
        <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: on ? '#fff' : C.ink }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: F.med, fontSize: 10.5, color: on ? 'rgba(255,255,255,0.75)' : C.ink3, marginTop: 1 }}>{sub}</Text> : null}
      </View>
      {onRemove ? (
        <Pressable hitSlop={8} accessibilityLabel={`Remove ${label}`} onPress={() => { tap(); onRemove(); }}>
          <X size={13} color={on ? '#fff' : C.ink2} strokeWidth={2.6} />
        </Pressable>
      ) : null}
    </Spring>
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
// Every screen: light background, a soft glow in the top-right corner.
export function Screen({ children, scroll = true, pad = 20, overlay }: { children: React.ReactNode; scroll?: boolean; pad?: number; overlay?: React.ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        {scroll
          ? <FormScroll contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 40 }}>{children}</FormScroll>
          : <View style={{ flex: 1 }}>{children}</View>}
      </SafeAreaView>
      {overlay}
    </View>
  );
}

// The round back (or close) button used by every header.
export function BackButton({ onPress, close, dark }: { onPress: () => void; close?: boolean; dark?: boolean }) {
  const Icon = close ? X : ChevronLeft;
  return (
    <Spring onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={close ? 'Close' : 'Back'} hitSlop={8} scaleTo={0.9}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,255,255,0.14)' : C.surface }}>
      <Icon size={20} color={dark ? '#fff' : C.ink} strokeWidth={2.4} style={!close ? { marginLeft: -2 } : undefined} />
    </Spring>
  );
}

// One header for every screen: round back button, title on the left, actions on the right.
export function Header({ title, sub, onBack, close, right }: { title: string; sub?: string; onBack?: () => void; close?: boolean; right?: React.ReactNode }) {
  return (
    <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {onBack ? <BackButton onPress={onBack} close={close} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 18, letterSpacing: -0.3, color: C.ink }}>{title}</Text>
        {sub ? <Text numberOfLines={1} style={{ fontFamily: F.med, fontSize: 12, color: C.ink3, marginTop: 1 }}>{sub}</Text> : null}
      </View>
      {right ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View> : null}
    </View>
  );
}

export function TitleBar({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {sub ? <T v="over" numberOfLines={1}>{sub}</T> : null}
        <T v="h1" numberOfLines={1}>{title}</T>
      </View>
      {right ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View> : null}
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

export function Field({ label, value, onChangeText, placeholder, secure, numeric, autoFocus, maxLength, prefix, hint, error, keyboard, caps, right, multiline, disabled }: {
  label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; secure?: boolean; numeric?: boolean; autoFocus?: boolean; maxLength?: number; prefix?: string;
  hint?: string; error?: string; keyboard?: 'default' | 'email-address' | 'phone-pad' | 'number-pad' | 'decimal-pad'; caps?: 'none' | 'words' | 'sentences'; right?: React.ReactNode;
  multiline?: boolean; disabled?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  const line = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(line, { toValue: focus ? 1 : 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [focus]);
  const active = focus || value.length > 0;
  return (
    <View style={{ paddingTop: 2, opacity: disabled ? 0.6 : 1 }}>
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, letterSpacing: 0.2, color: error ? C.down : focus ? C.navy : C.ink3 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 38 }}>
        {prefix ? <Text style={{ fontFamily: F.semi, fontSize: 16, color: active ? C.ink : C.ink3, marginRight: 3 }}>{prefix}</Text> : null}
        <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#B8BDCC" secureTextEntry={secure} maxLength={maxLength}
          autoFocus={autoFocus} onFocus={() => { setFocus(true); announceFocus(); }} onBlur={() => setFocus(false)} underlineColorAndroid="transparent" selectionColor={C.navy}
          keyboardType={keyboard ?? (numeric ? 'number-pad' : 'default')} autoCapitalize={caps ?? (numeric || secure || keyboard === 'email-address' ? 'none' : 'words')}
          multiline={multiline} editable={!disabled} textAlignVertical={multiline ? 'top' : 'center'}
          style={[inputStyle, { flex: 1, minWidth: 0, fontSize: 16, paddingVertical: 6, color: disabled ? C.ink3 : C.ink }, multiline && { minHeight: 72, lineHeight: 22 }]} />
        {right}
      </View>
      <View style={{ height: 2, backgroundColor: C.line, borderRadius: 1, overflow: 'hidden' }}>
        <Animated.View style={{ height: 2, backgroundColor: error ? C.down : C.navy, width: line.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
      {error || hint ? <Text style={{ fontFamily: F.med, fontSize: 11.5, color: error ? C.down : C.ink3, marginTop: 5 }}>{error || hint}</Text> : null}
    </View>
  );
}

export function Sheet({ visible, onClose, children, title, sub, footer }: { visible: boolean; onClose: () => void; children: React.ReactNode; title?: string; sub?: string; footer?: React.ReactNode }) {
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardLift style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,21,48,0.45)' }]} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.surface, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, maxHeight: height * 0.9, flexShrink: 1 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#D9DDE8', marginTop: 8 }} />
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
              <View style={{ flex: 1 }}>
                <T v="h2">{title}</T>
                {sub ? <T v="caption" style={{ marginTop: 2 }}>{sub}</T> : null}
              </View>
              <IconBtn Icon={X} label="Close" tone="ghost" size={32} onPress={onClose} />
            </View>
          ) : null}
          <FormScroll fit contentContainerStyle={{ padding: 20, paddingTop: title ? 12 : 16 }}>{children}</FormScroll>
          {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line }}>{footer}</View> : null}
        </SafeAreaView>
      </KeyboardLift>
    </Modal>
  );
}

// A centred popup over a blurred screen, for reading one thing (an entry's details) and acting on it.
export function Dialog({ visible, onClose, children, footer }: { visible: boolean; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const { height, width } = useWindowDimensions();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (visible) { v.setValue(0); Animated.spring(v, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 220, mass: 0.8 }).start(); } }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Backdrop />
      <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 }}>
        <Animated.View style={{ width: Math.min(width - 36, 440), maxHeight: height * 0.82, backgroundColor: C.surface, borderRadius: R.sheet, overflow: 'hidden',
          opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          <ScrollView bounces={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
          {footer ? <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line }}>{footer}</View> : null}
        </Animated.View>
      </View>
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
      style={{ height: 56, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', overflow: 'hidden', opacity: disabled ? 0.5 : 1 }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fill, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)' }} />
      <Text style={{ textAlign: 'center', fontFamily: F.semi, fontSize: 14.5, color: '#fff' }}>{label}</Text>
      <Animated.View {...pan.panHandlers} accessible accessibilityRole="button" accessibilityLabel={label}
        onAccessibilityTap={onConfirm}
        style={{ position: 'absolute', left: 4, top: 4, width: 48, height: 48, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }] }}>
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

/* ---------- Underline tabs ---------- */
export function UnderlineTabs<K extends string>({ items, value, onChange, style }: { items: [K, string, number?][]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  const [boxes, setBoxes] = useState<Record<string, { x: number; w: number }>>({});
  const x = useRef(new Animated.Value(0)).current;
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const b = boxes[value];
    if (!b) return;
    Animated.parallel([
      Animated.spring(x, { toValue: b.x, useNativeDriver: false, speed: 18, bounciness: 4 }),
      Animated.spring(w, { toValue: b.w, useNativeDriver: false, speed: 18, bounciness: 4 }),
    ]).start();
  }, [value, boxes]);
  return (
    <View style={[{ borderBottomWidth: 1, borderBottomColor: C.line }, style]}>
      <View style={{ flexDirection: 'row', gap: 18 }}>
        {items.map(([k, label, count]) => {
          const on = k === value;
          return (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
              onLayout={(e) => { const { x: lx, width } = e.nativeEvent.layout; setBoxes((bx) => (bx[k]?.x === lx && bx[k]?.w === width ? bx : { ...bx, [k]: { x: lx, w: width } })); }}
              onPress={() => { tap(); onChange(k); }} style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontFamily: on ? F.bold : F.semi, fontSize: 14, color: on ? C.ink : C.ink3 }}>{label}</Text>
              {count !== undefined ? (
                <View style={{ minWidth: 20, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: on ? C.navy : C.mist, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: F.bold, fontSize: 10.5, color: on ? '#fff' : C.ink2 }}>{count}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Animated.View style={{ position: 'absolute', bottom: -1, height: 2.5, borderRadius: 2, backgroundColor: C.navy, left: x, width: w }} />
    </View>
  );
}

/* ---------- Filter pills ---------- */
export function DropPill({ label, onPress, dark, Icon }: { label: string; onPress: () => void; dark?: boolean; Icon?: LucideIcon }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Spring accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }} scaleTo={0.95}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: Icon ? 11 : 14, paddingRight: 10, borderRadius: R.chip,
          backgroundColor: dark ? 'rgba(255,255,255,0.14)' : C.surface }}>
        {Icon && <Icon size={14} color={dark ? '#fff' : C.navy} strokeWidth={2.4} />}
        <Text style={{ fontFamily: F.bold, fontSize: 13, color: dark ? '#fff' : C.ink }}>{label}</Text>
        <ChevronDown size={15} color={dark ? 'rgba(255,255,255,0.8)' : C.ink2} strokeWidth={2.4} />
      </Spring>
    </View>
  );
}

export function FilterBtn({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <Spring accessibilityRole="button" accessibilityLabel={count ? `Filters, ${count} on` : 'Filters'} onPress={() => { tap(); onPress(); }} scaleTo={0.9}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: count ? C.navy : C.surface, alignItems: 'center', justifyContent: 'center' }}>
      <SlidersHorizontal size={17} color={count ? '#fff' : C.ink} strokeWidth={2.3} />
      {count ? (
        <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.down, borderWidth: 2, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.bold, fontSize: 9.5, color: '#fff' }}>{count}</Text>
        </View>
      ) : null}
    </Spring>
  );
}

/* ---------- Small pieces ---------- */
export function Stat({ label, value, tone, sub }: { label: string; value: string; tone?: 'up' | 'down'; sub?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <T v="caption" numberOfLines={1}>{label}</T>
      <View style={{ marginTop: 2 }}><Amt style={{ fontFamily: F.bold, fontSize: 15, letterSpacing: -0.3, color: tone === 'up' ? C.up : tone === 'down' ? C.down : C.ink }}>{value}</Amt></View>
      {sub ? <T v="caption" numberOfLines={1} style={{ marginTop: 1 }}>{sub}</T> : null}
    </View>
  );
}

export function Empty({ Icon, title, sub, action, onAction }: { Icon: LucideIcon; title: string; sub?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20 }}>
      <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={24} color={C.navy} strokeWidth={2} />
      </View>
      <T v="title" style={{ marginTop: 12, textAlign: 'center' }}>{title}</T>
      {sub ? <T v="caption" style={{ marginTop: 4, textAlign: 'center', maxWidth: 260 }}>{sub}</T> : null}
      {action ? <Button title={action} size="md" kind="tonal" style={{ marginTop: 14 }} onPress={onAction} /> : null}
    </View>
  );
}

export const Label = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => (
  <Text style={[{ fontFamily: F.semi, fontSize: 11.5, letterSpacing: 0.2, color: C.ink3, marginBottom: 8 }, style]}>{children}</Text>
);
