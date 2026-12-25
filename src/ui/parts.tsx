import React, { useEffect, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, UIManager, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeftRight, Briefcase, Car, Check, CalendarDays, ChevronDown, ChevronRight, CircleDot, Clapperboard, CreditCard, Fuel, GraduationCap, HeartPulse, House, Landmark, Lock, Percent, Plus, Repeat, RotateCcw,
  ShoppingBag, ShoppingBasket, Sparkles, TrendingUp, Users, UtensilsCrossed, Wallet, Wifi, Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Allocation, BankCard, CardTheme, CatId, Tx } from '../types';
import { CATS } from '../data/seed';
import { C, F, PALETTE, shadow } from '../theme';
import { compact, fmtDay, fmtTime, fyLabel, monthKey, monthLabel, monthShort, monthShortYear, todayISO } from '../lib/format';
import { iconOf } from '../lib/icons';
import { AllocRow } from '../lib/calc';
import { useStore } from '../store';
import { BankMark, NetworkMark } from './brand';
import { Amt, Avatar, Bar, Button, Chip, DropPill, IconCircle, Sheet, T, tap, useRupees } from './kit';

export const CAT_ICON: Record<CatId, LucideIcon> = {
  groceries: ShoppingBasket, dining: UtensilsCrossed, fuel: Fuel, utility: Zap, shopping: ShoppingBag, travel: Car, health: HeartPulse, education: GraduationCap,
  rent: House, subscriptions: Repeat, entertainment: Clapperboard, personal: Sparkles,
  family: Users, emi: CreditCard, invest: TrendingUp, other: CircleDot,
  salary: Landmark, business: Briefcase, refund: RotateCcw, interest: Percent, opening: Wallet, transfer: ArrowLeftRight,
};

export const useAlloc = () => {
  const { allocs } = useStore();
  return (id?: string) => allocs.find((a) => a.id === id);
};

export const KIND_LABEL = { spend: 'Spending', save: 'Savings', invest: 'Investment' } as const;

// One look for every allocation icon: navy on mist. The allocation's own colour only shows as a small dot.
export function AllocIcon({ a, size = 40 }: { a: Allocation; size?: number }) {
  return <IconCircle Icon={iconOf(a.icon)} size={size} bg={C.mist} color={C.navy} square />;
}

export function TxRow({ t, onPress, onLongPress, selected, noDate }: { t: Tx; onPress?: () => void; onLongPress?: () => void; selected?: boolean; noDate?: boolean }) {
  const rs = useRupees();
  const { cards } = useStore();
  const card = t.card ? cards.find((c) => c.id === t.card) : undefined;
  const owed = !!card && card.kind === 'Credit' && !t.paid && t.dir === 'out';
  const find = useAlloc();
  const a = find(t.alloc);
  const isIn = t.dir === 'in';
  const p = a ? PALETTE[a.color] : null;
  const left = t.person
    ? <Avatar name={t.person} />
    : <IconCircle Icon={CAT_ICON[t.cat]} bg={isIn ? C.upBg : C.mist} color={isIn ? C.up : C.navy} square />;
  // In select mode the icon turns into a tick box.
  const mark = selected === undefined ? left : (
    <View style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? C.navy : C.mist }}>
      {selected ? <Check size={18} color="#fff" strokeWidth={3} /> : <View style={{ width: 18, height: 18, borderRadius: 5, borderWidth: 2, borderColor: '#B5BDD0' }} />}
    </View>
  );
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={350} disabled={!onPress && !onLongPress} accessibilityState={selected === undefined ? undefined : { checked: selected }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
      {mark}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="title" numberOfLines={1}>{t.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
          {a && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: p!.solid }} />}
          <T v="caption" numberOfLines={1} style={{ flexShrink: 1 }}>{[noDate ? '' : fmtDay(t.date), t.time ? fmtTime(t.time) : '', card ? `${card.bank.split(' ')[0]} ••${card.last4}` : '', a?.name ?? CATS[t.cat].name].filter(Boolean).join(' · ')}</T>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Amt style={{ fontFamily: F.bold, fontSize: 15, color: isIn ? C.up : C.ink }}>
          {isIn ? '+' : t.dir === 'transfer' ? '' : '−'}{rs(t.amount)}
        </Amt>
        {card && card.kind === 'Credit' && t.dir === 'out' ? <Text style={{ fontFamily: F.bold, fontSize: 10.5, color: owed ? C.ink3 : C.up, marginTop: 2 }}>{owed ? 'Unpaid' : 'Paid'}</Text> : null}
      </View>
    </Pressable>
  );
}

