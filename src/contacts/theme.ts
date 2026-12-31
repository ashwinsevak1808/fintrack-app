import { useColorScheme } from 'react-native';
import {
  Briefcase, Dumbbell, Folder, GraduationCap, Heart, House, Landmark, Phone, Plane, ShoppingBag, Star, Stethoscope, Swords, Users, Wrench,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { F } from '../theme';
import { useStore } from '../store';

// The contact book has its own look, apart from FinTrack's: plain system-like surfaces that follow the
// phone's light or dark setting, one blue accent, and colour (gradients) only on folders.

export const FF = { ...F, heavy: 'Geist_800ExtraBold', black: 'Geist_900Black' };

export interface Pal {
  dark: boolean; bg: string; surface: string; s2: string; ink: string; ink2: string; ink3: string; line: string;
  accent: string; accentSoft: string; onAccent: string; nav: string; press: string; sel: string;
  green: string; red: string; redSoft: string; redInk: string; blue: string; dim: string;
}
export const LIGHT: Pal = {
  dark: false, bg: '#F6F7FB', surface: '#FFFFFF', s2: '#EEF0F6', ink: '#101218', ink2: '#5B6070', ink3: '#9196A4', line: '#E8EAF1',
  accent: '#2F6BFF', accentSoft: '#E3ECFF', onAccent: '#FFFFFF', nav: '#FFFFFF', press: '#F1F3F8', sel: '#E8EFFF',
  green: '#16A34A', red: '#E5484D', redSoft: '#FFECEE', redInk: '#C8102E', blue: '#2F6BFF', dim: 'rgba(8,10,20,0.45)',
};
export const DARK: Pal = {
  dark: true, bg: '#0D0E12', surface: '#191B21', s2: '#23262E', ink: '#F2F3F7', ink2: '#A9AEBC', ink3: '#6F7484', line: '#262932',
  accent: '#86A8FF', accentSoft: '#1F2A48', onAccent: '#0D0E12', nav: '#15171C', press: '#20232A', sel: '#1C2540',
  green: '#22C55E', red: '#FF6B6F', redSoft: '#2A1518', redInk: '#FF9AA6', blue: '#5B8CFF', dim: 'rgba(0,0,0,0.6)',
};
export const usePal = (): Pal => (useColorScheme() === 'dark' ? DARK : LIGHT);

const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

// Avatar colours: soft background, strong letters.
const AV: Record<'light' | 'dark', [string, string][]> = {
  light: [['#FFE2D6', '#C2410C'], ['#DCEAFF', '#1D4ED8'], ['#D8F5E6', '#15803D'], ['#EEE2FF', '#7E22CE'], ['#FFF0C7', '#A16207'], ['#FFE0EC', '#BE185D'], ['#D7F3F5', '#0E7490']],
  dark: [['#3B2219', '#FDBA9B'], ['#1C2944', '#9CC1FF'], ['#163226', '#86E3B2'], ['#2D2142', '#D7B8FF'], ['#3A2F12', '#F5D47A'], ['#3D1B2B', '#F9A8CC'], ['#123337', '#8BE3EC']],
};
export const avatarColors = (p: Pal, key: string) => { const l = AV[p.dark ? 'dark' : 'light']; return l[hash(key) % l.length]; };

/* ---------- Folder colours and icons ---------- */

export const GRADS: Record<string, [string, string]> = {
  coral: ['#FF9A6B', '#F43F5E'], blue: ['#5EA8FF', '#4F46E5'], green: ['#3DDC97', '#0E9F8E'], purple: ['#C084FC', '#DB2777'],
  amber: ['#FFC53D', '#F97316'], teal: ['#5EEAD4', '#0891B2'], rose: ['#FDA4AF', '#E11D48'], sky: ['#7DD3FC', '#2563EB'],
  indigo: ['#A5B4FC', '#4338CA'], gold: ['#FDE68A', '#D97706'], magenta: ['#F0ABFC', '#A21CAF'], slate: ['#A3B1C6', '#4B5568'],
};
export const GRAD_KEYS = Object.keys(GRADS);

export const FOLDER_ICONS: [string, LucideIcon][] = [
  ['work', Briefcase], ['family', Users], ['study', GraduationCap], ['heart', Heart], ['gym', Dumbbell], ['health', Stethoscope], ['home', House],
  ['bank', Landmark], ['game', Swords], ['shop', ShoppingBag], ['tools', Wrench], ['travel', Plane], ['phone', Phone], ['star', Star], ['folder', Folder],
];
const NAMED: [RegExp, string, string][] = [
  [/famil|relative|ghar|cousin/i, 'coral', 'family'], [/work|office|job|client|company/i, 'blue', 'work'], [/educat|school|college|class|study|batch|vidya/i, 'green', 'study'],
  [/friend/i, 'purple', 'heart'], [/gym|fitness|sport|yoga/i, 'amber', 'gym'], [/neighbo|society|home|house/i, 'teal', 'home'], [/doctor|health|clinic|hospital|medic/i, 'rose', 'health'],
  [/bank|lic|insur|loan|finance/i, 'indigo', 'bank'], [/clash|game/i, 'magenta', 'game'], [/service|helpline|plumb|electric|repair|cable/i, 'gold', 'tools'],
  [/shop|store|market/i, 'gold', 'shop'], [/travel|trip/i, 'sky', 'travel'], [/general|other|misc/i, 'slate', 'folder'],
];
const SUB_KEYS = ['sky', 'indigo', 'teal', 'magenta', 'gold', 'rose', 'green', 'purple', 'coral', 'amber'];
export function defaultStyle(path: string): { color: string; icon: string } {
  const parts = path.split(' / ');
  const name = parts[parts.length - 1];
  const hit = NAMED.find(([re]) => re.test(name));
  const parent = parts.length > 1 ? NAMED.find(([re]) => re.test(parts[0])) : undefined;
  return {
    color: hit?.[1] ?? (parts.length > 1 ? SUB_KEYS[hash(path) % SUB_KEYS.length] : GRAD_KEYS[hash(path) % GRAD_KEYS.length]),
    icon: hit?.[2] ?? (parent?.[2] === 'work' ? 'work' : parent?.[2] ?? 'folder'),
  };
}

// Each folder's colour and icon: what you picked, else a default from its name.
export function useFolderStyle() {
  const s = useStore();
  const map = s.contactPrefs?.folders ?? {};
  // A folder inside another takes its parent's colour and icon unless it has its own name match or your pick.
  const pick = (path: string): { color: string; icon: string } => {
    const m = map[path.toLowerCase()] ?? {};
    const parts = path.split(' / ');
    const named = NAMED.find(([re]) => re.test(parts[parts.length - 1]));
    const d = parts.length > 1 && !named ? pick(parts.slice(0, -1).join(' / ')) : defaultStyle(path);
    return {
      color: m.color && GRADS[m.color] ? m.color : d.color,
      icon: m.icon && FOLDER_ICONS.some(([k]) => k === m.icon) ? m.icon : d.icon,
    };
  };
  const of = (path: string) => {
    const { color, icon } = pick(path);
    return { color, icon, grad: GRADS[color], Icon: FOLDER_ICONS.find(([k]) => k === icon)![1] };
  };
  const set = (path: string, v: { color?: string; icon?: string }) => s.setContactPrefs({ folders: { ...map, [path.toLowerCase()]: { ...(map[path.toLowerCase()] ?? {}), ...v } } });
  // A renamed folder keeps its look, and so do the folders inside it.
  const move = (from: string, to: string) => {
    const f = from.toLowerCase(), t = to.toLowerCase();
    const next: typeof map = {};
    for (const [k, v] of Object.entries(map)) next[k === f || k.startsWith(f + ' / ') ? t + k.slice(f.length) : k] = v;
    s.setContactPrefs({ folders: next });
  };
  return { of, set, move };
}
