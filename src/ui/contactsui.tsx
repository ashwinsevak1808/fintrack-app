import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  Briefcase, Building2, Car, Check, ChevronRight, Dumbbell, Folder, GraduationCap, Heart, HeartPulse, House, Landmark, LifeBuoy, Lock, Phone, Plus, ShoppingBag, Sparkles, Star, Swords, Trash2, Users, UtensilsCrossed, Wrench, Plane,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ContactFolder } from '../types';
import { C, F, NAVY } from '../theme';
import { Account, Contact, FolderNode, GOOGLE, cleanName, cleanPath, deleteLabel, flatFolders, folderTree, keysOf, labelsOf, renameLabel, setLabel, useContacts } from '../lib/contacts';
import { useStore } from '../store';
import { Button, Choice, Divider, Field, IconCircle, Sheet, T, tap } from './kit';

export const FOLDER_ICONS: [string, LucideIcon, string][] = [
  ['family', Users, 'Family'], ['work', Briefcase, 'Work'], ['needs', Wrench, 'Needs'], ['friends', Heart, 'Friends'],
  ['health', HeartPulse, 'Doctors'], ['bank', Landmark, 'Banks'], ['home', House, 'Home'], ['study', GraduationCap, 'Study'],
  ['food', UtensilsCrossed, 'Food'], ['shop', ShoppingBag, 'Shops'], ['car', Car, 'Vehicle'], ['travel', Plane, 'Travel'],
  ['gym', Dumbbell, 'Fitness'], ['star', Star, 'Important'], ['other', Sparkles, 'Other'],
];
export const folderIcon = (k: string): LucideIcon => FOLDER_ICONS.find(([x]) => x === k)?.[1] ?? Users;

// FinTrack's own folders from older builds (kept so they can be copied to Google labels).
export function useFolders() {
  const s = useStore();
  const folders = s.folders ?? [];
  const people = s.people ?? {};
  const of = (c: Contact) => {
    const ids = new Set<string>();
    for (const k of keysOf(c)) people[k]?.folders.forEach((f) => ids.add(f));
    if (people[c.lookup]) people[c.lookup].folders.forEach((f) => ids.add(f));
    return folders.filter((f) => ids.has(f.id));
  };
  const noteOf = (c: Contact) => people[c.lookup]?.note ?? keysOf(c).map((k) => people[k]?.note).find(Boolean);
  const infoOf = (c: Contact) => {
    const ms = [people[c.lookup], ...keysOf(c).map((k) => people[k])].filter(Boolean);
    return { relation: ms.map((m) => m!.relation).find(Boolean), role: ms.map((m) => m!.role).find(Boolean) };
  };
  return { folders, of, noteOf, infoOf };
}

// Folders are the phone's Google labels: "Work / Idealake" is the folder Idealake inside Work.
export function useLabels(contacts: Contact[]) {
  const { groups } = useContacts();
  const tree = useMemo(() => folderTree(contacts, groups), [contacts, groups]);
  const flat = useMemo(() => flatFolders(tree), [tree]);
  const of = (c: Contact) => labelsOf(c, groups);
  return { tree, flat, of, groups };
}
// A folder's icon, from its own name or the folder it is in.
const NAMED: [RegExp, LucideIcon][] = [
  [/famil|relative|ghar/i, Users], [/work|office|job|client/i, Briefcase], [/educat|school|college|class|study|vidya|batch/i, GraduationCap],
  [/friend/i, Heart], [/gym|fitness|sport/i, Dumbbell], [/helpline|emergenc/i, LifeBuoy], [/clash|game/i, Swords], [/doctor|health|clinic/i, HeartPulse],
  [/bank|lic|insur|loan/i, Landmark], [/home|house|society|neighbour/i, House], [/shop|store/i, ShoppingBag], [/general|other|misc/i, Sparkles],
];
export function labelIcon(path: string): LucideIcon {
  const parts = path.split(' / ').reverse();
  for (const p of parts) for (const [re, I] of NAMED) if (re.test(p)) return I;
  return parts.length > 1 ? Building2 : Folder;
}
// Short label for an account, shown on this phone only.
export const accountLabel = (a: string) => a.includes('@') ? a.split('@')[0] : a === GOOGLE ? 'Google' : a || 'Phone';

