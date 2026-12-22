import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F } from '../theme';
import { compact } from '../lib/format';
import { useStore } from '../store';
import { tap } from './kit';

const ARect = Animated.createAnimatedComponent(Rect);
const ACircle = Animated.createAnimatedComponent(Circle);

/* ---------- Curves ---------- */
// Monotone cubic (Fritsch–Carlson): smooth, but never swings above or below the real values,
// so a jump in spending reads as a clean rise instead of a wobble.
export function monotone(pts: [number, number][]): string {
  const n = pts.length;
  if (!n) return '';
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  if (n === 2) return `M${pts[0][0]},${pts[0][1]} L${pts[1][0]},${pts[1][1]}`;
  const dx: number[] = [], m: number[] = [], t: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / (dx[i] || 1); }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], h = a * a + b * b;
    if (h > 9) { const k = 3 / Math.sqrt(h); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = dx[i] / 3;
    d += ` C${x0 + h},${y0 + t[i] * h} ${x1 - h},${y1 - t[i + 1] * h} ${x1},${y1}`;
  }
  return d;
}

// Rounded axis tops (1, 2, 2.5, 5 × 10ⁿ) so grid labels read cleanly.
export function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return step * p;
}

export interface Series { name: string; values: number[]; color: string; dashed?: boolean; area?: boolean }

function EmptyChart({ height }: { height: number }) {
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: C.bg }}>
      <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.ink3 }}>Nothing to chart yet</Text>
    </View>
  );
}

