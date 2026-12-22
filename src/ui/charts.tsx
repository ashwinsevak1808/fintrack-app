import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';
import { C, F } from '../theme';
import { compact } from '../lib/format';
import { useStore } from '../store';
import { tap } from './kit';

const ARect = Animated.createAnimatedComponent(Rect);
const ACircle = Animated.createAnimatedComponent(Circle);

// Catmull-Rom through the points, drawn as cubic curves, so lines look smooth without overshooting much.
function smooth(pts: [number, number][]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export interface Series { name: string; values: number[]; color: string; dashed?: boolean; area?: boolean }

export function LineChart({ series, labels, height = 150, tipLabel }: {
  series: Series[]; labels: string[]; height?: number; tipLabel?: (i: number) => string;
}) {
  const { hidden } = useStore();
  const [w, setW] = useState(0);
  const [hot, setHot] = useState<number | null>(null);
  const reveal = useRef(new Animated.Value(0)).current;
  const n = Math.max(...series.map((s) => s.values.length), 1);
  const padT = 14, padB = 22, padL = 4, padR = 4;
  const all = series.flatMap((s) => s.values);
  const max = Math.max(1, ...all) * 1.08;
  const min = Math.min(0, ...all);
  const x = (i: number) => padL + (n === 1 ? (w - padL - padR) / 2 : (i / (n - 1)) * (w - padL - padR));
  const y = (v: number) => padT + (1 - (v - min) / (max - min)) * (height - padT - padB);

  useEffect(() => {
    reveal.setValue(0);
    Animated.timing(reveal, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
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
    onPanResponderRelease: () => setTimeout(() => setHot(null), 1600),
    onPanResponderTerminationRequest: () => true,
  }), [w, n]);

  const step = Math.max(1, Math.ceil(labels.length / 6));
  const tipLeft = hot !== null ? Math.min(Math.max(x(hot) - 70, 0), w - 140) : 0;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }} {...pan.panHandlers}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <ClipPath id="reveal"><ARect x={0} y={0} height={height} width={reveal.interpolate({ inputRange: [0, 1], outputRange: [0, w] })} /></ClipPath>
            {series.map((s, si) => (
              <SvgGrad key={si} id={`g${si}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={s.color} stopOpacity={0.22} />
                <Stop offset="1" stopColor={s.color} stopOpacity={0} />
              </SvgGrad>
            ))}
          </Defs>
          {[0, 0.5, 1].map((f) => (
            <Line key={f} x1={0} x2={w} y1={padT + f * (height - padT - padB)} y2={padT + f * (height - padT - padB)} stroke={C.line} strokeWidth={1} strokeDasharray="3 5" />
          ))}
          <G clipPath="url(#reveal)">
            {series.map((s, si) => {
              const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number]);
              const d = smooth(pts);
              return (
                <G key={si}>
                  {s.area && pts.length > 1 && <Path d={`${d} L${pts[pts.length - 1][0]},${height - padB} L${pts[0][0]},${height - padB} Z`} fill={`url(#g${si})`} />}
                  <Path d={d} stroke={s.color} strokeWidth={s.dashed ? 1.6 : 2.4} fill="none" strokeDasharray={s.dashed ? '4 5' : undefined} strokeLinecap="round" strokeLinejoin="round" />
                  {pts.length === 1 && <Circle cx={pts[0][0]} cy={pts[0][1]} r={4} fill={s.color} />}
                </G>
              );
            })}
          </G>
          {hot !== null && (
            <G>
              <Line x1={x(hot)} x2={x(hot)} y1={padT - 6} y2={height - padB} stroke={C.ink} strokeWidth={1} strokeDasharray="2 3" />
              {series.filter((s) => !s.dashed).map((s, si) => (
                <Circle key={si} cx={x(hot)} cy={y(s.values[hot] ?? 0)} r={4.5} fill="#fff" stroke={s.color} strokeWidth={2.5} />
              ))}
            </G>
          )}
        </Svg>
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 16 }}>
        {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) && w > 0 ? (
          <Text key={i} style={{ position: 'absolute', left: Math.min(Math.max(x(i) - 20, 0), w - 40), width: 40, textAlign: 'center', fontFamily: F.semi, fontSize: 10.5, color: C.ink3 }}>{l}</Text>
        ) : null)}
      </View>
      {hot !== null && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: tipLeft, width: 140, backgroundColor: C.ink, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>{tipLabel ? tipLabel(hot) : labels[hot]}</Text>
          {series.map((s) => (
            <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: s.color }} />
              <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.8)', flex: 1 }} numberOfLines={1}>{s.name}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: '#fff' }}>{compact(s.values[hot] ?? 0, hidden)}</Text>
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
            ? <View style={{ width: 12, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: it.color }} />
            : <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: it.color }} />}
          <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink2 }}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

