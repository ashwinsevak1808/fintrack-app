import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Briefcase, CreditCard, Eye, EyeOff, GraduationCap, Landmark,
  RotateCcw, ShieldCheck, ShoppingBag, TrendingUp, User, Users, Wallet, Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { BucketId, CatId, Tx } from '../types';
import { BUCKETS, CATS } from '../data/seed';
import { C, F } from '../theme';
import { compact, fmtDay, fyLabel, fyStartYear, monthKey, monthName, monthShort, pct1, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Avatar, BigMoney, Card, IconBtn, IconCircle, StripedBar, T, tap, useRupees } from './kit';

export const CAT_ICON: Record<CatId, LucideIcon> = {
  family: Users, emi: CreditCard, utility: Zap, invest: TrendingUp, other: ShoppingBag,
  salary: Landmark, business: Briefcase, refund: RotateCcw, opening: Wallet, transfer: ArrowLeftRight,
};
export const BUCKET_ICON: Record<BucketId, LucideIcon> = { family: Users, personal: User, biz: GraduationCap, rest: ShieldCheck };
export const bucketName = (id?: BucketId) => BUCKETS.find((b) => b.id === id)?.name ?? '';

export function TxRow({ t, onPress }: { t: Tx; onPress?: () => void }) {
  const rs = useRupees();
  const isIn = t.dir === 'in';
  const left = t.person ? <Avatar name={t.person} /> : <IconCircle Icon={CAT_ICON[t.cat]} bg={isIn ? C.upBg : C.mist} color={isIn ? C.up : C.navy} />;
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="title" numberOfLines={1}>{t.title}</T>
        <T v="caption" numberOfLines={1} style={{ marginTop: 2 }}>{fmtDay(t.date)} · {t.note || bucketName(t.bucket) || CATS[t.cat].name}</T>
      </View>
      <T v="num" style={{ color: isIn ? C.up : t.dir === 'transfer' ? C.ink2 : C.ink }}>{isIn ? '+' : t.dir === 'transfer' ? '' : '−'}{rs(t.amount)}</T>
    </Pressable>
  );
}

export function MonthStrip() {
  const { tx, month, setMonth } = useStore();
  const ref = useRef<ScrollViewInstance>(null);
  const today = monthKey(todayISO());
  const first = tx.reduce((m, t) => (t.date < m ? t.date : m), todayISO());
  const months: string[] = [];
  for (let y = fyStartYear(first), mk = `${y}-04`; mk <= today; ) {
    months.push(mk);
    const [yy, mm] = mk.split('-').map(Number);
    mk = mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, '0')}`;
  }
  const withData = new Set(tx.map((t) => monthKey(t.date)));
  const idx = months.indexOf(month);
  useEffect(() => { setTimeout(() => ref.current?.scrollTo({ x: Math.max(0, idx * 58 - 100), animated: false }), 0); }, []);
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T v="caption">{fyLabel(fyStartYear(month + '-01'))}</T>
        <T v="caption">{withData.has(month) ? `${tx.filter((t) => monthKey(t.date) === month).length} entries` : 'No entries yet'}</T>
      </View>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginTop: 8 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 6 }}>
        {months.map((m) => {
          const on = m === month;
          return (
            <Pressable key={m} onPress={() => { tap(); setMonth(m); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.navy : C.surface, borderWidth: on ? 0 : StyleSheet.hairlineWidth, borderColor: C.line }}>
              <Text style={{ fontFamily: on ? F.med : F.reg, fontSize: 13, color: on ? '#fff' : C.ink }}>{monthShort(m)}</Text>
              <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 5, backgroundColor: withData.has(m) ? (on ? '#9FB0E0' : C.navy2) : 'transparent' }} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function Hero({ month, tin, tout, opening }: { month: string; tin: number; tout: number; opening: number }) {
  const { hidden, toggleHidden } = useStore();
  const rs = useRupees();
  const left = tin - tout;
  const kept = pct1(left, tin);
  const goal = 20;
  const chip = (label: string, value: number, Icon: LucideIcon, tone: string, tint: string) => (
    <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}><Icon size={12} color={tone} strokeWidth={2.2} /></View>
        <Text style={{ fontFamily: F.reg, fontSize: 11.5, color: 'rgba(255,255,255,0.65)' }}>{label}</Text>
      </View>
      <Text style={{ fontFamily: F.med, fontSize: 16, color: '#fff', marginTop: 8, fontVariant: ['tabular-nums'] }}>{rs(value)}</Text>
    </View>
  );
  return (
    <LinearGradient colors={['#34488C', '#1B2757']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 20, overflow: 'hidden', marginTop: 16 }}>
      <View style={{ position: 'absolute', width: 280, height: 280, borderRadius: 140, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', right: -110, top: -130 }} />
      <View style={{ position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', right: -60, top: -80 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontFamily: F.reg, fontSize: 13, color: 'rgba(255,255,255,0.72)' }}>Left in {monthName(month)}</Text>
        <IconBtn Icon={hidden ? EyeOff : Eye} label={hidden ? 'Show amounts' : 'Hide amounts'} tone="dark" size={34} onPress={toggleHidden} />
      </View>
      <BigMoney value={left} size={42} color="#fff" sub="rgba(255,255,255,0.6)" style={{ marginTop: 6 }} />
      {opening > 0 && (
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.1)' }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#7FE0B0' }} />
          <Text style={{ fontFamily: F.reg, fontSize: 11.5, color: 'rgba(255,255,255,0.8)' }}>Includes {rs(opening)} brought forward</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        {chip('Money in', tin, ArrowDownLeft, '#7FE0B0', 'rgba(21,154,99,0.28)')}
        {chip('Money out', tout, ArrowUpRight, '#FF9AAB', 'rgba(220,69,96,0.28)')}
      </View>
      <View style={{ marginTop: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: F.reg, fontSize: 12, color: 'rgba(255,255,255,0.72)' }}>{tin ? `Kept ${hidden ? '••' : kept}% of income` : 'No income recorded'}</Text>
          <Text style={{ fontFamily: F.med, fontSize: 12, color: kept >= goal ? '#7FE0B0' : '#FFC37A' }}>Goal {goal}%</Text>
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 8, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, Math.max(0, (kept / goal) * 100))}%`, height: '100%', borderRadius: 3, backgroundColor: kept >= goal ? '#7FE0B0' : '#FFC37A' }} />
        </View>
      </View>
    </LinearGradient>
  );
}