// Initials on a soft navy circle, or the contact's photo.
export function ContactAvatar({ c, size = 44, name }: { c?: Contact; size?: number; name?: string }) {
  const n = (c?.name || name || '').trim();
  const parts = n.replace(/[()[\]{}.,_+@#&*"'/\\|-]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const initials = n ? (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? n).slice(0, 2)).toUpperCase() : '#';
  if (c?.photo) return <Image source={{ uri: c.photo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.mist }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#E3E8F6', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.36, color: C.navy, letterSpacing: 0.3 }}>{initials}</Text>
    </View>
  );
}

export function CallBtn({ onPress, size = 38, label = 'Call' }: { onPress: () => void; size?: number; label?: string }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}>
      <Phone size={size * 0.44} color={C.navy} strokeWidth={2.4} />
    </Pressable>
  );
}

// Small stack of overlapping faces, for folder cards.
export function FaceStack({ list, size = 26 }: { list: Contact[]; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {list.slice(0, 4).map((c, i) => (
        <View key={c.id} style={{ marginLeft: i ? -size * 0.32 : 0, borderRadius: size, borderWidth: 2, borderColor: C.surface }}>
          <ContactAvatar c={c} size={size} />
        </View>
      ))}
    </View>
  );
}

// A drawn folder: a back flap with a tab, paper sheets peeking out (with faces on them) and a front pocket.
const SHADES = [
  { back: '#16214F', front: [NAVY[600], NAVY[800]] },
  { back: '#1B2A63', front: [NAVY[500], NAVY[700]] },
  { back: '#10183B', front: ['#2E3F86', NAVY[900]] },
];
export const folderShade = (i: number) => SHADES[((i % SHADES.length) + SHADES.length) % SHADES.length];
const LIGHT = { back: NAVY[200], front: [NAVY[100], '#DCE2F2'] };

export function FolderArt({ w, h, shade = 0, light, people = [], children, id, pocket = 0.42, face = 24 }: {
  w: number; h: number; shade?: number; light?: boolean; people?: Contact[]; children?: React.ReactNode; id: string; pocket?: number; face?: number;
}) {
  const sh = light ? LIGHT : folderShade(shade);
  const r = Math.min(14, h * 0.12), th = Math.max(8, h * 0.1), tw = w * 0.4;
  const fy = h * pocket;
  const back = `M0 ${r} Q0 0 ${r} 0 L${tw - 10} 0 C${tw - 2} 0 ${tw} ${th} ${tw + 10} ${th} L${w - r} ${th} Q${w} ${th} ${w} ${th + r} L${w} ${h - r} Q${w} ${h} ${w - r} ${h} L${r} ${h} Q0 ${h} 0 ${h - r} Z`;
  const fr = r * 0.8;
  const front = `M0 ${fy + fr} Q0 ${fy} ${fr} ${fy} L${w - fr} ${fy} Q${w} ${fy} ${w} ${fy + fr} L${w} ${h - r} Q${w} ${h} ${w - r} ${h} L${r} ${h} Q0 ${h} 0 ${h - r} Z`;
  const gid = 'fg' + id.replace(/[^a-z0-9]/gi, '');
  const paperTop = th + Math.max(6, (fy - th) * 0.22);
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} style={{ position: 'absolute' }}><Path d={back} fill={sh.back} /></Svg>
      {/* paper sheets */}
      <View style={{ position: 'absolute', left: w * 0.1, right: w * 0.06, top: paperTop + 3, height: h - paperTop, borderRadius: 7, backgroundColor: light ? '#F5F7FC' : '#C9D1E8', transform: [{ rotate: '3deg' }] }} />
      <View style={{ position: 'absolute', left: w * 0.07, right: w * 0.09, top: paperTop, height: h - paperTop, borderRadius: 7, backgroundColor: '#FFFFFF', transform: [{ rotate: '-2deg' }], paddingHorizontal: 8, paddingTop: 6 }}>
        {people.length > 0 && fy - paperTop > 26 && <FaceStack list={people} size={Math.min(face, fy - paperTop - 10)} />}
        {people.length === 0 && fy - paperTop > 22 && <View style={{ gap: 4, paddingTop: 2 }}><View style={{ width: '55%', height: 4, borderRadius: 2, backgroundColor: NAVY[100] }} /><View style={{ width: '35%', height: 4, borderRadius: 2, backgroundColor: NAVY[100] }} /></View>}
      </View>
      <Svg width={w} height={h} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={sh.front[0]} />
            <Stop offset="1" stopColor={sh.front[1]} />
          </LinearGradient>
        </Defs>
        <Path d={front} fill={`url(#${gid})`} />
        <Path d={`M${fr} ${fy + 0.75} L${w - fr} ${fy + 0.75}`} stroke={light ? '#FFFFFF' : 'rgba(255,255,255,0.22)'} strokeWidth={1.5} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: fy, bottom: 0 }}>{children}</View>
    </View>
  );
}

