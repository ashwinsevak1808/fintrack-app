import { useEffect, useState } from 'react';
import { DeviceEventEmitter, Linking, PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

// Phone contacts and call history, read and changed on the phone only (modules/fin-reader).
// Folders and notes are FinTrack's own and never touch the phone's contact list.

export interface Phone { number: string; label: string }
export interface Contact { id: string; lookup: string; name: string; starred: boolean; photo?: string; phones: Phone[]; emails: string[]; company?: string; job?: string }
export type CallType = 'in' | 'out' | 'missed' | 'rejected' | 'blocked' | 'other';
export interface Call { id: string; number: string; name: string; type: CallType; date: number; duration: number }

const Native = requireOptionalNativeModule<{
  callLogDeclared?(): boolean;
  contacts(): Promise<Contact[]>;
  callLog(limit: number): Promise<Call[]>;
  call(number: string): boolean;
  openContact(id: string, edit: boolean): void;
  newContact(name: string, phone: string): void;
  setStarred(id: string, starred: boolean): Promise<number>;
  backupVcf(lookups: string[]): Promise<string>;
  deleteContacts(ids: string[]): Promise<number>;
  renameContacts(ids: string[], names: string[]): Promise<number>;
  joinContacts(ids: string[]): Promise<number>;
  phoneApp?(): { supported: boolean; isDefault: boolean; canBlock: boolean };
  askPhoneApp?(): boolean;
  openDefaultApps?(): void;
  sims?(): Sim[];
  placeCall?(number: string, sim: string | null): boolean;
  blockNumber?(number: string): boolean;
  unblockNumber?(number: string): boolean;
  blockedNumbers?(): Promise<string[]>;
  setCallerInfo?(json: string): void;
  takePending?(): string;
  takeCallNotes?(): string;
}>('FinReader');

export interface Sim { id: string; label: string; slot: string }

const android = Platform.OS === 'android' && !!Native?.contacts;
// The browser preview has no phone: it shows made-up sample contacts so the screens can be tried.
export const isSample = !android;
export const canReadCalls = android ? (() => { try { return !!Native!.callLogDeclared?.(); } catch { return false; } })() : true;

// Read lazily: the web build has no PermissionsAndroid.
const P = new Proxy({} as typeof PermissionsAndroid.PERMISSIONS, { get: (_t, k) => (PermissionsAndroid.PERMISSIONS as any)[k] });
export async function hasContactsPermission() {
  if (!android) return true;
  return PermissionsAndroid.check(P.READ_CONTACTS);
}
// Asks once for everything the contact book uses. Returns whether contacts can be read.
export async function askPermissions(): Promise<'granted' | 'denied' | 'blocked'> {
  if (!android) return 'granted';
  const list = [P.READ_CONTACTS, P.WRITE_CONTACTS, P.CALL_PHONE, ...(canReadCalls ? [P.READ_CALL_LOG] : [])];
  const r = await PermissionsAndroid.requestMultiple(list);
  const read = r[P.READ_CONTACTS];
  return read === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : read === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied';
}
export const canWrite = async () => (!android ? true : PermissionsAndroid.check(P.WRITE_CONTACTS));
export const canSeeCalls = async () => (!android ? true : canReadCalls && PermissionsAndroid.check(P.READ_CALL_LOG));

export const digits = (n: string) => n.replace(/\D/g, '').slice(-10);

/* ---------- Shared, cached list ---------- */

const EVT = 'fintrack:contacts';
let cache: { contacts: Contact[]; calls: Call[]; at: number } | null = null;
let loading: Promise<void> | null = null;

async function fetchAll() {
  if (!android) { cache = cache ?? { contacts: sample(), calls: sampleCalls(), at: Date.now() }; return; }
  const contacts = await Native!.contacts();
  const calls = (await canSeeCalls()) ? await Native!.callLog(400).catch(() => []) : [];
  cache = { contacts, calls, at: Date.now() };
}
export function reload() {
  loading = fetchAll().catch(() => {}).finally(() => { loading = null; DeviceEventEmitter.emit(EVT); });
  return loading;
}
export function useContacts() {
  const [, bump] = useState(0);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(EVT, () => bump((n) => n + 1));
    if (!cache && !loading) reload();
    return () => sub.remove();
  }, []);
  const byNumber = new Map<string, Contact>();
  for (const c of cache?.contacts ?? []) for (const p of c.phones) { const d = digits(p.number); if (d && !byNumber.has(d)) byNumber.set(d, c); }
  return { ready: !!cache, contacts: cache?.contacts ?? [], calls: cache?.calls ?? [], byNumber, reload };
}

/* ---------- Actions ---------- */

export function callNumber(number: string) {
  if (android) { try { Native!.call(number); return; } catch {} }
  Linking.openURL(`tel:${number.replace(/[^\d+]/g, '')}`).catch(() => {});
}
export const textNumber = (number: string) => Linking.openURL(`sms:${number.replace(/[^\d+]/g, '')}`).catch(() => {});
export function whatsApp(number: string) {
  let d = number.replace(/\D/g, '');
  if (d.length === 10) d = '91' + d; // Indian mobile without the country code
  Linking.openURL(`https://wa.me/${d}`).catch(() => {});
}
export const mail = (to: string) => Linking.openURL(`mailto:${to}`).catch(() => {});
export function openOnPhone(c: Contact, edit = false) { if (android) Native!.openContact(c.id, edit); }
export function addOnPhone(name = '', phone = '') { if (android) Native!.newContact(name, phone); }

