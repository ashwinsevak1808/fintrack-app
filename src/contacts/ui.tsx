import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animated, DeviceEventEmitter, Image, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Check, ChartNoAxesColumn, Folder, Grip, History, MessageCircle, Phone, Search, SlidersHorizontal, UserRound, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { Contact } from '../lib/contacts';
import { KeyboardLift } from '../ui/keyboard';
import { tap } from '../ui/kit';
import { FF, Pal, avatarColors, usePal, useFolderStyle } from './theme';

export const abs = StyleSheet.absoluteFill;

/* ---------- Text ---------- */

export function Txt({ s = 15, w = 'semi', c, style, lines, children }: { s?: number; w?: 'med' | 'semi' | 'bold' | 'heavy' | 'black'; c?: string; style?: StyleProp<TextStyle>; lines?: number; children: React.ReactNode }) {
  const p = usePal();
  return <Text numberOfLines={lines} style={[{ fontFamily: FF[w], fontSize: s, color: c ?? p.ink }, style]}>{children}</Text>;
}

/* ---------- Screen and header ---------- */

export function CScreen({ children, edges = ['top'] }: { children: React.ReactNode; edges?: ('top' | 'bottom')[] }) {
  const p = usePal();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: p.bg }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      {children}
    </SafeAreaView>
  );
}

export function BigTitle({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  const p = usePal();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: FF.heavy, fontSize: 30, letterSpacing: -1, color: p.ink }}>{title}</Text>
        {sub ? <Text numberOfLines={1} style={{ fontFamily: FF.semi, fontSize: 12.5, color: p.ink3, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      {right ? <View style={{ flexDirection: 'row', gap: 8 }}>{right}</View> : null}
    </View>
  );
}

export function Btn({ Icon, onPress, label, solid, size = 42, color, bg }: { Icon: LucideIcon; onPress?: () => void; label: string; solid?: boolean; size?: number; color?: string; bg?: string }) {
  const p = usePal();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? (solid ? p.accent : p.surface), opacity: pressed ? 0.7 : 1 })}>
      <Icon size={size * 0.47} color={color ?? (solid ? '#fff' : p.ink)} strokeWidth={2.2} />
    </Pressable>
  );
}

export function SearchBar({ value, onChange, placeholder, onFilter, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; onFilter?: () => void; autoFocus?: boolean }) {
  const p = usePal();
  return (
    <View style={{ height: 48, borderRadius: 24, backgroundColor: p.s2, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
      <Search size={19} color={p.ink2} strokeWidth={2.2} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.ink3} autoFocus={autoFocus}
        style={{ flex: 1, fontFamily: FF.semi, fontSize: 15, color: p.ink, paddingVertical: 0, outlineStyle: 'none' } as any} />
      {value ? <Pressable accessibilityLabel="Clear search" hitSlop={8} onPress={() => onChange('')}><X size={18} color={p.ink2} /></Pressable>
        : onFilter ? <Pressable accessibilityLabel="Filters" hitSlop={8} onPress={onFilter}><SlidersHorizontal size={18} color={p.ink2} /></Pressable> : null}
    </View>
  );
}

export function Section({ title, right, style }: { title: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePal();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 8, paddingHorizontal: 22 }, style]}>
      <Text style={{ flex: 1, fontFamily: FF.heavy, fontSize: 12, letterSpacing: 0.5, color: p.ink3 }}>{title.toUpperCase()}</Text>
      {right}
    </View>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => {
  const p = usePal();
  return <View style={[{ backgroundColor: p.surface, borderRadius: 18, overflow: 'hidden' }, style]}>{children}</View>;
};

export function Pill({ label, on, onPress, left, style }: { label: string; on?: boolean; onPress?: () => void; left?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePal();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={label} onPress={() => { tap(); onPress?.(); }}
      style={[{ height: 34, borderRadius: 17, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? p.ink : p.surface }, style]}>
      {left}
      <Text numberOfLines={1} style={{ fontFamily: FF.bold, fontSize: 12.5, color: on ? p.bg : p.ink2 }}>{label}</Text>
    </Pressable>
  );
}

