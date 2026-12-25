import {
  Briefcase, Car, Clapperboard, Dumbbell, Fuel, Gift, GraduationCap, HandHeart, HeartPulse, House, Landmark, PawPrint, PiggyBank,
  Plane, Receipt, ShieldCheck, ShoppingBag, ShoppingBasket, Smartphone, Target, TrendingUp, User, Users, UtensilsCrossed, Wallet, Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';

// Allocation icons, each with the word shown under it in the picker.
export const ICON_SET: [string, LucideIcon, string][] = [
  ['family', Users, 'Family'], ['home', House, 'Home'], ['food', UtensilsCrossed, 'Food'], ['groceries', ShoppingBasket, 'Groceries'],
  ['bills', Receipt, 'Bills'], ['bolt', Zap, 'Utilities'], ['phone', Smartphone, 'Phone'], ['car', Car, 'Vehicle'],
  ['fuel', Fuel, 'Fuel'], ['plane', Plane, 'Travel'], ['health', HeartPulse, 'Health'], ['learn', GraduationCap, 'Learning'],
  ['shop', ShoppingBag, 'Shopping'], ['fun', Clapperboard, 'Fun'], ['gym', Dumbbell, 'Fitness'], ['gift', Gift, 'Gifts'],
  ['pets', PawPrint, 'Pets'], ['charity', HandHeart, 'Giving'], ['user', User, 'Personal'], ['briefcase', Briefcase, 'Business'],
  ['piggy', PiggyBank, 'Savings'], ['trend', TrendingUp, 'Invest'], ['shield', ShieldCheck, 'Emergency'], ['target', Target, 'Goal'],
  ['bank', Landmark, 'Bank'], ['wallet', Wallet, 'Cash'],
];
// Keys saved by earlier versions keep a sensible icon.
const OLD: Record<string, string> = { heart: 'health', coffee: 'food', game: 'fun', book: 'learn', baby: 'family', shirt: 'shop', office: 'briefcase', rocket: 'target' };
export const ICONS: Record<string, LucideIcon> = Object.fromEntries(ICON_SET.map(([k, I]) => [k, I]));
export const ICON_KEYS = ICON_SET.map(([k]) => k);
export const iconOf = (k?: string): LucideIcon => (k && (ICONS[k] ?? ICONS[OLD[k]])) || Wallet;
