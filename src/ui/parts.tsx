import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeftRight, Briefcase, CreditCard, Landmark, Plus, RotateCcw, ShoppingBag, TrendingUp, Users, Wallet, Wifi, Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Allocation, BankCard, CardTheme, CatId, Tx } from '../types';
import { CATS } from '../data/seed';
import { C, F, PALETTE, shadow } from '../theme';
import { compact, fmtDay, fyLabel, fyStartYear, monthKey, monthShort, todayISO } from '../lib/format';
import { iconOf } from '../lib/icons';
import { AllocRow } from '../lib/calc';
import { useStore } from '../store';
import { Avatar, Bar, IconCircle, T, tap, useRupees } from './kit';

export const CAT_ICON: Record<CatId, LucideIcon> = {
  family: Users, emi: CreditCard, utility: Zap, invest: TrendingUp, other: ShoppingBag,
  salary: Landmark, business: Briefcase, refund: RotateCcw, opening: Wallet, transfer: ArrowLeftRight,
};

export const useAlloc = () => {
  const { allocs } = useStore();
  return (id?: string) => allocs.find((a) => a.id === id);
};

export const KIND_LABEL = { spend: 'Spending', save: 'Savings', invest: 'Investment' } as const;

export function AllocIcon({ a, size = 40 }: { a: Allocation; size?: number }) {
  const p = PALETTE[a.color];
  return <IconCircle Icon={iconOf(a.icon)} size={size} bg={p.soft} color={p.solid} square />;
}

export function TxRow({ t, onPress }: { t: Tx; onPress?: () => void }) {
  const rs = useRupees();
  const find = useAlloc();
  const a = find(t.alloc);
  const isIn = t.dir === 'in';
  const p = a ? PALETTE[a.color] : null;
  const left = t.person
    ? <Avatar name={t.person} />
    : <IconCircle Icon={CAT_ICON[t.cat]} bg={isIn ? C.upBg : p?.soft ?? C.mist} color={isIn ? C.up : p?.solid ?? C.navy} square />;
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="title" numberOfLines={1}>{t.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
          {a && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: p!.solid }} />}
          <T v="caption" numberOfLines={1} style={{ flexShrink: 1 }}>{fmtDay(t.date)} · {a?.name ?? t.note ?? CATS[t.cat].name}</T>
        </View>
      </View>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: isIn ? C.up : C.ink, fontVariant: ['tabular-nums'] }}>
        {isIn ? '+' : t.dir === 'transfer' ? '' : '−'}{rs(t.amount)}
      </Text>
    </Pressable>
  );
}