export function Check2({ on, round }: { on: boolean; round?: boolean }) {
  const p = usePal();
  return (
    <View style={{ width: 24, height: 24, borderRadius: round ? 12 : 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.accent : 'transparent', borderWidth: on ? 0 : 2, borderColor: p.ink3 }}>
      {on ? <Check size={15} color="#fff" strokeWidth={3.2} /> : null}
    </View>
  );
}

export function Primary({ title, onPress, Icon, kind = 'ink', disabled, style }: { title: string; onPress: () => void; Icon?: LucideIcon; kind?: 'ink' | 'soft' | 'danger' | 'green'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const p = usePal();
  const bg = kind === 'ink' ? p.ink : kind === 'soft' ? p.s2 : kind === 'danger' ? p.red : p.green;
  const fg = kind === 'ink' ? p.bg : kind === 'soft' ? p.ink : '#fff';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{ height: 50, borderRadius: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }, style]}>
      {Icon ? <Icon size={18} color={fg} strokeWidth={2.4} /> : null}
      <Text numberOfLines={1} style={{ fontFamily: FF.heavy, fontSize: 15, color: fg }}>{title}</Text>
    </Pressable>
  );
}

/* ---------- Avatar ---------- */

export const initials = (name: string) => {
  const w = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!w.length || /^\d/.test(w[0])) return '';
  return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0].slice(0, 2)).toUpperCase();
};
export function Face({ c, name, size = 42 }: { c?: Contact; name?: string; size?: number }) {
  const p = usePal();
  const n = c?.name || name || '';
  const [bg, fg] = avatarColors(p, n || '?');
  if (c?.photo) return <Image source={{ uri: c.photo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg }} />;
  const ini = initials(n);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {ini ? <Text style={{ fontFamily: FF.heavy, fontSize: size * 0.36, color: fg }}>{ini}</Text> : <UserRound size={size * 0.5} color={fg} strokeWidth={2.2} />}
    </View>
  );
}

/* ---------- Folder: back flap with a tab, papers, glossy gradient front ---------- */

export function FolderArt({ path, w, h, papers = true, children, colors }: { path: string; w: number; h: number; papers?: boolean; children?: React.ReactNode; colors?: [string, string] }) {
  const st = useFolderStyle().of(path);
  const [a, b] = colors ?? st.grad;
  const id = 'f' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = Math.min(14, w * 0.15), th = Math.max(3, h * 0.1), tw = w * 0.42, fy = h * 0.3;
  const back = `M0 ${r} Q0 0 ${r} 0 L${tw - r * 0.7} 0 C${tw} 0 ${tw} ${th} ${tw + r * 0.8} ${th} L${w - r} ${th} Q${w} ${th} ${w} ${th + r} L${w} ${h - r} Q${w} ${h} ${w - r} ${h} L${r} ${h} Q0 ${h} 0 ${h - r} Z`;
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} style={abs}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.9" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
          <LinearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fff" stopOpacity={0.35} /><Stop offset="0.45" stopColor="#fff" stopOpacity={0} /></LinearGradient>
        </Defs>
        <Path d={back} fill={b} />
        {papers ? <Rect x={w * 0.1} y={th + 5} width={w * 0.8} height={h} rx={r * 0.5} fill="#fff" opacity={0.5} transform={`rotate(3 ${w / 2} ${h / 2})`} /> : null}
        {papers ? <Rect x={w * 0.08} y={th + 3} width={w * 0.8} height={h} rx={r * 0.5} fill="#fff" opacity={0.95} transform={`rotate(-2 ${w / 2} ${h / 2})`} /> : null}
        <Rect x={0} y={fy} width={w} height={h - fy} rx={r} fill={`url(#${id})`} />
        <Rect x={0} y={fy} width={w} height={h - fy} rx={r} fill={`url(#${id}g)`} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: fy, bottom: 0 }}>{children}</View>
    </View>
  );
}
export const MiniFolder = ({ path, size = 30 }: { path: string; size?: number }) => <FolderArt path={path} w={size} h={size * 0.8} papers={false} />;