// Folder tile for the Folders grid. Counts include everyone in the folders inside it.
export function FolderTile({ f, index, width, onPress }: { f: FolderNode; index: number; width: number; onPress: () => void }) {
  const Icon = labelIcon(f.path);
  const h = Math.round(width * 1.04);
  const people = f.all;
  const sub = f.children.length ? `${f.children.length} ${f.children.length === 1 ? 'folder' : 'folders'} inside` : people.length ? people.slice(0, 2).map((c) => c.name.split(' ')[0]).join(', ') + (people.length > 2 ? ` +${people.length - 2}` : '') : 'Empty';
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={`${f.name}, ${people.length}`} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <FolderArt w={width} h={h} shade={index} people={people} id={f.path} pocket={0.43} face={28}>
        <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={16} color="#fff" strokeWidth={2.3} />
            </View>
            <Text style={{ fontFamily: F.bold, fontSize: 22, color: '#fff', letterSpacing: -0.5 }}>{people.length}</Text>
          </View>
          <View>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15.5, color: '#fff', letterSpacing: -0.2 }}>{f.name}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 11.5, color: 'rgba(255,255,255,0.68)', marginTop: 1 }}>{sub}</Text>
          </View>
        </View>
      </FolderArt>
    </Pressable>
  );
}

export function NewFolderTile({ width, onPress }: { width: number; onPress: () => void }) {
  const h = Math.round(width * 1.04);
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel="New folder" style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <FolderArt w={width} h={h} light id="newfolder" pocket={0.43}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Plus size={18} color="#fff" strokeWidth={2.8} /></View>
          <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: C.navy }}>New folder</Text>
        </View>
      </FolderArt>
    </Pressable>
  );
}

// Small folder used as a filter on the People list.
export function MiniFolder({ label, count, on, Icon, onPress, id, shade = 0 }: { label: string; count?: number; on: boolean; Icon: LucideIcon; onPress: () => void; id: string; shade?: number }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={count === undefined ? label : `${label} ${count}`} accessibilityState={{ selected: on }} style={({ pressed }) => ({ alignItems: 'center', gap: 5, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <FolderArt w={74} h={56} light={!on} shade={shade} id={'m' + id} pocket={0.36}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 }}>
          <Icon size={14} color={on ? '#fff' : C.navy} strokeWidth={2.4} />
          {count !== undefined && <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? '#fff' : C.navy }}>{count}</Text>}
        </View>
      </FolderArt>
      <Text numberOfLines={1} style={{ maxWidth: 78, fontFamily: on ? F.bold : F.semi, fontSize: 11.5, color: on ? C.ink : C.ink2 }}>{label}</Text>
    </Pressable>
  );
}

