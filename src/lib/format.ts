export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');

// Indian digit grouping (1,07,795) without relying on the engine's Intl data.
export function inr(n: number): string {
  const s = String(Math.floor(Math.abs(n)));
  if (s.length <= 3) return s;
  return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
}

export function rupees(n: number, hidden = false): string {
  if (hidden) return '₹ ••••';
  return (n < 0 ? '−' : '') + '₹' + inr(n);
}

export function compact(n: number, hidden = false): string {
  if (hidden) return '₹••';
  const a = Math.abs(n);
  const trim = (x: string) => x.replace(/\.?0+$/, '');
  if (a >= 1e7) return '₹' + trim((a / 1e7).toFixed(2)) + 'Cr';
  if (a >= 1e5) return '₹' + trim((a / 1e5).toFixed(2)) + 'L';
  if (a >= 1e3) return '₹' + trim((a / 1e3).toFixed(1)) + 'K';
  return '₹' + Math.round(a);
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const monthKey = (iso: string) => iso.slice(0, 7);
export const dayOf = (iso: string) => +iso.slice(8, 10);
export const fmtDay = (iso: string) => `${dayOf(iso)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
export const monthName = (mk: string) => MONTHS_FULL[+mk.slice(5, 7) - 1];
export const monthShort = (mk: string) => MONTHS[+mk.slice(5, 7) - 1];
export const fyStartYear = (iso: string) => (+iso.slice(5, 7) >= 4 ? +iso.slice(0, 4) : +iso.slice(0, 4) - 1);
export const fyLabel = (y: number) => `FY ${y}–${String(y + 1).slice(2)}`;
export const fyMonths = (y: number) =>
  Array.from({ length: 12 }, (_, i) => { const m = ((3 + i) % 12) + 1; return `${m >= 4 ? y : y + 1}-${pad(m)}`; });

export function addDays(iso: string, n: number): string {
  const d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function relDay(iso: string): string {
  const t = todayISO();
  if (iso === t) return 'Today';
  if (iso === addDays(t, -1)) return 'Yesterday';
  return `${fmtDay(iso)} ${iso.slice(0, 4)}`;
}

export const pct1 = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