// A folder in a grid: icon and count on top, name and what's inside at the bottom.
export function FolderTile({ path, name, count, sub, w, onPress, onLongPress }: { path: string; name: string; count: number; sub: string; w: number; onPress: () => void; onLongPress?: () => void }) {
  const st = useFolderStyle().of(path);
  const h = Math.round(w * 0.94);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${count} people`} onPress={() => { tap(); onPress(); }} onLongPress={onLongPress} delayLongPress={350}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <FolderArt path={path} w={w} h={h}>
        <View style={{ flex: 1, paddingHorizontal: 9, paddingVertical: 7, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <st.Icon size={15} color="rgba(255,255,255,0.92)" strokeWidth={2.4} />
            <Text style={{ fontFamily: FF.black, fontSize: 17, letterSpacing: -0.5, color: '#fff' }}>{count}</Text>
          </View>
          <View>
            <Text numberOfLines={1} style={{ fontFamily: FF.heavy, fontSize: 12.5, color: '#fff' }}>{name}</Text>
            <Text numberOfLines={1} style={{ fontFamily: FF.semi, fontSize: 10, color: 'rgba(255,255,255,0.88)' }}>{sub}</Text>
          </View>
        </View>
      </FolderArt>
    </Pressable>
  );
}

// The small coloured dot for a folder, as used beside a contact's details.
export function FolderDot({ path, size = 8 }: { path: string; size?: number }) {
  const [a, b] = useFolderStyle().of(path).grad;
  const id = 'd' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size}><Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs>
      <Rect x={0} y={0} width={size} height={size} rx={size / 2} fill={`url(#${id})`} /></Svg>
  );
}

/* ---------- Swipe a row: right to call, left to message ---------- */

// A row that was dragged must not also open on release: rows check this before opening.
let swipedAt = 0;
export const justSwiped = () => Date.now() - swipedAt < 400;

export function SwipeRow({ children, onRight, onLeft, disabled }: { children: React.ReactNode; onRight?: () => void; onLeft?: () => void; disabled?: boolean }) {
  const p = usePal();
  const x = useRef(new Animated.Value(0)).current;
  const cb = useRef({ onRight, onLeft, disabled });
  cb.current = { onRight, onLeft, disabled };
  const pr = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => !cb.current.disabled && Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderGrant: () => { swipedAt = Date.now(); },
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_e, g) => { const v = Math.max(-150, Math.min(150, g.dx)); x.setValue(v > 0 && !cb.current.onRight ? 0 : v < 0 && !cb.current.onLeft ? 0 : v); },
    onPanResponderRelease: (_e, g) => {
      swipedAt = Date.now();
      if (g.dx > 96 && cb.current.onRight) { tap(); cb.current.onRight(); }
      else if (g.dx < -96 && cb.current.onLeft) { tap(); cb.current.onLeft(); }
      Animated.spring(x, { toValue: 0, useNativeDriver: Platform.OS !== 'web', bounciness: 6 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start(),
  }), []);
  const showR = x.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' });
  const showL = x.interpolate({ inputRange: [-24, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  return (
    <View>
      <Animated.View style={[abs, { opacity: showR, backgroundColor: p.green, flexDirection: 'row', alignItems: 'center', paddingLeft: 26, gap: 8 }]}>
        <Phone size={20} color="#fff" strokeWidth={2.4} /><Text style={{ fontFamily: FF.heavy, fontSize: 13, color: '#fff' }}>Call</Text>
      </Animated.View>
      <Animated.View style={[abs, { opacity: showL, backgroundColor: p.blue, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 26, gap: 8 }]}>
        <Text style={{ fontFamily: FF.heavy, fontSize: 13, color: '#fff' }}>Message</Text><MessageCircle size={20} color="#fff" strokeWidth={2.4} />
      </Animated.View>
      <Animated.View {...pr.panHandlers} style={{ transform: [{ translateX: x }] }}>{children}</Animated.View>
    </View>
  );
}

/* ---------- Sheet and dialog ---------- */

export function CSheet({ open, onClose, children, title, sub, footer, full }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string; sub?: string; footer?: React.ReactNode; full?: boolean }) {
  const p = usePal();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardLift style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[abs, { backgroundColor: p.dim }]} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: p.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: height * 0.92, height: full ? height * 0.88 : undefined }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: p.line, marginTop: 10 }} />
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FF.heavy, fontSize: 20, letterSpacing: -0.4, color: p.ink }}>{title}</Text>
                {sub ? <Text style={{ fontFamily: FF.semi, fontSize: 12.5, color: p.ink3, marginTop: 2 }}>{sub}</Text> : null}
              </View>
              <Btn Icon={X} label="Close" size={34} bg={p.s2} onPress={onClose} />
            </View>
          ) : null}
          <ScrollView style={{ flexGrow: full ? 1 : 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 }}>{footer}</View> : null}
        </SafeAreaView>
      </KeyboardLift>
    </Modal>
  );
}

