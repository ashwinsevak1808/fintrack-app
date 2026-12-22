import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { C, F, NAVY } from '../theme';

/* ---------- Logo ---------- */
// Three marks to choose from. All sit in the same rounded square with a navy gradient.
export type LogoKind = 'stack' | 'rupee' | 'rise';

export function Logo({ kind = 'stack', size = 64, flat }: { kind?: LogoKind; size?: number; flat?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <SvgLinear id="lg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#3D53A3" />
          <Stop offset="1" stopColor={NAVY[900]} />
        </SvgLinear>
        <RadialGradient id="lglow" cx="82" cy="14" r="60" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#9FB2FF" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#9FB2FF" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" rx="26" fill={flat ? NAVY[800] : 'url(#lg)'} />
      {!flat && <Rect x="0" y="0" width="100" height="100" rx="26" fill="url(#lglow)" />}
      {kind === 'stack' && (
        // Three stacked bars that rise to the right, reading as an F and as a growing ledger.
        <G>
          <Rect x="27" y="25" width="13" height="50" rx="6.5" fill="#fff" />
          <Rect x="27" y="25" width="46" height="13" rx="6.5" fill="#fff" />
          <Rect x="27" y="45" width="32" height="13" rx="6.5" fill="#A9B9FF" />
          <Circle cx="68" cy="68" r="7" fill="#A9B9FF" />
        </G>
      )}
      {kind === 'rupee' && (
        <G fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
          <Path d="M33 30 H67" />
          <Path d="M33 45 H67" />
          <Path d="M40 30 C58 30 58 56 40 56 H35 L62 75" />
        </G>
      )}
      {kind === 'rise' && (
        <G fill="none" strokeLinecap="round" strokeLinejoin="round">
          <Path d="M50 22 A28 28 0 1 0 78 50" stroke="#fff" strokeWidth="8" />
          <Path d="M38 60 L50 48 L57 55 L72 38" stroke="#A9B9FF" strokeWidth="8" />
          <Path d="M62 37 H73 V48" stroke="#A9B9FF" strokeWidth="8" />
        </G>
      )}
    </Svg>
  );
}

export function Wordmark({ size = 22, dark }: { size?: number; dark?: boolean }) {
  return (
    <Text style={{ fontFamily: F.bold, fontSize: size, letterSpacing: -size * 0.03, color: dark ? '#fff' : C.ink }}>
      Fin<Text style={{ color: dark ? '#A9B9FF' : NAVY[600] }}>Track</Text>
    </Text>
  );
}

/* ---------- Background glow ---------- */
// The soft light in the top-right corner of every screen.
export function Glow({ size = 420, color = NAVY[400], opacity = 0.22, top = -170, right = -150 }: { size?: number; color?: string; opacity?: number; top?: number; right?: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top, right, width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.35} />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#glow)" />
      </Svg>
    </View>
  );
}

/* ---------- Card networks ---------- */
// Simple drawn marks so a card is recognisable at a glance. Not the official artwork.
export type Network = 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Diners' | '';
export const NETWORKS: Network[] = ['Visa', 'Mastercard', 'RuPay', 'Amex'];

export function NetworkMark({ network, height = 24, light }: { network: Network | string; height?: number; light?: boolean }) {
  const n = (network || '').toLowerCase();
  if (n.startsWith('master')) {
    const r = height / 2;
    return (
      <Svg width={height * 1.62} height={height}>
        <Circle cx={r} cy={r} r={r} fill="#EB001B" />
        <Circle cx={height * 1.62 - r} cy={r} r={r} fill="#F79E1B" fillOpacity={0.92} />
        <Path d={`M${height * 0.81} ${height * 0.12} A${r} ${r} 0 0 1 ${height * 0.81} ${height * 0.88} A${r} ${r} 0 0 1 ${height * 0.81} ${height * 0.12} Z`} fill="#FF5F00" />
      </Svg>
    );
  }
  if (n === 'visa') return <Text style={{ fontFamily: F.bold, fontSize: height * 0.82, letterSpacing: 0.5, color: light ? '#fff' : '#1A1F71' }}>VISA</Text>;
  if (n === 'rupay') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Text style={{ fontFamily: F.bold, fontSize: height * 0.68, color: light ? '#fff' : '#1B3A6B' }}>RuPay</Text>
        <Svg width={height * 0.5} height={height * 0.62} viewBox="0 0 10 12">
          <Path d="M1 0 L7 6 L1 12 Z" fill="#F58220" />
          <Path d="M4 0 L10 6 L4 12 Z" fill="#00A651" fillOpacity={0.9} />
        </Svg>
      </View>
    );
  }
  if (n === 'amex') {
    return (
      <View style={{ height, paddingHorizontal: height * 0.25, borderRadius: 4, backgroundColor: '#2E77BC', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.bold, fontSize: height * 0.48, color: '#fff', letterSpacing: 0.6 }}>AMEX</Text>
      </View>
    );
  }
  return null;
}

/* ---------- Bank marks ---------- */
// A badge per bank in its own colours, matched by name. Unknown banks get navy initials.
type Mark = { bg: string; fg: string; text: string; ring?: string; keyhole?: boolean };
const BANKS: [RegExp, Mark][] = [
  [/\bsbi\b|state bank/i, { bg: '#1F64B0', fg: '#fff', text: '', keyhole: true }],
  [/icici/i, { bg: '#F27021', fg: '#fff', text: 'i', ring: '#AE282E' }],
  [/hdfc/i, { bg: '#004C8F', fg: '#fff', text: 'H', ring: '#ED232A' }],
  [/axis/i, { bg: '#97144D', fg: '#fff', text: 'A' }],
  [/kotak/i, { bg: '#ED1C24', fg: '#fff', text: 'k', ring: '#003874' }],
  [/yes bank/i, { bg: '#0055A5', fg: '#fff', text: 'Y' }],
  [/bank of baroda|\bbob\b/i, { bg: '#F26522', fg: '#fff', text: 'b' }],
  [/pnb|punjab national/i, { bg: '#A6192E', fg: '#FDB913', text: 'P' }],
  [/idfc/i, { bg: '#9C1D26', fg: '#fff', text: 'I' }],
  [/paytm/i, { bg: '#00BAF2', fg: '#fff', text: 'P' }],
  [/cash|wallet/i, { bg: '#12945E', fg: '#fff', text: '₹' }],
];
export function bankMark(name: string): Mark {
  const hit = BANKS.find(([re]) => re.test(name));
  if (hit) return hit[1];
  const t = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return { bg: NAVY[100], fg: NAVY[800], text: t };
}

export function BankMark({ name, size = 40 }: { name: string; size?: number }) {
  const m = bankMark(name);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: m.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {m.keyhole ? (
        <Svg width={size * 0.56} height={size * 0.56} viewBox="0 0 20 20">
          <Circle cx="10" cy="10" r="9" fill="#fff" />
          <Circle cx="10" cy="10" r="3.2" fill={m.bg} />
          <Rect x="8.6" y="10" width="2.8" height="10" fill={m.bg} />
        </Svg>
      ) : (
        <>
          {m.ring && <View style={{ position: 'absolute', width: size * 0.62, height: size * 0.62, borderRadius: size, borderWidth: size * 0.07, borderColor: m.ring, opacity: 0.9 }} />}
          <Text style={{ fontFamily: F.bold, fontSize: m.text.length > 1 ? size * 0.34 : size * 0.44, color: m.fg }}>{m.text}</Text>
        </>
      )}
    </View>
  );
}
