import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, PanResponder, Pressable, ScrollView, ScrollViewInstance, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { Check, ChevronDown, ChevronLeft, Copy, Search, Trash2, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F, NAVY } from '../theme';
import { Glow } from './brand';
import { Button, Divider, IconCircle, Sheet, Spring, T, inputStyle, tap, thud } from './kit';

/* ---------- Scaffold ---------- */
// Every screen: light background with a soft glow in the top-right corner.
export function Scaffold({ children, scroll = true, pad = 20, edges = ['top'] as ('top' | 'bottom')[] }: { children: React.ReactNode; scroll?: boolean; pad?: number; edges?: ('top' | 'bottom')[] }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow />
      <SafeAreaView edges={edges} style={{ flex: 1 }}>
        {scroll
          ? <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 48 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          : <View style={{ flex: 1, paddingHorizontal: pad }}>{children}</View>}
      </SafeAreaView>
    </View>
  );
}

/* ---------- Header ---------- */
// One header for every screen. The back button is always a 40 px white circle with a border.
export function BackBtn({ onPress, close, dark }: { onPress: () => void; close?: boolean; dark?: boolean }) {
  const Icon = close ? X : ChevronLeft;
  return (
    <Spring onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={close ? 'Close' : 'Back'} hitSlop={8} scaleTo={0.9}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,255,255,0.14)' : C.surface, borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.2)' : C.border }}>
      <Icon size={20} color={dark ? '#fff' : C.ink} strokeWidth={2.4} style={!close ? { marginLeft: -2 } : undefined} />
    </Spring>
  );
}

export function AppBar({ title, sub, onBack, close, right, large, dark }: { title: string; sub?: string; onBack?: () => void; close?: boolean; right?: React.ReactNode; large?: boolean; dark?: boolean }) {
  const fg = dark ? '#fff' : C.ink;
  if (large) {
    return (
      <View style={{ paddingTop: 4, paddingBottom: 8 }}>
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {onBack ? <BackBtn onPress={onBack} close={close} dark={dark} /> : <View />}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View>
        </View>
        {sub ? <Text style={{ fontFamily: F.semi, fontSize: 11, letterSpacing: 0.8, color: dark ? 'rgba(255,255,255,0.6)' : C.ink3, marginTop: onBack ? 12 : 0, textTransform: 'uppercase' }}>{sub}</Text> : null}
        <Text style={{ fontFamily: F.bold, fontSize: 26, letterSpacing: -0.6, color: fg, marginTop: 2 }}>{title}</Text>
      </View>
    );
  }
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {onBack ? <BackBtn onPress={onBack} close={close} dark={dark} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 17, letterSpacing: -0.2, color: fg }}>{title}</Text>
        {sub ? <Text numberOfLines={1} style={{ fontFamily: F.med, fontSize: 12, color: dark ? 'rgba(255,255,255,0.6)' : C.ink3 }}>{sub}</Text> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View>
    </View>
  );
}

/* ---------- Collapsing (sliver) header ---------- */
// A navy header joined to the main card, edge to edge. As you scroll, the card drifts up slower than the page
// and fades, and a compact bar with the title and one figure slides in at the top.
export function SliverScreen({ top, hero, collapsedTitle, collapsedRight, children, heroPad = 20 }: {
  top: React.ReactNode; hero: React.ReactNode; collapsedTitle: string; collapsedRight?: React.ReactNode; children: React.ReactNode; heroPad?: number;
}) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(0)).current;
  const [h, setH] = useState(320);
  const barH = insets.top + 56;
  const fadeStart = Math.max(1, h - barH - 80);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow top={h - 120} right={-200} opacity={0.14} />
      <Animated.ScrollView scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true })}>
        <View onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
          <LinearGradient colors={[NAVY[700], NAVY[900]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top, paddingHorizontal: heroPad, paddingBottom: 22 }}>
            <Glow size={360} color="#8FA4FF" opacity={0.32} top={-160} right={-140} />
            {top}
            <Animated.View style={{
              opacity: y.interpolate({ inputRange: [0, fadeStart], outputRange: [1, 0.15], extrapolate: 'clamp' }),
              transform: [
                { translateY: y.interpolate({ inputRange: [-200, 0, h], outputRange: [-40, 0, h * 0.4], extrapolate: 'clamp' }) },
                { scale: y.interpolate({ inputRange: [-200, 0, h], outputRange: [1.06, 1, 0.94], extrapolate: 'clamp' }) },
              ],
            }}>
              {hero}
            </Animated.View>
          </LinearGradient>
        </View>
        {children}
      </Animated.ScrollView>
      <Animated.View pointerEvents="box-none" style={{
        position: 'absolute', left: 0, right: 0, top: 0, height: barH, paddingTop: insets.top, backgroundColor: NAVY[800],
        opacity: y.interpolate({ inputRange: [fadeStart, fadeStart + 50], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [{ translateY: y.interpolate({ inputRange: [fadeStart, fadeStart + 50], outputRange: [-10, 0], extrapolate: 'clamp' }) }],
      }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 }}>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: '#fff' }}>{collapsedTitle}</Text>
          {collapsedRight}
        </View>
      </Animated.View>
    </View>
  );
}