// New folder, or rename / delete one. A folder can go inside another: "Work / Idealake".
export function LabelSheet({ open, path, parent, onClose, onDone }: { open: boolean; path?: string; parent?: string; onClose: () => void; onDone?: (path: string | null) => void }) {
  const { contacts } = useContacts();
  const { flat } = useLabels(contacts);
  const [name, setName] = useState('');
  const [inside, setInside] = useState('');
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    const parts = (path ?? '').split(' / ');
    setName(path ? parts[parts.length - 1] : ''); setInside(path ? parts.slice(0, -1).join(' / ') : parent ?? ''); setAsk(false); setErr('');
  }, [open, path, parent]);
  const target = cleanPath([inside, name].filter(Boolean).join(' / '));
  const node = path ? flat.find((f) => f.path === path) : undefined;
  const tops = flat.filter((f) => f.path !== path && !(path && f.path.startsWith(path + ' / ')) && f.depth < 2);
  const run = async (fn: () => Promise<unknown>, after: string | null) => {
    try { await fn(); onDone?.(after); onClose(); } catch (e: any) { setErr(e?.message ?? 'Could not change the folder.'); }
  };
  return (
    <Sheet visible={open} onClose={onClose} title={path ? 'Edit folder' : 'New folder'} sub="Saved as a label in your Google account"
      footer={ask ? (
        <View style={{ gap: 10 }}>
          <T v="label">Delete “{path}”{node?.children.length ? ' and the folders inside it' : ''}? The people stay in your contacts; only the label goes.</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Keep" kind="tonal" size="md" style={{ flex: 1 }} onPress={() => setAsk(false)} />
            <Button title="Delete folder" size="md" color={C.down} style={{ flex: 1 }} onPress={() => run(() => deleteLabel(path!), null)} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {path && node?.real !== false && <Button title="Delete" kind="danger" Icon={Trash2} style={{ flex: 1 }} onPress={() => setAsk(true)} />}
          <Button title="Save" disabled={!name.trim() || target === path} style={{ flex: 2 }}
            onPress={() => run(() => (path ? renameLabel(path, target) : setLabel([], target, true)), target)} />
        </View>
      )}>
      <View style={{ gap: 16 }}>
        <Field label="Folder name" value={name} onChangeText={(v) => setName(v.replace(/\//g, ''))} placeholder="Idealake, Clash of Clans, Helplines…" maxLength={32} />
        <View style={{ gap: 8 }}>
          <T v="caption">Inside</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[{ path: '', name: 'Nothing (top level)' }, ...tops].map((f) => {
              const on = inside === f.path;
              const I = f.path ? labelIcon(f.path) : Folder;
              return (
                <Pressable key={f.path || 'top'} onPress={() => { tap(); setInside(f.path); }} accessibilityState={{ selected: on }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 9, backgroundColor: on ? C.navy : C.mist }}>
                  <I size={13} color={on ? '#fff' : C.navy} strokeWidth={2.4} />
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: on ? '#fff' : C.ink }}>{f.path ? f.path.replace(/ \/ /g, ' › ') : f.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {target ? <T v="caption">Saved as “{target}”</T> : null}
        {err ? <T v="label" style={{ color: C.down }}>{err}</T> : null}
      </View>
    </Sheet>
  );
}

// Add the chosen contacts to folders, or take them out. Written to your Google account.
export function LabelPickSheet({ list, onClose, onNew, onDone }: { list: Contact[] | null; onClose: () => void; onNew: () => void; onDone?: (text: string) => void }) {
  const { contacts } = useContacts();
  const { flat, of } = useLabels(contacts);
  const [busy, setBusy] = useState('');
  const n = list?.length ?? 0;
  const mine = (list ?? []).filter((c) => c.mine);
  return (
    <Sheet visible={!!list} onClose={onClose} title={n === 1 ? `Folders for ${list![0].name}` : `Folders for ${n} contacts`}
      sub={mine.length < n ? `${n - mine.length} only in a shared account: FinTrack leaves ${n - mine.length === 1 ? 'it' : 'them'} as ${n - mine.length === 1 ? 'it is' : 'they are'}` : 'Tap to add or take out'}>
      {flat.map((f, i) => {
        const inIt = list ? list.filter((c) => of(c).some((t) => t.toLowerCase() === f.path.toLowerCase())).length : 0;
        const all = n > 0 && inIt === n;
        return (
          <View key={f.path}>
            {i > 0 && <Divider inset={52 + f.depth * 18} />}
            <Pressable disabled={!!busy || !mine.length} onPress={async () => {
              tap(); setBusy(f.path);
              try { const r = await setLabel(mine, f.path, !all); if (r.skipped) onDone?.(`${r.skipped} skipped: not in your account.`); } catch (e: any) { onDone?.(e?.message ?? 'Could not change the folder.'); }
              setBusy('');
            }} accessibilityRole="checkbox" accessibilityState={{ checked: all }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: f.depth * 18, opacity: busy && busy !== f.path ? 0.5 : 1 }}>
              <IconCircle Icon={labelIcon(f.path)} size={f.depth ? 34 : 40} square bg={all ? C.navy : C.mist} color={all ? '#fff' : C.navy} />
              <View style={{ flex: 1 }}>
                <T v="title">{f.name}</T>
                {n > 1 && inIt > 0 && !all ? <T v="caption">{inIt} of {n} already in it</T> : f.depth === 0 && f.children.length ? <T v="caption">{f.children.length} inside</T> : null}
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: all ? C.navy : 'transparent', borderWidth: all ? 0 : 2, borderColor: '#B5BDD0' }}>
                {all && <Check size={14} color="#fff" strokeWidth={3} />}
              </View>
            </Pressable>
          </View>
        );
      })}
      {flat.length === 0 && <T v="label">No folders yet. Folders are your Google Contacts labels.</T>}
      <Button title="New folder" kind="tonal" size="md" Icon={Plus} style={{ marginTop: 12 }} onPress={onNew} />
    </Sheet>
  );
}