export function CDialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const p = usePal();
  const { width } = useWindowDimensions();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (open) { v.setValue(0); Animated.spring(v, { toValue: 1, useNativeDriver: Platform.OS !== 'web', damping: 18, stiffness: 220 }).start(); } }, [open]);
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={[abs, { backgroundColor: p.dim }]} />
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 }}>
        <Animated.View style={{ width: Math.min(width - 44, 420), backgroundColor: p.surface, borderRadius: 28, padding: 20, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

// A bar at the bottom with a message and one action (Undo), gone after a few seconds. Shown above every screen,
// so an Undo stays on screen after going back.
export interface ToastMsg { text: string; action?: string; onAction?: () => void; ms?: number }
const TEVT = 'fintrack:contacts-toast';
export const toast = (t: ToastMsg | null) => DeviceEventEmitter.emit(TEVT, t);
export function ToastHost() {
  const [t, setT] = useState<ToastMsg | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => { const s = DeviceEventEmitter.addListener(TEVT, setT); return () => s.remove(); }, []);
  useEffect(() => { if (!t) return; const id = setTimeout(() => setT(null), t.ms ?? 4500); return () => clearTimeout(id); }, [t]);
  return <Toast text={t?.text ?? null} action={t?.action} onAction={() => { const a = t?.onAction; setT(null); a?.(); }} bottom={insets.bottom + 78} />;
}
function Toast({ text, action, onAction, bottom = 100 }: { text: string | null; action?: string; onAction?: () => void; bottom?: number }) {
  const p = usePal();
  if (!text) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom }}>
      <View style={{ borderRadius: 16, backgroundColor: p.dark ? '#F2F3F7' : '#14161C', paddingLeft: 16, paddingRight: 6, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: FF.semi, fontSize: 13.5, color: p.dark ? '#101218' : '#fff', paddingVertical: 10 }}>{text}</Text>
        {action ? (
          <Pressable accessibilityRole="button" onPress={onAction} style={{ paddingHorizontal: 12, height: 38, justifyContent: 'center' }}>
            <Text style={{ fontFamily: FF.heavy, fontSize: 14, color: p.dark ? '#2F6BFF' : '#86A8FF' }}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/* ---------- Bottom bar: docked, open tab in a soft pill, dial pad in the middle ---------- */

export const TAB_ITEMS: [string, string, LucideIcon][] = [['People', 'Contacts', UserRound], ['Recents', 'Recents', History], ['Folders', 'Folders', Folder], ['Insights', 'Insights', ChartNoAxesColumn]];
export function ContactsBar({ current, go, dial }: { current: string; go: (name: string) => void; dial: () => void }) {
  const p = usePal();
  const insets = useSafeAreaInsets();
  const item = ([name, label, Icon]: [string, string, LucideIcon]) => {
    const on = current === name;
    return (
      <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => { if (!on) { tap(); go(name); } }}
        style={{ flex: 1, alignItems: 'center', paddingTop: 8, height: 64 }}>
        <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.accentSoft : 'transparent' }}>
          <Icon size={22} color={on ? p.accent : p.ink2} strokeWidth={on ? 2.4 : 2} />
        </View>
        <Text style={{ fontFamily: on ? FF.heavy : FF.semi, fontSize: 11.5, marginTop: 3, color: on ? p.ink : p.ink3 }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', backgroundColor: p.nav, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.line, paddingBottom: insets.bottom, paddingHorizontal: 6 }}>
      {TAB_ITEMS.slice(0, 2).map(item)}
      <View style={{ flex: 1, alignItems: 'center', paddingTop: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dial pad" onPress={() => { tap(); dial(); }}
          style={({ pressed }) => ({ width: 60, height: 48, borderRadius: 17, backgroundColor: p.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
          <Grip size={22} color={p.bg} strokeWidth={2.4} />
        </Pressable>
      </View>
      {TAB_ITEMS.slice(2).map(item)}
    </View>
  );
}