export async function setStarred(c: Contact, on: boolean) {
  if (android) await Native!.setStarred(c.id, on);
  else cache = cache && { ...cache, contacts: cache.contacts.map((x) => (x.id === c.id ? { ...x, starred: on } : x)) };
  await reload();
}

// Each change first saves the contacts it touches as a .vcf file, so they can be put back.
export async function backup(list: Contact[]): Promise<string | undefined> {
  if (!android || !list.length) return undefined;
  return Native!.backupVcf(list.map((c) => c.lookup));
}
export async function remove(list: Contact[]) {
  const file = await backup(list);
  if (android) await Native!.deleteContacts(list.map((c) => c.id));
  else { const ids = new Set(list.map((c) => c.id)); cache = cache && { ...cache, contacts: cache.contacts.filter((c) => !ids.has(c.id)) }; }
  await reload();
  return file;
}
export async function rename(changes: { c: Contact; name: string }[]) {
  const file = await backup(changes.map((x) => x.c));
  if (android) await Native!.renameContacts(changes.map((x) => x.c.id), changes.map((x) => x.name));
  else { const m = new Map(changes.map((x) => [x.c.id, x.name])); cache = cache && { ...cache, contacts: cache.contacts.map((c) => (m.has(c.id) ? { ...c, name: m.get(c.id)! } : c)).sort((a, b) => a.name.localeCompare(b.name)) }; }
  await reload();
  return file;
}
export async function merge(list: Contact[]) {
  const file = await backup(list);
  if (android) await Native!.joinContacts(list.map((c) => c.id));
  else if (cache) {
    const [keep, ...rest] = list;
    const seen = new Set(keep.phones.map((p) => digits(p.number)));
    const phones = [...keep.phones, ...rest.flatMap((c) => c.phones).filter((p) => !seen.has(digits(p.number)) && seen.add(digits(p.number)))];
    const ids = new Set(rest.map((c) => c.id));
    cache = { ...cache, contacts: cache.contacts.filter((c) => !ids.has(c.id)).map((c) => (c.id === keep.id ? { ...c, phones, lookup: [keep.lookup, ...rest.map((r) => r.lookup)].join('.') } : c)) };
  }
  await reload();
  return file;
}

/* ---------- Helpers ---------- */

// A merged contact's lookup key joins the old ones with dots, so folders follow it.
export function keysOf(c: Contact) { return c.lookup.split('.'); }

// Groups of contacts that share a number or the exact same name.
export function duplicates(list: Contact[]): Contact[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => { while (parent.get(x) !== x) x = parent.get(x)!; return x; };
  list.forEach((c) => parent.set(c.id, c.id));
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  const by = new Map<string, string>();
  for (const c of list) {
    const keys = [...c.phones.map((p) => 'n' + digits(p.number)).filter((k) => k.length > 6), c.name.trim() ? 'a' + c.name.trim().toLowerCase().replace(/\s+/g, ' ') : ''];
    for (const k of keys) { if (!k) continue; const o = by.get(k); if (o) join(c.id, o); else by.set(k, c.id); }
  }
  const groups = new Map<string, Contact[]>();
  for (const c of list) { const r = find(c.id); groups.set(r, [...(groups.get(r) ?? []), c]); }
  return [...groups.values()].filter((g) => g.length > 1);
}