/* ---------- Line chart ---------- */
export function LineChart({ series, labels, height = 170, tipLabel, axis = true }: {
  series: Series[]; labels: string[]; height?: number; tipLabel?: (i: number) => string; axis?: boolean;
}) {
  const { hidden } = useStore();
  const [w, setW] = useState(0);
  const [hot, setHot] = useState<number | null>(null);
  const reveal = useRef(new Animated.Value(0)).current;
  const n = Math.max(...series.map((s) => s.values.length), 1);
  const all = series.flatMap((s) => s.values);
  const empty = !all.some((v) => v !== 0);
  const hi = Math.max(...all, 0), lo0 = Math.min(...all, 0);
  const top = niceMax(Math.max(1, hi) * 1.05);
  const low = lo0 < 0 ? -niceMax(-lo0 * 1.05) : 0;
  const padT = 10, padB = 24, padL = axis ? 40 : 4, padR = 8;
  const x = (i: number) => padL + (n === 1 ? (w - padL - padR) / 2 : (i / (n - 1)) * (w - padL - padR));
  const y = (v: number) => padT + (1 - (v - low) / (top - low || 1)) * (height - padT - padB);

  useEffect(() => {
    reveal.setValue(0);
    Animated.timing(reveal, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [w, series.map((s) => s.values.join(',')).join('|')]);

  const pick = (px: number) => {
    if (!w) return;
    const i = Math.round(((px - padL) / (w - padL - padR)) * (n - 1));
    setHot(Math.max(0, Math.min(n - 1, n === 1 ? 0 : i)));
  };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: (e) => { tap(); pick(e.nativeEvent.locationX); },
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
    onPanResponderRelease: () => setTimeout(() => setHot(null), 1800),
    onPanResponderTerminationRequest: () => true,
  }), [w, n]);

  if (empty) return <EmptyChart height={height} />;

  const step = Math.max(1, Math.ceil(labels.length / 6));
  const tipW = 150;
  const tipLeft = hot !== null ? Math.min(Math.max(x(hot) - tipW / 2, 0), w - tipW) : 0;
  const grid = [0, 0.5, 1];
  const main = series.find((s) => !s.dashed) ?? series[0];
  const lastI = main ? main.values.length - 1 : 0;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }} {...pan.panHandlers}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <ClipPath id="reveal"><ARect x={0} y={0} height={height} width={reveal.interpolate({ inputRange: [0, 1], outputRange: [0, w] })} /></ClipPath>
            {series.map((s, si) => (
              <SvgGrad key={si} id={`lg${si}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={s.color} stopOpacity={0.3} />
                <Stop offset="0.7" stopColor={s.color} stopOpacity={0.06} />
                <Stop offset="1" stopColor={s.color} stopOpacity={0} />
              </SvgGrad>
            ))}
          </Defs>
          {grid.map((f) => (
            <Line key={f} x1={padL} x2={w - padR} y1={padT + f * (height - padT - padB)} y2={padT + f * (height - padT - padB)}
              stroke={f === 1 ? '#DDE2EC' : '#EDF0F5'} strokeWidth={1} />
          ))}
          <G clipPath="url(#reveal)">
            {series.map((s, si) => {
              const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number]);
              const d = monotone(pts);
              return (
                <G key={si}>
                  {s.area && pts.length > 1 && <Path d={`${d} L${pts[pts.length - 1][0]},${height - padB} L${pts[0][0]},${height - padB} Z`} fill={`url(#lg${si})`} />}
                  <Path d={d} stroke={s.color} strokeWidth={s.dashed ? 1.6 : 2.6} fill="none" strokeDasharray={s.dashed ? '5 5' : undefined} strokeLinecap="round" strokeLinejoin="round" />
                </G>
              );
            })}
            {main && hot === null && main.values.length > 0 && (
              <G>
                <Circle cx={x(lastI)} cy={y(main.values[lastI])} r={9} fill={main.color} opacity={0.14} />
                <Circle cx={x(lastI)} cy={y(main.values[lastI])} r={4.5} fill="#fff" stroke={main.color} strokeWidth={2.5} />
              </G>
            )}
          </G>
          {hot !== null && (
            <G>
              <Line x1={x(hot)} x2={x(hot)} y1={padT} y2={height - padB} stroke={C.navy} strokeOpacity={0.35} strokeWidth={1.2} />
              {series.map((s, si) => (
                <Circle key={si} cx={x(hot)} cy={y(s.values[hot] ?? 0)} r={s.dashed ? 3.5 : 5} fill="#fff" stroke={s.color} strokeWidth={2.5} />
              ))}
            </G>
          )}
        </Svg>
      )}
      {axis && w > 0 && grid.map((f) => {
        const v = top - f * (top - low);
        return (
          <Text key={f} style={{ position: 'absolute', left: 0, width: padL - 6, top: padT + f * (height - padT - padB) - 7, textAlign: 'right', fontFamily: F.semi, fontSize: 10, color: C.ink3 }}>
            {hidden ? '•••' : (v < 0 ? '−' : '') + compact(v).replace('₹', '')}
          </Text>
        );
      })}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 16 }}>
        {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) && w > 0 ? (
          <Text key={i} style={{ position: 'absolute', left: Math.min(Math.max(x(i) - 20, padL - 12), w - 40), width: 40, textAlign: 'center', fontFamily: F.semi, fontSize: 10.5, color: hot === i ? C.ink : C.ink3 }}>{l}</Text>
        ) : null)}
      </View>
      {hot !== null && (
        <View pointerEvents="none" style={{ position: 'absolute', top: -4, left: tipLeft, width: tipW, backgroundColor: C.ink, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>{tipLabel ? tipLabel(hot) : labels[hot]}</Text>
          {series.map((s) => (
            <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
              <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: s.color }} />
              <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.8)', flex: 1 }} numberOfLines={1}>{s.name}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 12, color: '#fff' }}>{compact(s.values[hot] ?? 0, hidden)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
      {items.map((it) => (
        <View key={it.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {it.dashed
            ? <View style={{ width: 14, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: it.color }} />
            : <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: it.color }} />}
          <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink2 }}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/* ---------- Bar chart ---------- */
function GrowBar({ h, color, width, delay, dim }: { h: number; color: string; width: number; delay: number; dim: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { v.setValue(0); Animated.timing(v, { toValue: 1, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [h]);
  const r = Math.min(6, width / 2);
  return (
    <Animated.View style={{ width, height: h, opacity: dim ? 0.32 : 1, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [h / 2, 0] }) }, { scaleY: v }] }}>
      <LinearGradient colors={[color, color + 'B8']} style={{ flex: 1, borderTopLeftRadius: r, borderTopRightRadius: r, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
    </Animated.View>
  );
}

// Columns on a faint track, a dashed average line, and the tapped (or latest) column's numbers on top.
export function BarChart({ data, colors, names, height = 160, average = true }: {
  data: { label: string; values: number[] }[]; colors: string[]; names: string[]; height?: number; average?: boolean;
}) {
  const { hidden } = useStore();
  // Start on the latest column that has money in it, so the chart never opens on an empty bar.
  const lastFilled = () => { for (let i = data.length - 1; i >= 0; i--) if (data[i].values.some((v) => v > 0)) return i; return data.length - 1; };
  const [hot, setHot] = useState<number>(lastFilled);
  useEffect(() => setHot(lastFilled()), [data.length, data.map((d) => d.values.join(',')).join('|')]);
  const raw = Math.max(0, ...data.flatMap((d) => d.values));
  if (!raw) return <EmptyChart height={height + 40} />;
  const top = niceMax(raw * 1.1);
  const inner = height - 22;
  const per = data[0]?.values.length ?? 1;
  const barW = Math.max(6, Math.min(per > 1 ? 12 : 22, 200 / Math.max(1, data.length * per)));
  const firstVals = data.map((d) => d.values[0] ?? 0);
  const avg = firstVals.reduce((a, b) => a + b, 0) / Math.max(1, firstVals.length);
  const h = data[Math.min(hot, data.length - 1)];
  return (
    <View>
      <View style={{ minHeight: 40, marginBottom: 6 }}>
        {h ? (
          <View>
            <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3 }}>{h.label}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 1 }}>
              {h.values.map((v, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {per > 1 && <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: colors[i] }} />}
                  <Text style={{ fontFamily: F.bold, fontSize: per > 1 ? 14 : 17, color: C.ink }}>{compact(v, hidden)}</Text>
                  {per > 1 && <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3 }}>{names[i]}</Text>}
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
        {[0, 0.5, 1].map((f) => (
          <View key={f} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: f * inner, height: 1, backgroundColor: f === 1 ? '#DDE2EC' : '#EDF0F5' }} />
        ))}
        {data.map((d, gi) => (
          <Pressable key={d.label + gi} onPress={() => { tap(); setHot(gi); }} accessibilityLabel={d.label}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: inner }}>
              {d.values.map((v, i) => (
                <View key={i} style={{ height: inner, justifyContent: 'flex-end' }}>
                  {per === 1 && <View style={{ position: 'absolute', bottom: 0, width: barW, height: inner, borderTopLeftRadius: Math.min(6, barW / 2), borderTopRightRadius: Math.min(6, barW / 2), backgroundColor: hot === gi ? '#E6EAF5' : '#F3F5F9' }} />}
                  <GrowBar h={Math.max(3, (v / top) * inner)} color={colors[i]} width={barW} delay={gi * 45} dim={hot !== gi} />
                </View>
              ))}
            </View>
            <Text style={{ fontFamily: hot === gi ? F.bold : F.semi, fontSize: 10.5, color: hot === gi ? C.ink : C.ink3, marginTop: 6 }} numberOfLines={1}>{d.label}</Text>
          </Pressable>
        ))}
        {average && per === 1 && avg > 0 && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: inner - (avg / top) * inner - 6, height: 12, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1, height: 0, borderTopWidth: 1.2, borderStyle: 'dashed', borderColor: '#8C98BC' }} />
            <Text style={{ fontFamily: F.bold, fontSize: 9.5, color: '#6F7BA0', backgroundColor: C.surface, paddingHorizontal: 4 }}>avg {hidden ? '•••' : compact(avg).replace('₹', '')}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/* ---------- Donut ---------- */
