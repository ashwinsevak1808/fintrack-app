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
  if (hidden) return '₹ ••••';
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

export function addMonths(mk: string, n: number): string {
  const total = +mk.slice(0, 4) * 12 + (+mk.slice(5, 7) - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}
export const monthLabel = (mk: string) => `${monthName(mk)} ${mk.slice(0, 4)}`;
export const monthShortYear = (mk: string) => `${monthShort(mk)} ’${mk.slice(2, 4)}`;
export const daysIn = (mk: string) => new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();

export function ageFrom(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const t = todayISO();
  let age = +t.slice(0, 4) - +dob.slice(0, 4);
  if (t.slice(5) < dob.slice(5)) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '•';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there';

// DD/MM/YYYY as the user types it <-> YYYY-MM-DD as stored.
export function dobToInput(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
}
export function inputToDob(s: string): string | null {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const dt = new Date(+y, +mo - 1, +d);
  if (dt.getMonth() !== +mo - 1 || dt.getDate() !== +d) return null;
  const iso = `${y}-${mo}-${d}`;
  return iso <= todayISO() ? iso : null;
}
export function maskDob(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

// "19:05" → "7:05 PM"
export function fmtTime(hm?: string): string {
  if (!hm) return '';
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const hmOf = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
