export const C = {
  bg: '#F3F5F9',
  surface: '#FFFFFF',
  ink: '#0F1530',
  ink2: '#545C78',
  ink3: '#959CB2',
  line: '#E6E9F1',
  border: '#E7EAF2',
  navy: '#1F2D66',
  navy2: '#3A4E93',
  steel: '#8E9CC3',
  mist: '#EDF0F6',
  up: '#12945E',
  upBg: '#E0F4EA',
  down: '#D93E5B',
  downBg: '#FCE5EA',
  warn: '#B4730E',
  warnBg: '#FDF1D9',
};

// Upright weights only. Body text is Medium so nothing on screen looks washed out.
export const F = {
  reg: 'Geist_400Regular',
  med: 'Geist_500Medium',
  semi: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
};

/*
 * Design rules, used on every screen:
 * - Spacing on a 4 pt grid. Screen sides 20, card padding 16, 12 between cards, 28 above a section title, 12 below it.
 * - One surface level: white card, 1 px border, radius 20. No drop shadows on cards, so nothing looks raised more than anything else.
 *   Only things that float over the page (sheets, the + button, cards in the wallet deck) get `float`.
 * - Radius: card 20, inner tile 14, icon box 12, button 14 (10 for small), chips are full pills.
 * - Colour: navy is the only accent. Green only for money in, red only for over budget or money owed.
 * - Type: titles semibold or bold, numbers bold with tabular figures, never italic, never below 11 px.
 */
// Navy scale: the only accent. 800 is the brand colour.
export const NAVY = {
  50: '#F2F4FA', 100: '#E6EAF5', 200: '#C9D1E8', 300: '#A3B1DE', 400: '#7E90CC',
  500: '#5B6FB4', 600: '#3A4E93', 700: '#26387E', 800: '#1F2D66', 900: '#121A3E',
};
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const R = { card: 20, tile: 14, icon: 12, btn: 14, sheet: 26 };

// Flat surface: white with a hairline border. Kept under the old name so every card uses the same level.
export const shadow = { borderWidth: 1, borderColor: '#E7EAF2' };

export const float = {
  shadowColor: '#0F1530',
  shadowOpacity: 0.16,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
};

export const card = { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E7EAF2' };

export type ColorKey = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'teal' | 'orange' | 'navy' | 'slate';

// Each allocation gets one of these: a gradient for its card, a soft tint for icons and a solid for bars.
export const PALETTE: Record<ColorKey, { a: string; b: string; solid: string; soft: string }> = {
  indigo: { a: '#5B67E0', b: '#3340B0', solid: '#4A56D3', soft: '#E8EAFC' },
  emerald: { a: '#22B67F', b: '#0D7D57', solid: '#16A06C', soft: '#DFF5EB' },
  amber: { a: '#F6AE34', b: '#D97E06', solid: '#E89412', soft: '#FDF0D8' },
  rose: { a: '#F2617F', b: '#C52D4C', solid: '#E04566', soft: '#FCE5EA' },
  sky: { a: '#38A9EA', b: '#1574C0', solid: '#2490D8', soft: '#E0F0FB' },
  violet: { a: '#9466F7', b: '#5E33D6', solid: '#7B4EEB', soft: '#EEE7FE' },
  teal: { a: '#1DBDAB', b: '#0A8275', solid: '#11A394', soft: '#DCF4F1' },
  orange: { a: '#FB8142', b: '#D65316', solid: '#F06A2B', soft: '#FEE9DD' },
  navy: { a: '#3A4E93', b: '#18224D', solid: '#2A3A78', soft: '#E5E8F3' },
  slate: { a: '#6B7A90', b: '#3B4657', solid: '#566377', soft: '#ECEFF3' },
};
export const COLOR_KEYS = Object.keys(PALETTE) as ColorKey[];

export const AVATAR_TINTS = ['#F6D9C8', '#E0DAF7', '#D5E6F8', '#D3EFE0', '#F3E5C2'];