export function BucketTile({ id, spent, budget, onPress }: { id: BucketId; spent: number; budget: number; onPress?: () => void }) {
  const rs = useRupees();
  const b = BUCKETS.find((x) => x.id === id)!;
  const p = budget ? (spent / budget) * 100 : 0;
  const over = budget > 0 && spent > budget;
  const pctText = !budget ? '—' : p > 99 && p < 100 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => ({ width: '48.4%', opacity: pressed ? 0.75 : 1 })} accessibilityRole="button" accessibilityLabel={b.name}>
      <Card pad={14}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconCircle Icon={BUCKET_ICON[id]} size={34} bg={over ? C.downBg : C.mist} color={over ? C.down : C.navy} />
          <Text style={{ fontFamily: F.med, fontSize: 11.5, color: over ? C.down : C.ink3 }}>{pctText}</Text>
        </View>
        <T v="label" numberOfLines={1} style={{ marginTop: 12, color: C.ink }}>{b.name}</T>
        <Text style={{ fontFamily: F.med, fontSize: 17, color: over ? C.down : budget ? C.ink : C.ink3, marginTop: 3, fontVariant: ['tabular-nums'] }}>
          {budget ? (over ? '−' + rs(spent - budget) : rs(budget - spent)) : 'Not funded'}
        </Text>
        <T v="caption">{budget ? (over ? 'over budget' : `left of ${compact(budget)}`) : 'No budget this month'}</T>
        <View style={{ marginTop: 12 }}><StripedBar pct={p} tone={over ? 'down' : 'navy'} height={6} /></View>
      </Card>
    </Pressable>
  );
}

export function WeekBars({ weeks }: { weeks: { label: string; value: number }[] }) {
  const { hidden } = useStore();
  const max = Math.max(1, ...weeks.map((w) => w.value));
  const top = weeks.findIndex((w) => w.value === max);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 136, marginTop: 8 }}>
      {weeks.map((w, i) => {
        const h = Math.max(6, (w.value / max) * 88);
        return (
          <View key={w.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {i === top && w.value > 0 && (
              <View style={{ backgroundColor: C.navy, borderRadius: 10, paddingHorizontal: 7, height: 20, justifyContent: 'center', marginBottom: 6 }}>
                <Text style={{ fontFamily: F.med, fontSize: 10.5, color: '#fff' }}>{compact(w.value, hidden)}</Text>
              </View>
            )}
            {i === top && w.value > 0
              ? <LinearGradient colors={['#5A6DA8', '#22336A']} style={{ width: 14, height: h, borderRadius: 7 }} />
              : <View style={{ width: 14, height: h, borderRadius: 7, backgroundColor: '#DCE1EC' }} />}
            <Text style={{ fontFamily: F.reg, fontSize: 10.5, color: C.ink3, marginTop: 8 }}>{w.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