function GrowBar({ h, color, width, delay }: { h: number; color: string; width: number; delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: h, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [h]);
  return <Animated.View style={{ width, height: v, borderRadius: Math.min(6, width / 2), backgroundColor: color }} />;
}

export function BarChart({ data, colors, names, height = 150 }: {
  data: { label: string; values: number[] }[]; colors: string[]; names: string[]; height?: number;
}) {
  const { hidden } = useStore();
  const [hot, setHot] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  const inner = height - 24;
  const groups = data.length;
  const barW = Math.max(6, Math.min(14, 120 / Math.max(1, groups * data[0]?.values.length)));
  return (
    <View>
      <View style={{ height: 34, justifyContent: 'center' }}>
        {hot !== null ? (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.ink }}>{data[hot].label}</Text>
            {data[hot].values.map((v, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: colors[i] }} />
                <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.ink2 }}>{names[i]} {compact(v, hidden)}</Text>
              </View>
            ))}
          </View>
        ) : <Text style={{ fontFamily: F.med, fontSize: 11.5, color: C.ink3 }}>Tap a bar to see the numbers</Text>}
      </View>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
        {data.map((d, gi) => (
          <Pressable key={d.label + gi} onPress={() => { tap(); setHot(hot === gi ? null : gi); }} accessibilityLabel={d.label}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%', opacity: hot === null || hot === gi ? 1 : 0.35 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: inner }}>
              {d.values.map((v, i) => <GrowBar key={i} h={Math.max(3, (v / max) * (inner - 6))} color={colors[i]} width={barW} delay={gi * 40} />)}
            </View>
            <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: hot === gi ? C.ink : C.ink3, marginTop: 6 }} numberOfLines={1}>{d.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Donut({ parts, size = 132, stroke = 16, children }: { parts: { value: number; color: string }[]; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = Math.max(1, parts.reduce((s, p) => s + Math.max(0, p.value), 0));
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { v.setValue(0); Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [total]);
  const gap = parts.filter((p) => p.value > 0).length > 1 ? 3 : 0;
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.mist} strokeWidth={stroke} fill="none" />
        {parts.filter((p) => p.value > 0).map((p, i) => {
          const len = (p.value / total) * circ;
          const start = acc;
          acc += len;
          return (
            <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={p.color} strokeWidth={stroke} fill="none"
              strokeDasharray={`${Math.max(0.01, len - gap)} ${circ}`} strokeDashoffset={-start} />
          );
        })}
        {/* Track-coloured cover that slides off to reveal the segments. */}
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={C.mist} strokeWidth={stroke + 1} fill="none"
          strokeDasharray={`${circ} ${circ}`} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [0, -circ] })} />
      </Svg>
      {children}
    </View>
  );
}

// Tiny trend line for stat tiles and the hero card.
export function Spark({ values, color = '#fff', width = 96, height = 34 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return <View style={{ width, height }} />;
  const max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, 3 + (1 - (v - min) / (max - min || 1)) * (height - 6)] as [number, number]);
  return (
    <Svg width={width} height={height}>
      <Path d={smooth(pts)} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Circle cx={pts[pts.length - 1][0] - 1} cy={pts[pts.length - 1][1]} r={3} fill={color} />
    </Svg>
  );
}