/* ---------- Underline PIN ---------- */
export function PinUnderline({ value, length = 4, error, dark }: { value: string; length?: number; error?: boolean; dark?: boolean }) {
  const line = dark ? 'rgba(255,255,255,0.25)' : '#D3D9E6';
  const on = error ? C.down : dark ? '#fff' : C.navy;
  return (
    <View style={{ flexDirection: 'row', gap: 18, justifyContent: 'center' }}>
      {Array.from({ length }, (_, i) => {
        const filled = i < value.length;
        const active = i === value.length;
        return (
          <View key={i} style={{ width: 44, alignItems: 'center' }}>
            <View style={{ height: 40, justifyContent: 'center' }}>
              {filled && <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: on }} />}
            </View>
            <View style={{ width: 44, height: active || filled ? 3 : 2, borderRadius: 2, backgroundColor: filled || active ? on : line, opacity: active && !filled ? 0.6 : 1 }} />
          </View>
        );
      })}
    </View>
  );
}

/* ---------- Select field + sheet ---------- */
export type Option = { value: string; label: string; sub?: string; Icon?: LucideIcon; mark?: React.ReactNode };

// Looks like an underline field; tapping it opens a bottom sheet.
export function SelectField({ label, value, placeholder = 'Choose', onPress, left }: { label: string; value?: string; placeholder?: string; onPress: () => void; left?: React.ReactNode }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={`${label}: ${value || placeholder}`}>
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, letterSpacing: 0.2, color: C.ink3 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10 }}>
        {left}
        <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 16, color: value ? C.ink : '#B8BDCC' }} numberOfLines={1}>{value || placeholder}</Text>
        <ChevronDown size={18} color={C.ink2} strokeWidth={2.4} />
      </View>
      <View style={{ height: 2, borderRadius: 1, backgroundColor: C.line }} />
    </Pressable>
  );
}

export function SelectSheet({ visible, onClose, title, options, value, onSelect }: { visible: boolean; onClose: () => void; title: string; options: Option[]; value?: string; onSelect: (v: string) => void }) {
  const [q, setQ] = useState('');
  useEffect(() => { if (visible) setQ(''); }, [visible]);
  const list = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {options.length > 7 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 2, borderBottomColor: q ? C.navy : C.line, marginBottom: 8 }}>
          <Search size={17} color={C.ink3} strokeWidth={2.4} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor="#B8BDCC" style={[inputStyle, { flex: 1, height: 42, fontSize: 15 }]} />
        </View>
      )}
      {list.map((o, i) => {
        const on = o.value === value;
        return (
          <View key={o.value}>
            {i > 0 && <Divider inset={o.Icon || o.mark ? 52 : 0} />}
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={o.label} onPress={() => { tap(); onSelect(o.value); onClose(); }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
              {o.mark ?? (o.Icon ? <IconCircle Icon={o.Icon} size={40} square bg={on ? C.navy : C.mist} color={on ? '#fff' : C.navy} /> : null)}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: on ? F.bold : F.semi, fontSize: 15, color: C.ink }} numberOfLines={1}>{o.label}</Text>
                {o.sub ? <T v="caption" numberOfLines={1}>{o.sub}</T> : null}
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 0 : 2, borderColor: '#CBD2E1', backgroundColor: on ? C.navy : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on && <Check size={13} color="#fff" strokeWidth={3} />}
              </View>
            </Pressable>
          </View>
        );
      })}
    </Sheet>
  );
}