export function MonthStrip() {
  const { tx, month, setMonth } = useStore();
  const ref = useRef<ScrollViewInstance>(null);
  const today = monthKey(todayISO());
  const first = tx.reduce((m, t) => (t.date < m ? t.date : m), todayISO());
  const months: string[] = [];
  for (let mk = `${fyStartYear(first)}-04`; mk <= today; ) {
    months.push(mk);
    const [yy, mm] = mk.split('-').map(Number);
    mk = mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, '0')}`;
  }
  const withData = new Set(tx.map((t) => monthKey(t.date)));
  const idx = months.indexOf(month);
  useEffect(() => { setTimeout(() => ref.current?.scrollTo({ x: Math.max(0, idx * 62 - 120), animated: false }), 0); }, []);
  return (
    <View style={{ marginTop: 4 }}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {months.map((m) => {
          const on = m === month;
          return (
            <Pressable key={m} onPress={() => { tap(); setMonth(m); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={({ pressed }) => ({ height: 38, paddingHorizontal: 16, borderRadius: 19, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6,
                backgroundColor: on ? C.ink : C.surface, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
              <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: on ? '#fff' : C.ink }}>{monthShort(m)}</Text>
              {withData.has(m) && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? '#7FE0B0' : C.up }} />}
            </Pressable>
          );
        })}
      </ScrollView>
      <T v="caption" style={{ marginTop: 8 }}>{fyLabel(fyStartYear(month + '-01'))}</T>
    </View>
  );
}

/* Big gradient card used in the allocations carousel. */
export function AllocCard({ r, onPress, width = 172 }: { r: AllocRow; onPress?: () => void; width?: number }) {
  const rs = useRupees();
  const { hidden } = useStore();
  const p = PALETTE[r.a.color];
  const Icon = iconOf(r.a.icon);
  const over = r.a.kind === 'spend' && r.left < 0;
  const isPot = r.a.kind !== 'spend';
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityLabel={r.a.name}
      style={({ pressed }) => ({ width, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <LinearGradient colors={[p.a, p.b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 200, borderRadius: 26, padding: 16, overflow: 'hidden', justifyContent: 'space-between' }}>
        <View style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, right: -50, top: -50, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        <View style={{ position: 'absolute', width: 90, height: 90, borderRadius: 45, right: -10, top: -20, backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={20} color="#fff" strokeWidth={2.2} />
          </View>
          <Text style={{ fontFamily: F.bold, fontSize: 12, color: '#fff', opacity: 0.9 }}>
            {isPot ? KIND_LABEL[r.a.kind] : r.planned ? `${Math.min(999, Math.round(r.pct))}%` : 'Not set'}
          </Text>
        </View>
        <View>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: 'rgba(255,255,255,0.88)' }} numberOfLines={1}>{r.a.name}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 24, color: '#fff', letterSpacing: -0.6, marginTop: 2, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
            {over ? '−' + rs(-r.left) : rs(isPot ? r.planned : r.left)}
          </Text>
          <Text style={{ fontFamily: F.med, fontSize: 12, color: 'rgba(255,255,255,0.78)', marginTop: 1 }}>
            {isPot ? 'added this month' : over ? 'over budget' : `left of ${compact(r.planned, hidden)}`}
          </Text>
          {!isPot && (
            <View style={{ marginTop: 12 }}>
              <Bar pct={r.pct} color={over ? '#FFD1DA' : '#fff'} track="rgba(255,255,255,0.25)" height={6} />
            </View>
          )}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export function NewAllocCard({ onPress, width = 172 }: { onPress: () => void; width?: number }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel="New allocation"
      style={({ pressed }) => ({ width, height: 200, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: '#C9D0E0', alignItems: 'center', justifyContent: 'center', gap: 10, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Plus size={24} color="#fff" strokeWidth={2.4} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>New allocation</Text>
    </Pressable>
  );
}

/* Compact list row for an allocation. */
export function AllocListRow({ r, onPress }: { r: AllocRow; onPress?: () => void }) {
  const rs = useRupees();
  const p = PALETTE[r.a.color];
  const over = r.left < 0;
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={[{ backgroundColor: C.surface, borderRadius: 22, padding: 16 }, shadow]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <AllocIcon a={r.a} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="title" numberOfLines={1}>{r.a.name}</T>
            <T v="caption" style={{ marginTop: 2 }}>{rs(r.spent)} spent of {rs(r.planned)}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 17, color: over ? C.down : C.ink, fontVariant: ['tabular-nums'] }}>{over ? '−' + rs(-r.left) : rs(r.left)}</Text>
            <T v="caption" style={{ color: over ? C.down : C.ink3 }}>{over ? 'over' : 'left'}</T>
          </View>
        </View>
        <View style={{ marginTop: 14 }}><Bar pct={r.pct} color={over ? C.down : p.solid} track={p.soft} height={8} /></View>
      </View>
    </Pressable>
  );
}

/* Bank card visual, shared by the wallet and the add-card preview. */
export const CARD_THEMES: CardTheme[] = ['black', 'silver', 'navy', 'indigo', 'violet', 'rose', 'orange', 'amber', 'emerald', 'teal', 'sky', 'slate'];
export function cardColors(t: CardTheme): [string, string, boolean] {
  if (t === 'silver') return ['#FAFBFD', '#D3D9E5', false];
  if (t === 'black') return ['#3A3A44', '#0B0B10', true];
  const p = PALETTE[t];
  return [p.a, p.b, true];
}

export const CARD_H = 206;
export function CardFace({ c, height = CARD_H, compactView }: { c: BankCard; height?: number; compactView?: boolean }) {
  const [a, b, dark] = cardColors(c.theme);
  const fg = dark ? '#fff' : C.ink;
  const dim = dark ? 'rgba(255,255,255,0.66)' : C.ink2;
  return (
    <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ height, borderRadius: compactView ? 8 : 24, padding: compactView ? 0 : 20, justifyContent: 'space-between', overflow: 'hidden', borderWidth: dark ? 0 : 1, borderColor: '#E1E6F0' }}>
      {!compactView && (
        <>
          <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, right: -120, bottom: -170, borderWidth: 34, borderColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,21,48,0.04)' }} />
          <View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, right: -40, top: -120, backgroundColor: dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.6)' }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={{ fontFamily: F.bold, fontSize: 18, color: fg, letterSpacing: -0.3 }}>{c.bank || 'Your bank'}</Text>
              <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: dim, marginTop: 2, letterSpacing: 0.6 }}>{c.kind.toUpperCase()} CARD</Text>
            </View>
            <Wifi size={22} color={dim} strokeWidth={2} style={{ transform: [{ rotate: '90deg' }] }} />
          </View>
          <View style={{ width: 42, height: 31, borderRadius: 7, backgroundColor: '#D9C38E', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' }}>
            <View style={{ position: 'absolute', left: 13, top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(0,0,0,0.12)' }} />
            <View style={{ position: 'absolute', right: 13, top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(0,0,0,0.12)' }} />
            <View style={{ position: 'absolute', top: 15, left: 0, right: 0, height: 1, backgroundColor: 'rgba(0,0,0,0.12)' }} />
          </View>
          <View>
            <Text style={{ fontFamily: F.semi, fontSize: 18, color: fg, letterSpacing: 2.4, fontVariant: ['tabular-nums'] }}>••••  ••••  ••••  {c.last4 || '••••'}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
              <View style={{ flexDirection: 'row', gap: 18 }}>
                <View>
                  <Text style={{ fontFamily: F.semi, fontSize: 9, color: dim, letterSpacing: 0.8 }}>CARD HOLDER</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: fg, marginTop: 2 }} numberOfLines={1}>{(c.holder || 'Ashwin Sevak').toUpperCase()}</Text>
                </View>
                <View>
                  <Text style={{ fontFamily: F.semi, fontSize: 9, color: dim, letterSpacing: 0.8 }}>EXPIRES</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: fg, marginTop: 2 }}>{c.expiry || 'MM/YY'}</Text>
                </View>
              </View>
              <Text style={{ fontFamily: F.bold, fontSize: 15, color: fg }}>{c.network}</Text>
            </View>
          </View>
        </>
      )}
    </LinearGradient>
  );
}

export function WeekBars({ weeks, color = C.navy }: { weeks: { label: string; value: number }[]; color?: string }) {
  const { hidden } = useStore();
  const max = Math.max(1, ...weeks.map((w) => w.value));
  const top = weeks.findIndex((w) => w.value === max);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, marginTop: 10 }}>
      {weeks.map((w, i) => {
        const h = Math.max(8, (w.value / max) * 92);
        const hot = i === top && w.value > 0;
        return (
          <View key={w.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {hot && (
              <View style={{ backgroundColor: C.ink, borderRadius: 10, paddingHorizontal: 8, height: 22, justifyContent: 'center', marginBottom: 6 }}>
                <Text style={{ fontFamily: F.bold, fontSize: 11, color: '#fff' }}>{compact(w.value, hidden)}</Text>
              </View>
            )}
            <View style={{ width: 26, height: h, borderRadius: 9, backgroundColor: hot ? color : '#E3E7F0' }} />
            <Text style={{ fontFamily: F.semi, fontSize: 11, color: hot ? C.ink : C.ink3, marginTop: 8 }}>{w.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

export const hairline = StyleSheet.hairlineWidth;
