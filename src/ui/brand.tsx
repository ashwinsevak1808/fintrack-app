import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop, SvgXml } from 'react-native-svg';
import { Wallet } from 'lucide-react-native';
import { BANK_LOGOS, NET_LOGOS } from './logoData';
import { C, F, NAVY } from '../theme';

/* ---------- Logo ---------- */
// The app mark: two stacked payment cards on a navy squircle with a soft light in the top-right corner.
// 'stack' and 'rupee' are the other two options from the design review.
export type LogoKind = 'cards' | 'stack' | 'rupee';

export function Logo({ kind = 'cards', size = 64, flat }: { kind?: LogoKind; size?: number; flat?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <SvgLinear id="lg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#3D53A3" />
          <Stop offset="1" stopColor={NAVY[900]} />
        </SvgLinear>
        <RadialGradient id="lglow" cx="84" cy="12" r="62" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#A9B9FF" stopOpacity="0.6" />
          <Stop offset="1" stopColor="#A9B9FF" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" rx="24" fill={flat ? NAVY[800] : 'url(#lg)'} />
      {!flat && <Rect x="0" y="0" width="100" height="100" rx="24" fill="url(#lglow)" />}
      {kind === 'cards' && (
        <G transform="translate(0 5)">
          <Rect x="27" y="20" width="48" height="32" rx="8" fill="#A9B9FF" transform="rotate(-14 51 36)" />
          <Rect x="22" y="40" width="56" height="36" rx="9" fill="#fff" />
          <Rect x="22" y="49" width="56" height="7" fill={NAVY[800]} />
          <Rect x="30" y="63" width="14" height="6" rx="3" fill="#A9B9FF" />
        </G>
      )}
      {kind === 'stack' && (
        <G>
          <Rect x="30" y="24" width="14" height="52" rx="7" fill="#fff" />
          <Rect x="30" y="24" width="42" height="14" rx="7" fill="#fff" />
          <Rect x="30" y="45" width="26" height="13" rx="6.5" fill="#A9B9FF" />
          <Circle cx="66" cy="51.5" r="6.5" fill="#A9B9FF" />
        </G>
      )}
      {kind === 'rupee' && (
        <G>
          <Path d="M34 28h32M34 41h32M42 28c14 0 18 6 18 13s-6 13-18 13h-6l24 22" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx="72" cy="27" r="6" fill="#A9B9FF" />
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
// The networks' own artwork. On dark cards the blue or grey letters switch to white.
export type Network = 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'UPI' | '';
export const NETWORKS: Network[] = ['Visa', 'Mastercard', 'RuPay', 'Amex'];

const netKey = (n: string) => {
  const k = (n || '').toLowerCase().replace(/[^a-z]/g, '');
  if (k.startsWith('master')) return 'mastercard';
  if (k === 'amex' || k.startsWith('american')) return 'americanexpress';
  return k;
};

export function NetworkMark({ network, height = 24, light }: { network: Network | string; height?: number; light?: boolean }) {
  const n = NET_LOGOS[netKey(network)];
  if (!n) return null;
  return <SvgXml xml={light && n.light ? n.light : n.svg} width={height * n.ratio} height={height} />;
}

/* ---------- Bank marks ---------- */
// Official marks in white on each bank's own colour. Banks without artwork yet get navy initials.
const BANK_MATCH: [RegExp, string][] = [
  [/\bsbi\b|state bank/i, 'sbi'], [/hdfc/i, 'hdfc'], [/icici/i, 'icici'], [/axis/i, 'axis'], [/paytm/i, 'paytm'],
  [/phone ?pe/i, 'phonepe'], [/google ?pay|gpay/i, 'gpay'], [/airtel/i, 'airtel'],
];
export const bankKey = (name: string) => BANK_MATCH.find(([re]) => re.test(name || ''))?.[1] ?? null;

export function BankMark({ name, size = 40 }: { name: string; size?: number }) {
  const k = bankKey(name);
  const b = k ? BANK_LOGOS[k] : null;
  const box = { width: size, height: size, borderRadius: size * 0.26, alignItems: 'center' as const, justifyContent: 'center' as const, overflow: 'hidden' as const };
  if (b) {
    const inner = size * 0.54;
    return (
      <View style={[box, { backgroundColor: b.bg }, b.ring && { borderWidth: 1, borderColor: C.border }]}>
        <Svg width={inner} height={inner} viewBox={b.vb ?? '0 0 24 24'}><Path d={b.path} fill={b.fg} /></Svg>
      </View>
    );
  }
  if (/cash|in hand/i.test(name || '')) {
    return <View style={[box, { backgroundColor: C.upBg }]}><Wallet size={size * 0.5} color={C.up} strokeWidth={2.2} /></View>;
  }
  const t = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return (
    <View style={[box, { backgroundColor: NAVY[100] }]}>
      <Text style={{ fontFamily: F.bold, fontSize: t.length > 1 ? size * 0.34 : size * 0.42, color: NAVY[800] }}>{t}</Text>
    </View>
  );
}
