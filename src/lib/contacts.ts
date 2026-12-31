import { useEffect, useState } from 'react';
import { DeviceEventEmitter, Linking, PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

// Phone contacts and call history, read and changed on the phone only (modules/fin-reader).
// Contacts are kept the way Google Contacts keeps them: name parts, phones, organization and title,
// a custom relation, nickname, note, starred, and labels ("Work / Idealake" is a folder inside "Work").
// Changes are only ever written to the one Google account picked as "yours"; other accounts on the
// phone (for example one shared with family) are read, never changed.

export interface Phone { number: string; label: string; type?: number; custom?: string }
export interface Contact {
  id: string; lookup: string; name: string; starred: boolean; photo?: string; phones: Phone[]; emails: string[];
  given?: string; family?: string; company?: string; job?: string; relation?: string; nickname?: string; note?: string;
  groups: string[];        // label (group) ids
  accounts: string[];      // accounts that hold a copy
  mine: boolean;           // has a copy in your account, so FinTrack can change it
  updated?: number;        // when it was last saved (ms), for "Recently saved"
}
export interface Group { id: string; title: string; account: string; type: string }
export interface Account { name: string; type: string; count: number }
export type CallType = 'in' | 'out' | 'missed' | 'rejected' | 'blocked' | 'other';
export interface Call { id: string; number: string; name: string; type: CallType; date: number; duration: number }
type Done = { done: number; skipped: number };

const Native = requireOptionalNativeModule<{
  callLogDeclared?(): boolean;
  contacts(main: string): Promise<{ contacts: Contact[]; groups: Group[]; accounts: Account[] }>;
  callLog(limit: number): Promise<Call[]>;
  call(number: string): boolean;
  openContact(id: string, edit: boolean): void;
  newContact(name: string, phone: string): void;
  setMainAccount?(v: string): void;
  setStarred(id: string, starred: boolean, main: string): Promise<number>;
  saveContact(json: string, main: string): Promise<string>;
  appendNote(id: string, text: string, main: string): Promise<boolean>;
  setGroup(ids: string[], title: string, on: boolean, main: string): Promise<Done>;
  renameFolder(from: string, to: string, main: string): Promise<number>;
  deleteFolder(title: string, main: string): Promise<number>;
  backupVcf(lookups: string[]): Promise<string>;
  deleteContacts(ids: string[], main: string): Promise<Done>;
  renameContacts(ids: string[], names: string[], given: string[], family: string[], main: string): Promise<Done>;
  joinContacts(ids: string[]): Promise<number>;
  phoneApp?(): { supported: boolean; isDefault: boolean; canBlock: boolean; fullScreen?: boolean; notifications?: boolean };
  openFullScreenSettings?(): boolean;
  clearMissed?(): void;
  askPhoneApp?(): boolean;
  openDefaultApps?(): void;
  sims?(): Sim[];
  placeCall?(number: string, sim: string | null): boolean;
  videoCall?(number: string): boolean;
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

/* ---------- Your account ---------- */

// Which Google account is yours (FinTrack writes only there) and which accounts to hide.
// Set from the store (kept on this phone only, never in the Sheet backup).
const SAMPLE_ME = 'you@gmail.com';
const SAMPLE_SHARED = 'family@gmail.com';
let prefs: { main: string; hidden: string[] } = { main: android ? '' : SAMPLE_ME, hidden: [] };
export const mainAccount = () => prefs.main;
export function setAccountPrefs(main: string, hidden: string[]) {
  if (!android) main = main || SAMPLE_ME; // the browser preview acts as if the sample account were picked
  const changed = main !== prefs.main || hidden.join() !== prefs.hidden.join();
  prefs = { main, hidden };
  if (android) { try { Native!.setMainAccount?.(main); } catch {} }
  if (changed && (cache || loading)) reload();
}
const needMain = () => {
  if (android && !prefs.main) throw new Error('Pick your Google account first (Contacts › Accounts). FinTrack only changes contacts in that account.');
  return prefs.main;
};
export const GOOGLE = 'com.google';

/* ---------- Shared, cached list ---------- */

const EVT = 'fintrack:contacts';
let cache: { contacts: Contact[]; groups: Group[]; accounts: Account[]; calls: Call[]; at: number } | null = null;
let loading: Promise<void> | null = null;

async function fetchAll() {
  if (!android) { cache = cache ?? { ...sample(), calls: sampleCalls(), at: Date.now() }; return; }
  const r = await Native!.contacts(prefs.main);
  const calls = (await canSeeCalls()) ? await Native!.callLog(400).catch(() => []) : [];
  cache = { contacts: r.contacts, groups: r.groups, accounts: r.accounts, calls, at: Date.now() };
}
export function reload() {
  loading = fetchAll().catch(() => {}).finally(() => { loading = null; DeviceEventEmitter.emit(EVT); });
  return loading;
}
// Contacts only in a hidden account are left out everywhere in FinTrack.
const visible = (c: Contact) => !prefs.hidden.length || c.accounts.some((a) => !prefs.hidden.includes(a));
export function useContacts() {
  const [, bump] = useState(0);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(EVT, () => bump((n) => n + 1));
    if (!cache && !loading) reload();
    return () => sub.remove();
  }, []);
  const contacts = (cache?.contacts ?? []).filter(visible);
  const byNumber = new Map<string, Contact>();
  for (const c of contacts) for (const p of c.phones) { const d = digits(p.number); if (d && !byNumber.has(d)) byNumber.set(d, c); }
  const groups = (cache?.groups ?? []).filter((g) => !prefs.hidden.includes(g.account));
  return { ready: !!cache, contacts, calls: cache?.calls ?? [], groups, accounts: cache?.accounts ?? [], byNumber, reload, main: prefs.main, hidden: prefs.hidden };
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

const patch = (fn: (cs: Contact[]) => Contact[]) => { if (cache) cache = { ...cache, contacts: fn(cache.contacts) }; };

export async function setStarred(c: Contact, on: boolean) {
  if (android) { if (!(await Native!.setStarred(c.id, on, needMain()))) throw new Error(notMine(c)); }
  else patch((cs) => cs.map((x) => (x.id === c.id ? { ...x, starred: on } : x)));
  await reload();
}
export const notMine = (c: Contact) => `${c.name || 'This contact'} is only in ${c.accounts.join(', ') || 'another account'}. FinTrack never changes that account. Edit it in FinTrack to save your own copy first.`;

export interface Draft {
  id?: string; name: string; given?: string; family?: string; phones: { number: string; type: number; custom?: string }[];
  company?: string; job?: string; relation?: string; nickname?: string; note?: string; starred: boolean; groups: string[];
}
// Creates or updates the contact in your account. Returns its id.
export async function saveContact(d: Draft): Promise<string> {
  if (android) {
    const id = await Native!.saveContact(JSON.stringify(d), needMain());
    await reload();
    return id;
  }
  const c = cache;
  const ids = new Map((c?.groups ?? []).map((g) => [g.title.toLowerCase(), g.id]));
  const groups = [...(c?.groups ?? [])];
  const gids = d.groups.map((t) => { const k = t.toLowerCase(); if (!ids.has(k)) { const g = { id: 'g' + (groups.length + 1) + Date.now(), title: t, account: SAMPLE_ME, type: GOOGLE }; groups.push(g); ids.set(k, g.id); } return ids.get(k)!; });
  const id = d.id ?? 's' + Date.now();
  const old = c?.contacts.find((x) => x.id === id);
  const next: Contact = {
    ...(old ?? { lookup: 'L' + id, emails: [], accounts: [SAMPLE_ME], mine: true }), id, name: d.name, given: d.given, family: d.family, starred: d.starred,
    phones: d.phones.map((p) => ({ ...p, label: PHONE_TYPES.find(([t]) => t === p.type)?.[1] ?? 'Phone' })), company: d.company, job: d.job, relation: d.relation,
    nickname: d.nickname, note: d.note, groups: gids, mine: true, accounts: [...new Set([...(old?.accounts ?? []), SAMPLE_ME])],
  } as Contact;
  if (c) cache = { ...c, groups, contacts: [...c.contacts.filter((x) => x.id !== id), next].sort((a, b) => a.name.localeCompare(b.name)) };
  await reload();
  return id;
}
export async function appendNote(c: Contact, text: string) {
  if (android) return Native!.appendNote(c.id, text, needMain());
  patch((cs) => cs.map((x) => (x.id === c.id ? { ...x, note: [x.note, text].filter(Boolean).join('\n') } : x)));
  return true;
}

// Puts people in a folder (label), or takes them out. Makes the label if needed.
export async function setLabel(list: Contact[], title: string, on: boolean): Promise<Done> {
  let r: Done;
  if (android) r = await Native!.setGroup(list.map((c) => c.id), cleanPath(title), on, needMain());
  else {
    const t = cleanPath(title);
    let g = cache?.groups.find((x) => x.title.toLowerCase() === t.toLowerCase());
    if (!g && on && cache) { g = { id: 'g' + Date.now(), title: t, account: SAMPLE_ME, type: GOOGLE }; cache = { ...cache, groups: [...cache.groups, g] }; }
    const ids = new Set(list.map((c) => c.id));
    if (g) patch((cs) => cs.map((c) => (ids.has(c.id) ? { ...c, groups: on ? [...new Set([...c.groups, g!.id])] : c.groups.filter((x) => x !== g!.id) } : c)));
    r = { done: list.length, skipped: 0 };
  }
  await reload();
  return r;
}
export async function renameLabel(from: string, to: string) {
  if (android) await Native!.renameFolder(from, cleanPath(to), needMain());
  else if (cache) { const t = cleanPath(to); cache = { ...cache, groups: cache.groups.map((g) => (g.title === from || g.title.startsWith(from + ' / ') ? { ...g, title: t + g.title.slice(from.length) } : g)) }; }
  await reload();
}
export async function deleteLabel(title: string) {
  if (android) await Native!.deleteFolder(title, needMain());
  else if (cache) {
    const gone = new Set(cache.groups.filter((g) => g.title === title || g.title.startsWith(title + ' / ')).map((g) => g.id));
    cache = { ...cache, groups: cache.groups.filter((g) => !gone.has(g.id)), contacts: cache.contacts.map((c) => ({ ...c, groups: c.groups.filter((x) => !gone.has(x)) })) };
  }
  await reload();
}

// Each change first saves the contacts it touches as a .vcf file, so they can be put back.
export async function backup(list: Contact[]): Promise<string | undefined> {
  if (!android || !list.length) return undefined;
  return Native!.backupVcf(list.map((c) => c.lookup));
}
// Deletes your account's copy. Copies in other accounts stay; those are counted as skipped.
export async function remove(list: Contact[]): Promise<{ file?: string } & Done> {
  const main = needMain();
  const file = await backup(list);
  let r: Done = { done: list.length, skipped: 0 };
  if (android) r = await Native!.deleteContacts(list.map((c) => c.id), main);
  else { const ids = new Set(list.map((c) => c.id)); patch((cs) => cs.filter((c) => !ids.has(c.id))); }
  await reload();
  return { file, ...r };
}
export async function rename(changes: { c: Contact; name: string }[]): Promise<{ file?: string } & Done> {
  const main = needMain();
  const file = await backup(changes.map((x) => x.c));
  const parts = changes.map((x) => splitName(x.name));
  let r: Done = { done: changes.length, skipped: 0 };
  if (android) r = await Native!.renameContacts(changes.map((x) => x.c.id), changes.map((x) => x.name), parts.map((p) => p.given), parts.map((p) => p.family), main);
  else { const m = new Map(changes.map((x, i) => [x.c.id, { name: x.name, ...parts[i] }])); patch((cs) => cs.map((c) => (m.has(c.id) ? { ...c, ...m.get(c.id)! } : c)).sort((a, b) => a.name.localeCompare(b.name))); }
  await reload();
  return { file, ...r };
}
// Links contacts on this phone (the phone's own Merge). Nothing in any account is changed.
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

// Words kept in capitals when names are tidied.
const ACRONYMS = new Set(['CSC', 'EEA', 'ICICI', 'HR', 'UK', 'US', 'RK', 'VI', 'LIC', 'HOD', 'BPO', 'IT', 'USW', 'TGL', 'HDFC', 'SBI', 'TCS', 'CEO', 'RM', 'PG', 'IIT', 'NRI', 'II', 'III']);
const PREFIX = /^(dr|sir|mr|mrs|ms|smt|shri|prof|adv|er)\.?$/i;
// "ravi  KUMAR icici" → "Ravi Kumar ICICI". Short all-caps words (RK, VI) stay as they are,
// unless the whole name was typed in capitals.
export function titleCase(s: string) {
  const raw = s.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const allCaps = raw === raw.toUpperCase() && /[A-Z]{4,}/.test(raw.replace(/\s/g, ''));
  return raw.split(/(\s+|-|'|\/|\.)/).map((w) => {
    if (!w || !/[a-z]/i.test(w)) return w;
    const up = w.toUpperCase();
    if (ACRONYMS.has(up)) return up;
    if (!allCaps && w === up && w.length <= 3 && w.length >= 2) return w;
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join('').replace(/\b(Dr|Mr|Mrs|Ms|Prof|Smt|Adv)(?=\s)/g, '$1.').replace(/\.\./g, '.');
}
// Tidy a display name: Title Case, and tags in brackets taken out ("Rohan (Idealake)" → "Rohan").
export const cleanName = (s: string) => titleCase(s.replace(/[([{][^)\]}]*[)\]}]/g, ' '));
// First and last name for the phone's name fields. "Dr. Ramesh Patil" → "Dr. Ramesh" + "Patil".
export function splitName(name: string): { given: string; family: string } {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return { given: w[0] ?? '', family: '' };
  if (w.length === 2 && PREFIX.test(w[0])) return { given: w.join(' '), family: '' };
  return { given: w.slice(0, -1).join(' '), family: w[w.length - 1] };
}
export const cleanPath = (t: string) => t.split('/').map((x) => titleCase(x.trim())).filter(Boolean).join(' / ');
export const PHONE_TYPES: [number, string][] = [[2, 'Mobile'], [1, 'Home'], [3, 'Work'], [7, 'Other']];
export const RELATIONS = ['Father', 'Mother', 'Brother', 'Sister', 'Cousin', 'Uncle', 'Bade Papa', 'Badi Mummy', 'Mama', 'Mami', 'Masi', 'Mashaji', 'Bua', 'Fufaji', 'Kaki', 'Nani', 'Neighbour', 'Doctor', 'Landlord'];