// Month filter: a pill that opens a sheet with years and months. Only past and current months,
// and only months with a record can be opened; the rest can be started from here.
export function MonthFilter({ onStart, dark, short }: { onStart: (month: string) => void; dark?: boolean; short?: boolean }) {
  const { month } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <DropPill label={short ? monthShortYear(month) : monthLabel(month)} Icon={CalendarDays} onPress={() => setOpen(true)} dark={dark} />
      <MonthSheet visible={open} onClose={() => setOpen(false)} onStart={(m) => { setOpen(false); onStart(m); }} />
    </>
  );
}

export function MonthSheet({ visible, onClose, onStart }: { visible: boolean; onClose: () => void; onStart: (month: string) => void }) {
  const { months, month, setMonth, tx } = useStore();
  const today = monthKey(todayISO());
  const firstYear = Math.min(+today.slice(0, 4), ...months.map((m) => +m.slice(0, 4)));
  const years: number[] = [];
  for (let y = +today.slice(0, 4); y >= firstYear - 1; y--) years.push(y);
  const [year, setYear] = useState(+month.slice(0, 4));
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => { if (visible) { setYear(+month.slice(0, 4)); setPending(null); } }, [visible]);
  const count = (m: string) => tx.filter((t) => t.date.startsWith(m)).length;

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose month" sub="Months with a record, newest first. Future months are locked."
      footer={pending ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancel" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setPending(null)} />
          <Button title={`Start ${monthShort(pending)} ${pending.slice(0, 4)}`} size="md" Icon={Plus} style={{ flex: 1.4 }} onPress={() => onStart(pending)} />
        </View>
      ) : undefined}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {years.map((y) => <Chip key={y} label={String(y)} on={y === year} onPress={() => { setYear(y); setPending(null); }} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, marginHorizontal: -4 }}>
        {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((m) => {
          const future = m > today;
          const has = months.includes(m);
          const on = m === month;
          const n = count(m);
          const isPending = pending === m;
          return (
            <View key={m} style={{ width: '25%', padding: 4 }}>
              <Pressable disabled={future} accessibilityRole="button" accessibilityState={{ selected: on, disabled: future }}
                accessibilityLabel={`${monthLabel(m)}${has ? '' : future ? ', locked' : ', no record yet'}`}
                onPress={() => { tap(); if (has) { setMonth(m); onClose(); } else setPending(m); }}
                style={({ pressed }) => ({
                  height: 58, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: on ? C.navy : has ? C.mist : C.surface,
                  borderWidth: has || on ? 0 : 1.5, borderStyle: has ? 'solid' : 'dashed', borderColor: isPending ? C.navy : '#D6DBE6',
                  opacity: future ? 0.35 : 1, transform: [{ scale: pressed ? 0.95 : 1 }],
                })}>
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? '#fff' : has ? C.ink : C.ink2 }}>{monthShort(m)}</Text>
                {has ? (
                  <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: on ? 'rgba(255,255,255,0.7)' : C.ink3, marginTop: 2 }}>{n} {n === 1 ? 'entry' : 'entries'}</Text>
                ) : future ? (
                  <Lock size={11} color={C.ink3} style={{ marginTop: 3 }} />
                ) : (
                  <Plus size={13} color={isPending ? C.navy : C.ink3} strokeWidth={2.6} style={{ marginTop: 2 }} />
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
      <T v="caption" style={{ marginTop: 10 }}>{fyLabel(year)} runs April {year} to March {year + 1}. Tap a dashed month to start a record for it.</T>
    </Sheet>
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
      <LinearGradient colors={[p.a, p.b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 200, borderRadius: 16, padding: 16, overflow: 'hidden', justifyContent: 'space-between' }}>
        <View style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, right: -50, top: -50, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        <View style={{ position: 'absolute', width: 90, height: 90, borderRadius: 45, right: -10, top: -20, backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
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
      style={({ pressed }) => ({ width, height: 200, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#C9D0E0', alignItems: 'center', justifyContent: 'center', gap: 10, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Plus size={24} color="#fff" strokeWidth={2.4} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>New allocation</Text>
    </Pressable>
  );
}

/* Compact row for an allocation, used inside a card with dividers. */
export function AllocItem({ r, onPress }: { r: AllocRow; onPress?: () => void }) {
  const rs = useRupees();
  const isPot = r.a.kind !== 'spend';
  const over = !isPot && r.left < 0;
  const { hidden } = useStore();
  const sub = hidden ? (isPot ? KIND_LABEL[r.a.kind] : r.avail ? `${Math.round(r.pct)}% used` : 'Not planned') : isPot
    ? `${r.planned ? `+${rs(r.planned)} this month` : 'Nothing added this month'}${r.carry ? ` · ${rs(r.carry)} before` : ''}`
    : `${rs(r.spent)} of ${rs(r.avail)}${r.carry ? ` · ${r.carry > 0 ? '+' : ''}${rs(r.carry)} carried` : ''}`;
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityLabel={r.a.name}
      style={({ pressed }) => ({ paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <AllocIcon a={r.a} size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="title" numberOfLines={1}>{r.a.name}</T>
          <T v="caption" numberOfLines={1} style={{ marginTop: 1 }}>{sub}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Amt style={{ fontFamily: F.bold, fontSize: 15, color: over ? C.down : C.ink }}>{over ? '−' + rs(-r.left) : rs(r.left)}</Amt>
          <T v="caption" style={{ color: over ? C.down : C.ink3 }}>{isPot ? 'balance' : over ? 'over' : 'left'}</T>
        </View>
      </View>
      {!isPot && <View style={{ marginTop: 10, marginLeft: 50 }}><Bar pct={r.pct} color={over ? C.down : C.navy} track={C.mist} height={5} /></View>}
    </Pressable>
  );
}

/* Card-style row for an allocation (Allocations tab). */
export function AllocListRow({ r, onPress }: { r: AllocRow; onPress?: () => void }) {
  return (
    <View style={[{ backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 2 }, shadow]}>
      <AllocItem r={r} onPress={onPress} />
    </View>
  );
}

/* Bank card visual, shared by the wallet and the add-card preview. */
export const CARD_THEMES: CardTheme[] = ['navy', 'silver', 'black', 'indigo', 'sky', 'slate', 'teal', 'emerald', 'violet', 'rose', 'orange', 'amber'];
// Muted, deep gradients so every card looks like a real metal or plastic card, not a bright button.
const CARD_GRAD: Record<CardTheme, [string, string]> = {
  navy: ['#3A4F9A', '#141C42'], silver: ['#F2F5FA', '#BCC7DB'], black: ['#3A3D48', '#0D0F14'],
  indigo: ['#5A64C9', '#232A73'], sky: ['#5E97CF', '#1D4A80'], slate: ['#768397', '#2C3442'],
  teal: ['#2E9C92', '#0C524D'], emerald: ['#349B76', '#0E523C'], violet: ['#7C62CC', '#35237A'],
  rose: ['#C95A72', '#6E1A30'], orange: ['#D97C4C', '#863417'], amber: ['#CFA14A', '#7E5310'],
} as Record<CardTheme, [string, string]>;
export function cardColors(t: CardTheme): [string, string, boolean] {
  const g = CARD_GRAD[t] ?? CARD_GRAD.navy;
  return [g[0], g[1], t !== 'silver'];
}

function Dots({ color, n = 4, d = 6 }: { color: string; n?: number; d?: number }) {
  return <View style={{ flexDirection: 'row', gap: 4 }}>{Array.from({ length: n }, (_, i) => <View key={i} style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: color }} />)}</View>;
}

export const CARD_H = 200;
export function CardFace({ c, height = CARD_H, compactView }: { c: BankCard; height?: number; compactView?: boolean }) {
  const { profile } = useStore();
  const [a, b, dark] = cardColors(c.theme);
  const fg = dark ? '#fff' : C.ink;
  const dim = dark ? 'rgba(255,255,255,0.62)' : 'rgba(15,21,48,0.55)';
  if (compactView) return <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height, borderRadius: 8 }} />;
  return (
    <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ height, borderRadius: 14, padding: 18, justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.08)' : '#DCE2EE' }}>
      <LinearGradient colors={[dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 0.6 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', width: 320, height: 320, borderRadius: 160, right: -150, bottom: -190, borderWidth: 40, borderColor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(31,45,102,0.05)' }} />
      <View style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -110, bottom: -120, borderWidth: 26, borderColor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(31,45,102,0.04)' }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {c.bank ? <BankMark name={c.bank} size={34} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: fg, letterSpacing: -0.2 }} numberOfLines={1}>{c.bank || 'Your bank'}</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: dim, marginTop: 1, letterSpacing: 1 }}>{c.kind.toUpperCase()} CARD</Text>
          </View>
        </View>
        <NetworkMark network={c.network} height={c.network.toLowerCase().startsWith('master') ? 30 : 26} light={dark} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <LinearGradient colors={['#E9D7A6', '#C3A764']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 40, height: 30, borderRadius: 7 }}>
          <View style={{ position: 'absolute', left: 13, top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(0,0,0,0.13)' }} />
          <View style={{ position: 'absolute', right: 13, top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(0,0,0,0.13)' }} />
          <View style={{ position: 'absolute', top: 14, left: 0, right: 0, height: 1, backgroundColor: 'rgba(0,0,0,0.13)' }} />
        </LinearGradient>
        <Wifi size={20} color={dim} strokeWidth={2.2} style={{ transform: [{ rotate: '90deg' }] }} />
      </View>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Dots color={dim} /><Dots color={dim} /><Dots color={dim} />
          {c.last4 ? <Text style={{ fontFamily: F.bold, fontSize: 17, color: fg, letterSpacing: 1.5, fontVariant: ['tabular-nums'] }}>{c.last4}</Text> : <Dots color={dim} />}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
          <View style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
            <Text style={{ fontFamily: F.semi, fontSize: 9.5, color: dim, letterSpacing: 0.8 }}>CARD HOLDER</Text>
            <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: fg, marginTop: 2, letterSpacing: 0.3 }} numberOfLines={1}>{(c.holder || profile.name || 'Card holder').toUpperCase()}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: F.semi, fontSize: 9.5, color: dim, letterSpacing: 0.8 }}>VALID TILL</Text>
            <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: fg, marginTop: 2 }}>{c.expiry || '— / —'}</Text>
          </View>
        </View>
      </View>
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

/* ---------- Spending tree ---------- */
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) UIManager.setLayoutAnimationEnabledExperimental(true);
const springLayout = () => LayoutAnimation.configureNext({ duration: 320, update: { type: 'spring', springDamping: 0.78 }, create: { type: 'easeInEaseOut', property: 'opacity' }, delete: { type: 'easeInEaseOut', property: 'opacity' } });