/* ---------- Wheel date picker ---------- */
const ROW = 44;
function Wheel({ items, index, onChange, flex = 1 }: { items: string[]; index: number; onChange: (i: number) => void; flex?: number }) {
  const ref = useRef<ScrollViewInstance>(null);
  const timer = useRef<any>(null);
  const [cur, setCur] = useState(index);
  useEffect(() => { setCur(index); const t = setTimeout(() => ref.current?.scrollTo({ y: index * ROW, animated: false }), 30); return () => clearTimeout(t); }, [index, items.length]);
  const settle = (y: number) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(y / ROW)));
    setCur(i);
    if (i !== index) { tap(); onChange(i); }
    ref.current?.scrollTo({ y: i * ROW, animated: true });
  };
  return (
    <View style={{ flex, height: ROW * 5 }}>
      <ScrollView ref={ref} showsVerticalScrollIndicator={false} snapToInterval={ROW} decelerationRate="fast" nestedScrollEnabled
        contentContainerStyle={{ paddingVertical: ROW * 2 }} scrollEventThrottle={16}
        onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; setCur(Math.round(y / ROW)); clearTimeout(timer.current); timer.current = setTimeout(() => settle(y), 140); }}
        onMomentumScrollEnd={(e) => { clearTimeout(timer.current); settle(e.nativeEvent.contentOffset.y); }}>
        {items.map((it, i) => {
          const d = Math.abs(i - cur);
          return (
            <Pressable key={it + i} onPress={() => { ref.current?.scrollTo({ y: i * ROW, animated: true }); setCur(i); onChange(i); tap(); }} style={{ height: ROW, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: d === 0 ? F.bold : F.semi, fontSize: d === 0 ? 18 : 15, color: d === 0 ? C.ink : d === 1 ? C.ink3 : '#C6CBD8' }}>{it}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n: number) => String(n).padStart(2, '0');

// Day, month and year wheels in a bottom sheet. Used for date of birth and any other date.
export function DateSheet({ visible, onClose, value, onSave, title = 'Date of birth', minYear = 1940, maxDate }: {
  visible: boolean; onClose: () => void; value?: string; onSave: (iso: string) => void; title?: string; minYear?: number; maxDate?: string;
}) {
  const today = new Date();
  const max = maxDate ?? `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
  const maxY = +max.slice(0, 4);
  const init = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : `${maxY - 25}-01-01`;
  const [y, setY] = useState(+init.slice(0, 4));
  const [m, setM] = useState(+init.slice(5, 7));
  const [d, setD] = useState(+init.slice(8, 10));
  useEffect(() => { if (visible) { setY(+init.slice(0, 4)); setM(+init.slice(5, 7)); setD(+init.slice(8, 10)); } }, [visible]);
  const years = Array.from({ length: maxY - minYear + 1 }, (_, i) => String(maxY - i));
  const days = new Date(y, m, 0).getDate();
  const dd = Math.min(d, days);
  const iso = `${y}-${pad2(m)}-${pad2(dd)}`;
  const future = iso > max;
  const age = (() => { let a = today.getFullYear() - y; if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < dd)) a--; return a; })();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} sub={future ? 'That date is in the future' : `${dd} ${MONTHS[m - 1]} ${y}${title.toLowerCase().includes('birth') ? ` · ${age} years old` : ''}`}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancel" kind="outline" size="md" style={{ flex: 1 }} onPress={onClose} />
          <Button title="Set date" size="md" style={{ flex: 2 }} disabled={future} onPress={() => { onSave(iso); onClose(); }} />
        </View>
      }>
      <View style={{ position: 'relative' }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: ROW * 2, height: ROW, borderRadius: 12, backgroundColor: NAVY[50], borderWidth: 1, borderColor: NAVY[100] }} />
        <View style={{ flexDirection: 'row' }}>
          <Wheel items={Array.from({ length: days }, (_, i) => String(i + 1))} index={dd - 1} onChange={(i) => setD(i + 1)} flex={0.8} />
          <Wheel items={MONTHS} index={m - 1} onChange={(i) => setM(i + 1)} flex={1} />
          <Wheel items={years} index={Math.max(0, years.indexOf(String(y)))} onChange={(i) => setY(+years[i])} flex={1} />
        </View>
      </View>
    </Sheet>
  );
}

/* ---------- Swipe to delete ---------- */
// Swipe a row left to show Delete; swipe all the way to delete straight away.
export function SwipeRow({ children, onDelete, label = 'Delete' }: { children: React.ReactNode; onDelete: () => void; label?: string }) {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(360);
  const open = useRef(false);
  const cb = useRef(onDelete);
  cb.current = onDelete;
  const snap = (to: number) => { open.current = to !== 0; Animated.spring(x, { toValue: to, useNativeDriver: true, speed: 18, bounciness: 6 }).start(); };
  const kill = () => {
    thud();
    Animated.timing(x, { toValue: -w, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      cb.current();
      x.setValue(0); open.current = false;
    });
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => x.setValue(Math.min(0, g.dx + (open.current ? -88 : 0))),
    onPanResponderRelease: (_, g) => {
      const at = g.dx + (open.current ? -88 : 0);
      if (at < -w * 0.55) kill(); else if (at < -44) snap(-88); else snap(0);
    },
    onPanResponderTerminate: () => snap(0),
  })).current;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, left: 0, backgroundColor: C.down, alignItems: 'flex-end', justifyContent: 'center' }}>
        <Pressable onPress={kill} accessibilityRole="button" accessibilityLabel={label} style={{ width: 88, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
          <Trash2 size={18} color="#fff" strokeWidth={2.3} />
          <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: '#fff' }}>{label}</Text>
        </Pressable>
      </View>
      <Animated.View {...pan.panHandlers} style={{ backgroundColor: C.surface, transform: [{ translateX: x }] }}>{children}</Animated.View>
    </View>
  );
}

/* ---------- Snackbar ---------- */
export function Snackbar({ text, action, onAction, onHide, visible }: { text: string; action?: string; onAction?: () => void; onHide: () => void; visible: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: visible ? 1 : 0, useNativeDriver: true, speed: 16, bounciness: 8 }).start();
    if (!visible) return;
    const t = setTimeout(onHide, 4000);
    return () => clearTimeout(t);
  }, [visible, text]);
  return (
    <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={{ position: 'absolute', left: 16, right: 16, bottom: 24, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
      <View style={{ minHeight: 52, borderRadius: 16, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: '#fff' }} numberOfLines={2}>{text}</Text>
        {action ? (
          <Pressable onPress={() => { tap(); onAction?.(); onHide(); }} style={{ height: 40, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: '#A9B9FF' }}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

/* ---------- Detail rows ---------- */
// For viewing saved details (a card, an entry, an account): icon, small label, bold value, optional copy.
export function DetailRow({ Icon, label, value, copy, muted, last }: { Icon?: LucideIcon; label: string; value: string; copy?: boolean; muted?: boolean; last?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 }}>
        {Icon ? <IconCircle Icon={Icon} size={36} square /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3, letterSpacing: 0.2 }}>{label}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: muted ? C.ink3 : C.ink, marginTop: 2 }} selectable>{value}</Text>
        </View>
        {copy && !muted ? (
          <Spring onPress={async () => { await Clipboard.setStringAsync(value); thud(); setDone(true); setTimeout(() => setDone(false), 1300); }} accessibilityLabel={`Copy ${label}`} scaleTo={0.9}
            style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.upBg : C.mist }}>
            {done ? <Check size={15} color={C.up} strokeWidth={2.8} /> : <Copy size={15} color={C.navy} strokeWidth={2.4} />}
          </Spring>
        ) : null}
      </View>
      {!last && <Divider inset={Icon ? 48 : 0} />}
    </View>
  );
}

/* ---------- Confirm ---------- */
export function ConfirmSheet({ visible, onClose, title, sub, confirm = 'Delete', onConfirm }: { visible: boolean; onClose: () => void; title: string; sub?: string; confirm?: string; onConfirm: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ alignItems: 'center', paddingTop: 4 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.downBg, alignItems: 'center', justifyContent: 'center' }}>
          <Trash2 size={24} color={C.down} strokeWidth={2.2} />
        </View>
        <T v="h2" style={{ marginTop: 14, textAlign: 'center' }}>{title}</T>
        {sub ? <T v="label" style={{ marginTop: 6, textAlign: 'center', maxWidth: 300 }}>{sub}</T> : null}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' }}>
          <Button title="Cancel" kind="outline" size="md" style={{ flex: 1 }} onPress={onClose} />
          <Button title={confirm} size="md" color={C.down} style={{ flex: 1 }} onPress={() => { onConfirm(); onClose(); }} />
        </View>
      </View>
    </Sheet>
  );
}