/* ---------- Folders (labels) ---------- */

export interface FolderNode {
  path: string; name: string; depth: number; children: FolderNode[];
  direct: Contact[];   // in this label itself
  all: Contact[];      // with everyone in the folders inside it
  real: boolean;       // a label that exists (parents like "Work" may only exist through their children)
}
// Labels of a contact, as titles ("Work / Idealake").
export function labelsOf(c: Contact, groups: Group[]) {
  const by = new Map(groups.map((g) => [g.id, g.title]));
  return [...new Set(c.groups.map((g) => by.get(g)).filter((t): t is string => !!t))].sort();
}
// "Work / Idealake", "Work / Neemo", "Family" → Work (Idealake, Neemo), Family. Same titles in two accounts are one folder.
export function folderTree(contacts: Contact[], groups: Group[]): FolderNode[] {
  const nodes = new Map<string, FolderNode>();
  const node = (path: string, real: boolean): FolderNode => {
    let n = nodes.get(path.toLowerCase());
    if (!n) {
      const parts = path.split(' / ');
      n = { path, name: parts[parts.length - 1], depth: parts.length - 1, children: [], direct: [], all: [], real };
      nodes.set(path.toLowerCase(), n);
      if (parts.length > 1) node(parts.slice(0, -1).join(' / '), false).children.push(n);
    } else if (real) n.real = true;
    return n;
  };
  const byId = new Map<string, FolderNode>();
  for (const g of groups) byId.set(g.id, node(g.title.split('/').map((x) => x.trim()).filter(Boolean).join(' / '), true));
  for (const c of contacts) {
    const seen = new Set<FolderNode>();
    for (const id of c.groups) { const n = byId.get(id); if (n && !seen.has(n)) { seen.add(n); n.direct.push(c); } }
  }
  const roll = (n: FolderNode): Contact[] => {
    const m = new Map(n.direct.map((c) => [c.id, c]));
    n.children.sort((a, b) => a.name.localeCompare(b.name));
    for (const ch of n.children) for (const c of roll(ch)) m.set(c.id, c);
    n.all = [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
    return n.all;
  };
  const tops = [...nodes.values()].filter((n) => n.depth === 0);
  tops.forEach(roll);
  const rank = (n: FolderNode) => { const i = TOP_ORDER.indexOf(n.name.toLowerCase()); return i < 0 ? 50 : i; };
  return tops.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
export const TOP_ORDER = ['family', 'work', 'education', 'friends', 'gym', 'general'];
export function findFolder(tree: FolderNode[], path: string): FolderNode | undefined {
  for (const n of tree) { if (n.path.toLowerCase() === path.toLowerCase()) return n; const f = findFolder(n.children, path); if (f) return f; }
  return undefined;
}
export const flatFolders = (tree: FolderNode[]): FolderNode[] => tree.flatMap((n) => [n, ...flatFolders(n.children)]);

// Search across everything a contact holds.
export function matches(c: Contact, q: string, labels: string[]) {
  const ql = q.trim().toLowerCase();
  if (!ql) return true;
  const qd = q.replace(/\D/g, '');
  if (qd.length >= 3 && qd.length === q.replace(/[\s+()-]/g, '').length) return c.phones.some((p) => p.number.replace(/\D/g, '').slice(-10).includes(qd.slice(-10)));
  const hay = [c.name, c.nickname, c.company, c.job, c.relation, c.note, ...labels].filter(Boolean).join('\n').toLowerCase();
  return ql.split(/\s+/).every((w) => hay.includes(w));
}

export function fmtDuration(sec: number) {
  if (!sec) return '';
  const m = Math.floor(sec / 60), s = sec % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

/* ---------- Sample data for the browser preview ---------- */

function sample(): { contacts: Contact[]; groups: Group[]; accounts: Account[] } {
  const titles = ['Family', 'Work / Idealake', 'Work / ICICI Lombard', 'Work / Softtunners', 'Education / Chandrabhan Sharma', 'Education / EEA', 'Friends', 'Friends / Clash of Clans', 'General', 'General / Helplines', 'Gym'];
  const groups: Group[] = titles.map((title, i) => ({ id: 'g' + i, title, account: SAMPLE_ME, type: GOOGLE }));
  groups.push({ id: 'gs', title: 'Family', account: SAMPLE_SHARED, type: GOOGLE });
  const g = (t: string) => 'g' + titles.indexOf(t);
  type Row = [string, string, Partial<Contact>?];
  const rows: Row[] = [
    ['Aai', '+91 98200 11111', { relation: 'Mother', starred: true, groups: [g('Family'), 'gs'], accounts: [SAMPLE_ME, SAMPLE_SHARED] }],
    ['Baba', '+91 98200 22222', { relation: 'Father', starred: true, groups: [g('Family')], note: 'Father\u2019s LIC guy is Mr. Shah' }],
    ['Rohan Mehta', '+91 98765 66666', { relation: 'Brother-in-law', company: 'Idealake', job: 'Designer', groups: [g('Family'), g('Work / Idealake')], nickname: 'Ronu', note: 'Nandli Sagora' }],
    ['Archil Chaturvedi', '+91 99300 33333', { nickname: 'Archu', company: 'Idealake', job: 'React Developer', groups: [g('Work / Idealake'), g('Friends')], starred: true, note: 'Baroda' }],
    ['Priya Sharma', '+91 98111 44444', { company: 'ICICI Lombard', job: 'Relationship Manager', groups: [g('Work / ICICI Lombard')] }],
    ['Dr. Ramesh Patil', '+91 98200 12121', { relation: 'Doctor / Landlord', note: 'Room rent owner in Mumbai', groups: [g('General')] }],
    ['Sunil Yadav', '+91 90040 55555', { company: 'Softtunners', job: 'Client', groups: [g('Work / Softtunners')] }],
    ['Kavita Joshi', '+91 98330 88888', { company: 'Chandrabhan Sharma College', job: 'HOD Computer Science', groups: [g('Education / Chandrabhan Sharma')], note: '2024 batch' }],
    ['Vikram Singh', '+91 98200 17171', { relation: 'Cousin / Neighbour', groups: [g('Family'), g('Friends / Clash of Clans')], note: 'Clash of Clans player' }],
    ['Anjali Masi', '+91 98200 18181', { relation: 'Masi', groups: [g('Family')], note: 'Rajasthan', accounts: [SAMPLE_SHARED], mine: false }],
    ['Deepak Verma', '+91 98200 14141', { company: 'USW Gym', job: 'Trainer', groups: [g('Gym')] }],
    ['Raju', '+91 90042 13131', { job: 'Dudhwala', groups: [g('General')] }],
    ['Den Cable', '+91 90041 77777', { company: 'Den Cable', job: 'Cable Operator', groups: [g('General / Helplines')] }],
    ['Neha Kulkarni', '+91 98765 60000', { company: 'EEA', job: 'Teacher', groups: [g('Education / EEA')] }],
    ['GRIEF TEST (Office)', '+91 98200 16161'],
    ['zoya khan', '+91 98200 15151', { groups: [g('Friends')] }],
  ];
  const contacts = rows.map(([name, number, x], i) => ({
    id: 's' + i, lookup: 'L' + i, name, starred: false, updated: Date.now() - i * 26 * 3600000, phones: [{ number, label: 'Mobile', type: 2 }], emails: [], groups: [], accounts: [SAMPLE_ME], mine: true,
    ...splitName(name), ...x,
  } as Contact)).sort((a, b) => a.name.localeCompare(b.name));
  return { contacts, groups, accounts: [{ name: SAMPLE_ME, type: GOOGLE, count: 15 }, { name: SAMPLE_SHARED, type: GOOGLE, count: 2 }] };
}
function sampleCalls(): Call[] {
  const now = Date.now(), h = 3600000;
  const c = (k: number, number: string, name: string, type: CallType, ago: number, duration: number): Call => ({ id: 'k' + k, number, name, type, date: now - ago, duration });
  return [
    c(1, '+91 98200 11111', 'Aai', 'in', 0.4 * h, 312), c(2, '+91 90040 55555', 'Sunil Yadav', 'missed', 2 * h, 0), c(3, '+91 98111 44444', 'Priya Sharma', 'out', 5 * h, 95),
    c(4, '+91 70000 00000', '', 'missed', 9 * h, 0), c(5, '+91 99300 33333', 'Archil Chaturvedi', 'in', 26 * h, 1260), c(6, '+91 98200 22222', 'Baba', 'out', 30 * h, 48),
    c(7, '+91 98765 66666', 'Rohan Mehta', 'rejected', 50 * h, 0), c(8, '+91 98200 11111', 'Aai', 'out', 75 * h, 610),
    // A month of everyday calls so Recents and Insights have something to show.
    ...Array.from({ length: 70 }, (_, i) => {
      const who: [string, string][] = [['+91 98200 11111', 'Aai'], ['+91 98765 66666', 'Rohan Mehta'], ['+91 99300 33333', 'Archil Chaturvedi'], ['+91 98111 44444', 'Priya Sharma'], ['+91 98200 14141', 'Deepak Verma'], ['+91 98330 88888', 'Kavita Joshi'], ['+91 98200 17171', 'Vikram Singh']];
      const [n, nm] = who[(i * 7 + (i % 3)) % who.length];
      const t: CallType = i % 9 === 4 ? 'missed' : i % 2 ? 'in' : 'out';
      return c(100 + i, n, nm, t, (80 + i * 10.5 + (i % 5) * 3) * h, t === 'missed' ? 0 : 60 + ((i * 97) % 900));
    }),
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
// Android 14+: the switch that lets calls open full screen over the lock screen.
// Opening Recents clears FinTrack's missed-call notifications, as the phone's own dialer does.
export const clearMissed = () => { if (android) Native?.clearMissed?.(); };
export const openFullScreenSettings = () => { if (android) Native!.openFullScreenSettings?.(); };
export const sims = (): Sim[] => { try { return android ? Native!.sims?.() ?? [] : []; } catch { return []; } };
export function placeCall(number: string, sim?: string) {
  const n = number.replace(/[^\d+*#]/g, '');
  if (!n) return;
  if (android && Native!.placeCall && Native!.placeCall(n, sim ?? null)) return;
  callNumber(n);
}
// A video call through the phone (works where the network and phone allow it; otherwise a normal call).
export function videoCall(number: string) {
  const n = number.replace(/[^\d+]/g, '');
  if (android && Native!.videoCall?.(n)) return;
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