const SHOW = 3;
// Where an allocation's money went: each category is a branch, its entries hang off it, biggest first.
export function SpendTree({ tx, onOpen }: { tx: Tx[]; onOpen: (t: Tx) => void }) {
  const rs = useRupees();
  const out = tx.filter((t) => t.dir === 'out');
  const total = out.reduce((x, t) => x + t.amount, 0);
  const groups = Object.entries(out.reduce<Record<string, Tx[]>>((g, t) => { (g[t.cat] ||= []).push(t); return g; }, {}))
    .map(([cat, items]) => ({ cat: cat as CatId, items: items.sort((a, b) => b.amount - a.amount), sum: items.reduce((x, t) => x + t.amount, 0) }))
    .sort((a, b) => b.sum - a.sum);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [more, setMore] = useState<Record<string, boolean>>({});
  if (!out.length) return null;

  return (
    <View>
      {groups.map((g, gi) => {
        const Icon = CAT_ICON[g.cat];
        const open = !closed[g.cat];
        const list = more[g.cat] ? g.items : g.items.slice(0, SHOW);
        const hidden = g.items.length - list.length;
        const pct = total ? (g.sum / total) * 100 : 0;
        const rows = [...list.map((t) => ({ t })), ...(hidden > 0 || more[g.cat] && g.items.length > SHOW ? [{ t: null as Tx | null }] : [])];
        return (
          <View key={g.cat} style={{ marginTop: gi ? 6 : 0 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${CATS[g.cat].name}, ${open ? 'collapse' : 'expand'}`}
              onPress={() => { tap(); springLayout(); setClosed((c) => ({ ...c, [g.cat]: open })); }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
              <IconCircle Icon={Icon} size={38} square />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <T v="title" numberOfLines={1} style={{ flexShrink: 1 }}>{CATS[g.cat].name}</T>
                  {open ? <ChevronDown size={15} color={C.ink3} strokeWidth={2.4} /> : <ChevronRight size={15} color={C.ink3} strokeWidth={2.4} />}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 }}>
                  <View style={{ flex: 1 }}><Bar pct={pct} height={5} /></View>
                  <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: C.ink2, width: 36, textAlign: 'right' }}>{Math.round(pct)}%</Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end', minWidth: 72 }}>
                <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{rs(g.sum)}</Amt>
                <T v="caption">{g.items.length} {g.items.length === 1 ? 'entry' : 'entries'}</T>
              </View>
            </Pressable>
            {open && rows.map(({ t }, i) => {
              const last = i === rows.length - 1;
              return (
                <View key={t?.id ?? 'more'} style={{ flexDirection: 'row', marginLeft: 18 }}>
                  <View style={{ width: 22 }}>
                    <View style={{ position: 'absolute', left: 0, top: 0, height: last ? '50%' : '100%', width: 1.5, backgroundColor: '#D5DBE8' }} />
                    <View style={{ position: 'absolute', left: 0, top: '50%', width: 14, height: 1.5, backgroundColor: '#D5DBE8' }} />
                  </View>
                  {t ? (
                    <Pressable onPress={() => { tap(); onOpen(t); }} accessibilityRole="button" accessibilityLabel={t.title}
                      style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, opacity: pressed ? 0.6 : 1 })}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: C.ink }} numberOfLines={1}>{t.title}</Text>
                        <T v="caption" numberOfLines={1}>{fmtDay(t.date)}{t.person && t.person !== t.title ? ` · ${t.person}` : ''}{t.note ? ` · ${t.note}` : ''}</T>
                      </View>
                      <Amt style={{ fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{rs(t.amount)}</Amt>
                    </Pressable>
                  ) : (
                    <Pressable onPress={() => { tap(); springLayout(); setMore((m) => ({ ...m, [g.cat]: !m[g.cat] })); }} accessibilityRole="button"
                      style={{ flex: 1, paddingVertical: 10 }}>
                      <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.navy }}>{more[g.cat] ? 'Show less' : `View ${hidden} more`}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
