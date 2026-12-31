import { useEffect, useMemo, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { Call, Contact, FolderNode, TOP_ORDER, digits, flatFolders, folderTree, remove, useContacts } from '../lib/contacts';

/* ---------- Deletes wait 10 seconds so they can be undone ---------- */

const EVT = 'fintrack:pending-deletes';
let pending = new Set<string>();
const emit = () => DeviceEventEmitter.emit(EVT);
export function usePending() {
  const [, bump] = useState(0);
  useEffect(() => { const s = DeviceEventEmitter.addListener(EVT, () => bump((n) => n + 1)); return () => s.remove(); }, []);
  return pending;
}
// Hides the contacts now and deletes them after 10 seconds. Returns undo.
export function deleteLater(list: Contact[], done: (r: { done: number; skipped: number; file?: string } | Error) => void) {
  const ids = list.map((c) => c.id);
  pending = new Set([...pending, ...ids]); emit();
  const t = setTimeout(async () => {
    let r: { done: number; skipped: number; file?: string } | Error;
    try { r = await remove(list); } catch (e: any) { r = e instanceof Error ? e : new Error(String(e)); }
    pending = new Set([...pending].filter((x) => !ids.includes(x))); emit();
    done(r);
  }, 10000);
  return () => { clearTimeout(t); pending = new Set([...pending].filter((x) => !ids.includes(x))); emit(); };
}

/* ---------- The book: contacts, folders and calls together ---------- */

export const cleanTitle = (t: string) => t.split('/').map((x) => x.trim()).filter(Boolean).join(' / ');
const rank = (path: string) => { const i = TOP_ORDER.indexOf(path.split(' / ')[0].toLowerCase()); return (i < 0 ? 50 : i) * 10 - path.split(' / ').length; };

export function useBook() {
  const base = useContacts();
  const pend = usePending();
  const contacts = useMemo(() => base.contacts.filter((c) => !pend.has(c.id)), [base.contacts, pend]);
  const tree = useMemo(() => folderTree(contacts, base.groups), [contacts, base.groups]);
  const flat = useMemo(() => flatFolders(tree), [tree]);
  const titleById = useMemo(() => new Map(base.groups.map((g) => [g.id, cleanTitle(g.title)])), [base.groups]);
  const labels = (c: Contact) => [...new Set(c.groups.map((g) => titleById.get(g)).filter((t): t is string => !!t))].sort((a, b) => rank(a) - rank(b));
  return { ...base, contacts, tree, flat, labels };
}

// The folder a contact is shown with: family first, then work, and the deepest one.
export const mainFolder = (labels: string[]) => labels[0];

// "Designer · Idealake", else the relation, else the number.
export const subLine = (c: Contact) => [c.job, c.company].filter(Boolean).join(' · ') || c.relation || c.phones[0]?.number || 'No number';

// Work › Idealake › Designer: the folder holding the company (or Work), then company and designation.
export function crumbOf(c: Contact, labels: string[]): string[] {
  if (!c.company && !c.job) return [];
  const co = c.company?.toLowerCase();
  const f = labels.find((p) => co && p.split(' / ').some((x) => x.toLowerCase() === co)) ?? labels.find((p) => p.split(' / ')[0].toLowerCase() === 'work');
  const parts = f ? f.split(' / ') : [];
  if (c.company && !parts.some((x) => x.toLowerCase() === co)) parts.push(c.company);
  if (c.job) parts.push(c.job);
  return parts;
}

export const allIn = (n: FolderNode) => n.all;
export const folderSub = (n: FolderNode) => n.children.length ? `${n.children.length} inside` : 'No folders inside';

/* ---------- Calls ---------- */

export const talked = (k: Call) => (k.type === 'in' || k.type === 'out') && k.duration > 0;
const dayKey = (ms: number) => new Date(ms).toDateString();

export interface CallRow { key: string; number: string; type: Call['type']; date: number; duration: number; count: number }
// One row per run of calls from the same number on the same day with the same kind (missed or not).
export function groupCalls(calls: Call[]): CallRow[] {
  const out: CallRow[] = [];
  for (const k of [...calls].sort((a, b) => b.date - a.date)) {
    const last = out[out.length - 1];
    const missed = k.type === 'missed' || k.type === 'rejected';
    if (last && digits(last.number) === digits(k.number) && dayKey(last.date) === dayKey(k.date) && (last.type === 'missed' || last.type === 'rejected') === missed) {
      last.count++; last.duration += k.duration; continue;
    }
    out.push({ key: k.id, number: k.number, type: k.type, date: k.date, duration: k.duration, count: 1 });
  }
  return out;
}
// Numbers whose latest call was a missed one: not called back yet.
export function toCallBack(calls: Call[]): Call[] {
  const seen = new Set<string>(); const out: Call[] = [];
  for (const k of [...calls].sort((a, b) => b.date - a.date)) {
    const d = digits(k.number); if (!d || seen.has(d)) continue; seen.add(d);
    if (k.type === 'missed' && Date.now() - k.date < 7 * 86400000) out.push(k);
  }
  return out;
}

export const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const startOfWeek = (ms: number) => { const d = new Date(startOfDay(ms)); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return d.getTime(); };
export const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const dayName = (ms: number) => {
  const t = startOfDay(Date.now()), d = startOfDay(ms);
  if (d === t) return 'Today';
  if (d === t - 86400000) return 'Yesterday';
  return new Date(ms).toLocaleDateString('en-IN', { weekday: d > t - 6 * 86400000 ? 'long' : undefined, day: 'numeric', month: 'short' });
};
export const ago = (ms: number) => {
  const d = Math.round((startOfDay(Date.now()) - startOfDay(ms)) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? new Date(ms).toLocaleDateString('en-IN', { weekday: 'short' }) : new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
export function hm(sec: number) {
  const m = Math.round(sec / 60);
  if (m < 1) return sec ? `${sec}s` : '0m';
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}
