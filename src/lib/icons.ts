import {
  Baby, BookOpen, Briefcase, Building2, Car, Coffee, Dumbbell, Gamepad2, Gift, GraduationCap, Heart, HeartPulse,
  House, Landmark, PiggyBank, Plane, Rocket, ShieldCheck, Shirt, ShoppingBag, Smartphone, Target, TrendingUp, User, Users, Utensils, Wallet, Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';

export const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase, piggy: PiggyBank, learn: GraduationCap, user: User, family: Users, home: House,
  trend: TrendingUp, shield: ShieldCheck, heart: Heart, health: HeartPulse, plane: Plane, shop: ShoppingBag,
  food: Utensils, coffee: Coffee, car: Car, bolt: Zap, gift: Gift, game: Gamepad2, book: BookOpen, baby: Baby,
  gym: Dumbbell, phone: Smartphone, shirt: Shirt, office: Building2, bank: Landmark, rocket: Rocket, target: Target, wallet: Wallet,
};
export const ICON_KEYS = Object.keys(ICONS);
export const iconOf = (k?: string): LucideIcon => (k && ICONS[k]) || Wallet;