export const titleCase = (s: string) => s.toLowerCase().split(/(\s+|-|')/).map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join('');

export function fmtDuration(sec: number) {
  if (!sec) return '';
  const m = Math.floor(sec / 60), s = sec % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

/* ---------- Sample data for the browser preview ---------- */

function sample(): Contact[] {
  const rows: [string, string, string?, boolean?][] = [
    ['Aai', '+91 98200 11111', undefined, true], ['Baba', '+91 98200 22222', undefined, true], ['Ravi Kumar', '+91 99300 33333', 'Infosys'],
    ['Priya Sharma', '+91 98111 44444', 'Infosys', true], ['Dr. Mehta Clinic', '022 2345 6789'], ['Sunil Plumber', '+91 90040 55555'],
    ['Neha', '+91 98765 66666'], ['neha s', '+91 98765 66666'], ['Kiran Electrician', '+91 90041 77777'], ['Amit Joshi', '+91 98330 88888', 'TCS'],
    ['Rahul (Office)', '+91 98330 99999', 'Infosys'], ['Swati Didi', '+91 98200 12121'], ['Milk Wala', '+91 90042 13131'], ['Deepak Bank RM', '+91 98200 14141', 'HDFC Bank'],
    ['Zoya Khan', '+91 98200 15151'], ['GRIEF TEST', '+91 98200 16161'], ['Vikram', '+91 98200 17171'], ['Anjali Mausi', '+91 98200 18181'],
  ];
  return rows.map(([name, number, company, starred], i) => ({ id: 's' + i, lookup: 'L' + i, name, starred: !!starred, phones: [{ number, label: 'Mobile' }], emails: company ? [`${name.split(' ')[0].toLowerCase()}@example.com`] : [], company }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
function sampleCalls(): Call[] {
  const now = Date.now(), h = 3600000;
  const c = (k: number, number: string, name: string, type: CallType, ago: number, duration: number): Call => ({ id: 'k' + k, number, name, type, date: now - ago, duration });
  return [
    c(1, '+91 98200 11111', 'Aai', 'in', 0.4 * h, 312), c(2, '+91 90040 55555', 'Sunil Plumber', 'missed', 2 * h, 0), c(3, '+91 98111 44444', 'Priya Sharma', 'out', 5 * h, 95),
    c(4, '+91 70000 00000', '', 'missed', 9 * h, 0), c(5, '+91 98330 99999', 'Rahul (Office)', 'in', 26 * h, 1260), c(6, '+91 98200 22222', 'Baba', 'out', 30 * h, 48),
    c(7, '+91 98765 66666', 'Neha', 'rejected', 50 * h, 0), c(8, '+91 98200 11111', 'Aai', 'out', 75 * h, 610),
  ];
}

/* ---------- FinTrack as the Phone app ---------- */

// The call screens need the phone's Phone-app role, which only the build that reads call history offers.
export const phoneAppOffered = android && canReadCalls && !!Native!.phoneApp;
export function phoneAppState() {
  if (!phoneAppOffered) return { supported: false, isDefault: false, canBlock: false };
  try { return Native!.phoneApp!(); } catch { return { supported: false, isDefault: false, canBlock: false }; }
}
export async function askPhoneApp() {
  if (!phoneAppOffered) return false;
  await PermissionsAndroid.requestMultiple([P.READ_PHONE_STATE, P.CALL_PHONE, P.READ_CONTACTS, P.READ_CALL_LOG, ...(Number(Platform.Version) >= 33 ? [P.POST_NOTIFICATIONS] : [])]).catch(() => null);
  return Native!.askPhoneApp!();
}
export const openDefaultApps = () => { if (android) Native!.openDefaultApps?.(); };
export const sims = (): Sim[] => { try { return android ? Native!.sims?.() ?? [] : []; } catch { return []; } };
export function placeCall(number: string, sim?: string) {
  const n = number.replace(/[^\d+*#]/g, '');
  if (!n) return;
  if (android && Native!.placeCall && Native!.placeCall(n, sim ?? null)) return;
  callNumber(n);
}
export const blockNumber = (n: string) => (android ? !!Native!.blockNumber?.(n) : false);
export const unblockNumber = (n: string) => (android ? !!Native!.unblockNumber?.(n) : false);
export const blockedNumbers = async () => (android ? (await Native!.blockedNumbers?.().catch(() => [])) ?? [] : ['+91 70000 00000']);
export function setCallerInfo(data: unknown) { if (android) { try { Native!.setCallerInfo?.(JSON.stringify(data)); } catch {} } }
export function takePending(): { screen: string; number: string } | null {
  if (!android) return null;
  try { const v = Native!.takePending?.(); return v ? JSON.parse(v) : null; } catch { return null; }
}
// Notes typed on the call-ended screen, waiting to be added to the person.
export function takeCallNotes(): { number: string; text: string; at: number }[] {
  if (!android) return [];
  try { const v = Native!.takeCallNotes?.(); return v ? JSON.parse(v) : []; } catch { return []; }
}

// Dial-pad search: digits typed match a number, or a name through the letters on the keys.
const KEYS: Record<string, string> = { a: '2', b: '2', c: '2', d: '3', e: '3', f: '3', g: '4', h: '4', i: '4', j: '5', k: '5', l: '5', m: '6', n: '6', o: '6', p: '7', q: '7', r: '7', s: '7', t: '8', u: '8', v: '8', w: '9', x: '9', y: '9', z: '9' };
const t9 = (w: string) => w.toLowerCase().split('').map((ch) => KEYS[ch] ?? (/[0-9]/.test(ch) ? ch : '')).join('');
export function dialMatches(list: Contact[], typed: string, max = 4) {
  const q = typed.replace(/\D/g, '');
  if (!q) return [];
  const out: { c: Contact; number: string; how: 'name' | 'number' }[] = [];
  for (const c of list) {
    const words = c.name.split(/\s+/).filter(Boolean);
    const byName = q.length >= 2 && (words.some((w) => t9(w).startsWith(q)) || t9(c.name.replace(/\s+/g, '')).startsWith(q));
    const p = c.phones.find((x) => x.number.replace(/\D/g, '').includes(q));
    if (p || (byName && c.phones[0])) out.push({ c, number: (p ?? c.phones[0]).number, how: p && !byName ? 'number' : 'name' });
  }
  return out.sort((a, b) => (a.how === b.how ? Number(b.c.starred) - Number(a.c.starred) : a.how === 'name' ? -1 : 1)).slice(0, max);
}