// Which Google account is yours. FinTrack only ever changes contacts there; others can be hidden.
export function AccountsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const { accounts, main } = useContacts();
  const hidden = s.contactPrefs?.hidden ?? [];
  const google = accounts.filter((a) => a.type === GOOGLE);
  const others = accounts.filter((a) => a.name !== main);
  return (
    <Sheet visible={open} onClose={onClose} title="Accounts" sub="Stays on this phone. Not in the Sheet backup.">
      <View style={{ gap: 18 }}>
        <View style={{ gap: 8 }}>
          <T v="title">Your Google account</T>
          <T v="caption">New contacts, edits, stars, folders, notes and deletes go only here.</T>
          {google.map((a) => <AccountRow key={a.name} a={a} on={a.name === main} onPress={() => s.setContactPrefs({ main: a.name, hidden: hidden.filter((h) => h !== a.name) })} />)}
          {google.length === 0 && <T v="label">No Google account has contacts on this phone.</T>}
        </View>
        {main && others.length > 0 && (
          <View style={{ gap: 8 }}>
            <T v="title">Other accounts</T>
            <T v="caption">Read only. FinTrack never changes or deletes their contacts. Tick to hide them in FinTrack too.</T>
            {others.map((a) => {
              const h = hidden.includes(a.name);
              return <AccountRow key={a.name + a.type} a={a} on={h} check lock onPress={() => s.setContactPrefs({ hidden: h ? hidden.filter((x) => x !== a.name) : [...hidden, a.name] })} />;
            })}
          </View>
        )}
      </View>
    </Sheet>
  );
}
function AccountRow({ a, on, onPress, check, lock }: { a: Account; on: boolean; onPress: () => void; check?: boolean; lock?: boolean }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole={check ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 12, borderRadius: 12, backgroundColor: !check && on ? '#EEF1FA' : C.mist }}>
      <IconCircle Icon={lock ? Lock : a.type === GOOGLE ? Users : Phone} size={36} square bg={C.surface} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{a.name || 'This phone'}</Text>
        <T v="caption">{a.count} contacts{a.type !== GOOGLE ? ` · ${a.type || 'phone'}` : ''}{check ? (on ? ' · hidden' : ' · read only') : ''}</T>
      </View>
      <View style={{ width: 22, height: 22, borderRadius: check ? 6 : 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.navy : 'transparent', borderWidth: on ? 0 : 2, borderColor: '#B5BDD0' }}>
        {on && <Check size={14} color="#fff" strokeWidth={3} />}
      </View>
    </Pressable>
  );
}