// Thick ring of rounded segments with small gaps; segments sweep in one after another.
// Pass `active` to lift one segment and dim the rest (e.g. when its legend row is tapped).
export function Donut({ parts, size = 132, stroke = 18, children, active, onSelect }: {
  parts: { value: number; color: string }[]; size?: number; stroke?: number; children?: React.ReactNode; active?: number | null; onSelect?: (i: number | null) => void;
}) {
  const r = (size - stroke) / 2 - 2;
  const circ = 2 * Math.PI * r;
  const live = parts.map((p, i) => ({ ...p, i })).filter((p) => p.value > 0);
  const total = Math.max(1, live.reduce((s, p) => s + p.value, 0));
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => { t.setValue(0); Animated.timing(t, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [total, live.length]);
  const gap = live.length > 1 ? 4 : 0;
  let acc = 0;
  const segs = live.map((p) => { const s = { ...p, start: acc, len: (p.value / total) * circ }; acc += s.len; return s; });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#EEF1F7" strokeWidth={stroke} fill="none" />
        {segs.map((sg) => {
          const round = live.length > 1 && sg.len > stroke + gap + 2;
          const vis = live.length === 1 ? circ : Math.max(0.5, round ? sg.len - gap - stroke : sg.len - gap);
          const a = sg.start / circ, b = Math.max(a + 0.0001, (sg.start + sg.len) / circ);
          const on = active === undefined || active === null || active === sg.i;
          const offset = live.length === 1 ? 0 : (round ? stroke / 2 + gap / 2 : gap / 2);
          return (
            <ACircle key={sg.i} cx={size / 2} cy={size / 2} r={r} stroke={sg.color} strokeWidth={active === sg.i ? stroke + 4 : stroke} fill="none"
              strokeLinecap={round ? 'round' : 'butt'}
              opacity={t.interpolate({ inputRange: [a, Math.min(1, a + 0.015)], outputRange: [0, on ? 1 : 0.28], extrapolate: 'clamp' })}
              strokeDasharray={`${vis} ${circ}`}
              strokeDashoffset={t.interpolate({ inputRange: [a, b], outputRange: [vis, 0], extrapolate: 'clamp' })}
              rotation={-90 + ((sg.start + offset) / circ) * 360} originX={size / 2} originY={size / 2}
              onPress={onSelect ? () => { tap(); onSelect(active === sg.i ? null : sg.i); } : undefined} />
          );
        })}
      </Svg>
      {children}
    </View>
  );
}

/* ---------- Spark ---------- */
// Tiny trend for the hero card: soft area under a smooth line, dot on the latest value.
export function Spark({ values, color = '#fff', width = 96, height = 34 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 3) return <View style={{ width, height }} />;
  const max = Math.max(...values), min = Math.min(...values);
  const flat = max === min;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 6) + 3, flat ? height / 2 : 4 + (1 - (v - min) / (max - min)) * (height - 8)] as [number, number]);
  const d = monotone(pts);
  const id = `sp${Math.round(width)}x${Math.round(height)}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <SvgGrad id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.35} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </SvgGrad>
      </Defs>
      <Path d={`${d} L${pts[pts.length - 1][0]},${height} L${pts[0][0]},${height} Z`} fill={`url(#${id})`} />
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3.2} fill={color} />
    </Svg>
  );
}