// Small "Shared · read only" tag for a contact with no copy in your account.
export function ReadOnlyTag() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 18, paddingHorizontal: 6, borderRadius: 5, backgroundColor: C.mist }}>
      <Lock size={9} color={C.ink3} strokeWidth={2.8} />
      <Text style={{ fontFamily: F.bold, fontSize: 9.5, color: C.ink3 }}>SHARED</Text>
    </View>
  );
}
export const SubIcon = ChevronRight;

type Mode = 'replace' | 'add' | 'remove' | 'tidy';
// Change many names at once, with a preview of every change before it's saved to the phone.
export function FixNamesSheet({ list, onClose, onApply }: { list: Contact[] | null; onClose: () => void; onApply: (changes: { c: Contact; name: string }[]) => void }) {
  const [mode, setMode] = useState<Mode>('replace');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [where, setWhere] = useState<'start' | 'end'>('end');
  useEffect(() => { if (list) { setA(''); setB(''); } }, [list]);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const changes = useMemo(() => (list ?? []).map((c) => {
    let n = c.name;
    if (mode === 'replace' && a) n = n.replace(new RegExp(esc(a), 'gi'), b);
    if (mode === 'remove' && a) n = n.replace(new RegExp(esc(a), 'gi'), '');
    if (mode === 'add' && a) n = where === 'start' ? `${a.trim()} ${n}` : `${n} ${a.trim()}`;
    if (mode === 'tidy') n = cleanName(n);
    n = n.replace(/\s{2,}/g, ' ').trim();
    return { c, name: n };
  }).filter((x) => x.name && x.name !== x.c.name), [list, mode, a, b, where]);
  return (
    <Sheet visible={!!list} onClose={onClose} title={`Fix names of ${list?.length ?? 0}`} sub="Saved in your Google account only, with first and last name. A backup file is made first."
      footer={<Button title={changes.length ? `Rename ${changes.length} ${changes.length === 1 ? 'contact' : 'contacts'}` : 'Nothing to change yet'} disabled={!changes.length} onPress={() => onApply(changes)} />}>
      <View style={{ gap: 14 }}>
        <Choice items={[['replace', 'Replace'], ['add', 'Add'], ['remove', 'Remove'], ['tidy', 'Tidy']]} value={mode} onChange={setMode} />
        {mode === 'replace' && <>
          <Field label="Find" value={a} onChangeText={setA} placeholder="e.g. Grief" caps="none" />
          <Field label="Replace with" value={b} onChangeText={setB} placeholder="Leave empty to delete it" caps="none" />
        </>}
        {mode === 'remove' && <Field label="Text to remove from every name" value={a} onChangeText={setA} placeholder="e.g. (Office)" caps="none" />}
        {mode === 'add' && <>
          <Field label="Text to add" value={a} onChangeText={setA} placeholder="e.g. Infosys" />
          <Choice items={[['start', 'Before the name'], ['end', 'After the name']]} value={where} onChange={setWhere} />
        </>}
        {mode === 'tidy' && <T v="label">Title Case, keeps short forms like ICICI, HR or RK in capitals, and takes out tags in brackets: “ravi_kumar (Idealake)” becomes “Ravi Kumar”. Put the company in Organization instead.</T>}
        {changes.length > 0 && (
          <View style={{ borderRadius: 12, backgroundColor: C.mist, padding: 12, gap: 8 }}>
            {changes.slice(0, 8).map(({ c, name }) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: C.ink3, textDecorationLine: 'line-through' }}>{c.name}</Text>
                <Text style={{ fontFamily: F.bold, color: C.ink3 }}>→</Text>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 13, color: C.ink }}>{name}</Text>
              </View>
            ))}
            {changes.length > 8 && <T v="caption">and {changes.length - 8} more</T>}
          </View>
        )}
      </View>
    </Sheet>
  );
}
