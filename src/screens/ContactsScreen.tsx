import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Sharing from 'expo-sharing';
import {
  ArrowDownLeft, ArrowUpRight, Check, CheckCheck, Combine, FolderPlus, Pencil, PhoneMissed, PhoneOff, Plus, Search, ShieldCheck, Star, Trash2, UserRound, Users, X,
} from 'lucide-react-native';
import { C, F } from '../theme';
import { addDays, fmtDay, todayISO } from '../lib/format';
import {
  Call, Contact, addOnPhone, askPermissions, callNumber, canSeeCalls, digits, duplicates, fmtDuration, hasContactsPermission, isSample, merge, remove, rename, useContacts,
} from '../lib/contacts';
import { useStore } from '../store';
import { BackButton, Button, Card, Chip, Dialog, IconBtn, IconCircle, T, UnderlineTabs, inputStyle, tap, thud } from '../ui/kit';
import { ConfirmSheet } from '../ui/ds';
import { CallBtn, ContactAvatar, DEFAULT_FOLDERS, FaceStack, FixNamesSheet, FolderPickSheet, FolderSheet, folderIcon, newFolder, useFolders } from '../ui/contactsui';

type Tab = 'people' | 'recents' | 'folders';
const isoOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayTitle = (iso: string) => (iso === todayISO() ? 'Today' : iso === addDays(todayISO(), -1) ? 'Yesterday' : `${fmtDay(iso)}${iso.slice(0, 4) !== todayISO().slice(0, 4) ? ' ' + iso.slice(0, 4) : ''}`);
export const CALL_WORD: Record<Call['type'], string> = { in: 'Incoming', out: 'Outgoing', missed: 'Missed', rejected: 'Declined', blocked: 'Blocked', other: 'Call' };

export function ContactsScreen({ navigation, route }: any) {
  const s = useStore();
  const { ready, contacts, calls, byNumber, reload } = useContacts();
  const { folders, of } = useFolders();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [callsOn, setCallsOn] = useState(false);
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? 'people');
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState<string>('all');
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [callFilter, setCallFilter] = useState<'all' | 'missed' | 'in' | 'out'>('all');
  const [editFolder, setEditFolder] = useState<ReturnType<typeof newFolder> | null>(null);
  const [pick, setPick] = useState<Contact[] | null>(null);
  const [fix, setFix] = useState<Contact[] | null>(null);
  const [ask, setAsk] = useState<{ kind: 'delete' | 'merge'; list: Contact[] } | null>(null);
  const [done, setDone] = useState<{ text: string; file?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // First visit: Family, Company and Needs are ready to fill.
  useEffect(() => { if (s.ready && s.folders === undefined) DEFAULT_FOLDERS.forEach((f) => s.saveFolder(f)); }, [s.ready]);
  useEffect(() => { hasContactsPermission().then(setAllowed); canSeeCalls().then(setCallsOn); }, []);
  // Coming back from the phone's own contact editor: read the list again.
  useFocusEffect(useCallback(() => { if (allowed) reload(); return () => setSel(null); }, [allowed]));

  const allow = async () => {
    const r = await askPermissions();
    setAllowed(r === 'granted'); setBlocked(r === 'blocked');
    setCallsOn(await canSeeCalls());
    if (r === 'granted') reload();
  };

  const ql = q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  const match = (c: Contact) => !ql || c.name.toLowerCase().includes(ql) || (c.company ?? '').toLowerCase().includes(ql) || (qd.length >= 3 && c.phones.some((p) => p.number.replace(/\D/g, '').includes(qd)));
  const list = contacts.filter((c) => match(c) && (folder === 'all' || (folder === 'none' ? of(c).length === 0 : of(c).some((f) => f.id === folder))));
  const favs = contacts.filter((c) => c.starred);
  const dupes = useMemo(() => duplicates(contacts), [contacts]);
  const groups = useMemo(() => {
    const m = new Map<string, Contact[]>();
    for (const c of list) { const L = /^[a-z]/i.test(c.name) ? c.name[0].toUpperCase() : '#'; m.set(L, [...(m.get(L) ?? []), c]); }
    return [...m.entries()].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
  }, [list]);
  const selList = contacts.filter((c) => sel?.has(c.id));
  const toggle = (c: Contact) => setSel((cur) => { const n = new Set(cur ?? []); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; });
  const open = (c: Contact) => navigation.navigate('Contact', { id: c.id });

  const run = async (fn: () => Promise<string | undefined>, text: string) => {
    setBusy(true);
    try { const file = await fn(); thud(); setSel(null); setDone({ text, file }); }
    catch (e: any) { setDone({ text: e?.message?.includes('Permission') ? 'FinTrack is not allowed to change contacts. Allow “Contacts” for FinTrack in the phone settings.' : e?.message ?? 'Could not change the contacts.' }); }
    finally { setBusy(false); }
  };

  /* ---------- Pieces ---------- */

  const row = (c: Contact, i: number) => {
    const on = sel?.has(c.id);
    const fs = of(c);
    return (
      <Pressable key={c.id} onPress={() => { tap(); sel ? toggle(c) : open(c); }} onLongPress={() => { tap(); setSel(new Set([...(sel ?? []), c.id])); }} delayLongPress={300}
        accessibilityRole="button" accessibilityLabel={c.name}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: on ? '#EEF1FA' : pressed ? '#F6F7FB' : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: C.line })}>
        {sel ? (
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.navy : C.mist }}>
            {on ? <Check size={20} color="#fff" strokeWidth={3} /> : <ContactAvatar c={c} size={44} />}
          </View>
        ) : <ContactAvatar c={c} size={44} />}
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>{c.name || c.phones[0]?.number || 'No name'}</Text>
            {c.starred && <Star size={12} color={C.navy} fill={C.navy} />}
          </View>
          <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 12, color: C.ink3, marginTop: 1 }}>
            {[fs.map((f) => f.name).join(', '), c.company, !fs.length && !c.company ? c.phones[0]?.number : ''].filter(Boolean).join(' · ') || 'No number'}
          </Text>
        </View>
        {!sel && c.phones[0] && <CallBtn onPress={() => callNumber(c.phones[0].number)} label={`Call ${c.name}`} />}
      </Pressable>
    );
  };

  const header = (
    <View style={{ paddingHorizontal: 20 }}>
      {sel ? (
        <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBtn Icon={X} label="Cancel" onPress={() => setSel(null)} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{sel.size} selected</Text>
            <T v="caption">Tap contacts to pick them</T>
          </View>
          <IconBtn Icon={Trash2} label="Delete selected" onPress={() => sel.size && setAsk({ kind: 'delete', list: selList })} />
        </View>
      ) : (
        <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <BackButton onPress={() => navigation.goBack()} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 20, letterSpacing: -0.4, color: C.ink }}>Contacts</Text>
            <T v="caption" numberOfLines={1}>{ready ? `${contacts.length} people · ${folders.length} folders` : 'Reading your contacts…'}</T>
          </View>
          {!isSample && <IconBtn Icon={Plus} label="New contact" onPress={() => addOnPhone()} />}
        </View>
      )}
      {sel ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
          <Chip label={`Select all ${list.length}`} Icon={CheckCheck} onPress={() => setSel(new Set(list.map((c) => c.id)))} />
          {sel.size > 0 && <Chip label="Folder…" Icon={FolderPlus} onPress={() => setPick(selList)} />}
          {sel.size > 0 && <Chip label="Fix names" Icon={Pencil} onPress={() => setFix(selList)} />}
          {sel.size > 1 && <Chip label="Merge" Icon={Combine} onPress={() => setAsk({ kind: 'merge', list: selList })} />}
          {sel.size > 0 && <Chip label="Delete" Icon={Trash2} onPress={() => setAsk({ kind: 'delete', list: selList })} />}
        </ScrollView>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.surface }}>
            <Search size={17} color={C.ink3} strokeWidth={2.4} />
            <TextInput value={q} onChangeText={setQ} placeholder="Search name, number or company" placeholderTextColor="#A9B0C2" underlineColorAndroid="transparent" selectionColor={C.navy}
              style={[inputStyle, { flex: 1, minWidth: 0, fontSize: 15, paddingVertical: 0, height: 46 }]} />
            {q ? <Pressable accessibilityLabel="Clear" hitSlop={10} onPress={() => setQ('')}><X size={16} color={C.ink3} strokeWidth={2.6} /></Pressable> : null}
          </View>
          <UnderlineTabs style={{ marginTop: 10 }} value={tab} onChange={(t) => { setTab(t); setSel(null); }}
            items={[['people', 'People', contacts.length], ['recents', 'Recents'], ['folders', 'Folders', folders.length]]} />
        </>
      )}
    </View>
  );

  const peopleTop = (
    <View style={{ gap: 14, paddingTop: 12 }}>
      {isSample && (
        <View style={{ padding: 12, borderRadius: 10, backgroundColor: C.mist }}>
          <T v="caption" style={{ color: C.navy, fontFamily: F.semi }}>Preview with sample contacts. On your phone this shows your real contacts.</T>
        </View>
      )}
      {!q && favs.length > 0 && folder === 'all' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
          {favs.map((c) => (
            <Pressable key={c.id} onPress={() => { tap(); open(c); }} accessibilityRole="button" accessibilityLabel={c.name} style={{ width: 62, alignItems: 'center', gap: 6 }}>
              <View style={{ padding: 2, borderRadius: 32, borderWidth: 2, borderColor: C.navy }}><ContactAvatar c={c} size={52} /></View>
              <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink }}>{c.name.split(' ')[0]}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label={`All ${contacts.length}`} on={folder === 'all'} onPress={() => setFolder('all')} />
        {folders.map((f) => <Chip key={f.id} label={`${f.name} ${contacts.filter((c) => of(c).some((x) => x.id === f.id)).length}`} Icon={folderIcon(f.icon)} on={folder === f.id} onPress={() => setFolder(folder === f.id ? 'all' : f.id)} />)}
        <Chip label="No folder" on={folder === 'none'} onPress={() => setFolder(folder === 'none' ? 'all' : 'none')} />
      </ScrollView>
      {!q && folder === 'all' && dupes.length > 0 && (
        <Pressable onPress={() => { tap(); navigation.navigate('Duplicates'); }} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, backgroundColor: C.surface, opacity: pressed ? 0.8 : 1 })}>
          <IconCircle Icon={Combine} size={36} square />
          <View style={{ flex: 1 }}>
            <T v="title">{dupes.length} possible {dupes.length === 1 ? 'duplicate' : 'duplicates'}</T>
            <T v="caption">Same number or same name. Review and merge</T>
          </View>
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.navy }}>Review</Text>
        </Pressable>
      )}
      {list.length > 0 && <T v="caption">{sel ? `Tap to pick more${q ? ` · showing matches for “${q}”` : ''}` : 'Long-press a contact to pick many: move to a folder, fix names, merge or delete'}</T>}
    </View>
  );

  const people = (
    <FlatList data={groups} keyExtractor={([L]) => L} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled"
      ListHeaderComponent={peopleTop} initialNumToRender={6} windowSize={7}
      ListEmptyComponent={ready ? (
        <Card style={{ marginTop: 16, alignItems: 'center', gap: 6 }}>
          <IconCircle Icon={UserRound} size={48} />
          <T v="title">{q ? `No one matches “${q}”` : folder !== 'all' ? 'No one in this folder yet' : 'No contacts on this phone'}</T>
          {folder !== 'all' && folder !== 'none' && <Button title="Add people" size="sm" kind="tonal" onPress={() => navigation.navigate('ContactFolder', { id: folder })} />}
        </Card>
      ) : undefined}
      renderItem={({ item: [L, cs] }) => (
        <View style={{ marginTop: 14 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.navy, marginBottom: 6, marginLeft: 4 }}>{L}</Text>
          <View style={{ borderRadius: 14, backgroundColor: C.surface, overflow: 'hidden' }}>{cs.map(row)}</View>
        </View>
      )} />
  );

  const shown = calls.filter((c) => callFilter === 'all' || (callFilter === 'missed' ? c.type === 'missed' || c.type === 'rejected' : c.type === callFilter));
  const callDays = useMemo(() => {
    const m = new Map<string, Call[]>();
    for (const c of shown) { const k = isoOf(c.date); m.set(k, [...(m.get(k) ?? []), c]); }
    return [...m.entries()];
  }, [shown]);
  const recents = !callsOn ? (
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <Card style={{ gap: 10 }}>
        <IconCircle Icon={ShieldCheck} square />
        <T v="title">Recent calls need the full build</T>
        <T v="label">Android treats call history like SMS, so it is only in FinTrack-…-sms.apk (the one that reads bank SMS). Install that one over this app to see who called you; your data stays.</T>
      </Card>
    </ScrollView>
  ) : (
    <FlatList data={callDays} keyExtractor={([d]) => d} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
      ListHeaderComponent={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12 }}>
          {([['all', 'All'], ['missed', 'Missed'], ['in', 'Incoming'], ['out', 'Outgoing']] as const).map(([k, l]) => (
            <Chip key={k} label={`${l} ${k === 'all' ? calls.length : calls.filter((c) => (k === 'missed' ? c.type === 'missed' || c.type === 'rejected' : c.type === k)).length}`} on={callFilter === k} onPress={() => setCallFilter(k)} />
          ))}
        </ScrollView>
      }
      ListEmptyComponent={ready ? <Card style={{ marginTop: 16 }}><T v="label">No calls here.</T></Card> : undefined}
      renderItem={({ item: [d, cs] }) => (
        <View style={{ marginTop: 14 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.ink2, marginBottom: 6, marginLeft: 4 }}>{dayTitle(d)}</Text>
          <View style={{ borderRadius: 14, backgroundColor: C.surface, overflow: 'hidden' }}>
            {cs.map((k, i) => {
              const who = byNumber.get(digits(k.number));
              const missed = k.type === 'missed' || k.type === 'rejected';
              const Icon = missed ? PhoneMissed : k.type === 'blocked' ? PhoneOff : k.type === 'out' ? ArrowUpRight : ArrowDownLeft;
              return (
                <Pressable key={k.id} onPress={() => { tap(); who ? open(who) : navigation.navigate('Contact', { number: k.number }); }} accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: pressed ? '#F6F7FB' : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: C.line })}>
                  <ContactAvatar c={who} name={k.name || undefined} size={44} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: missed ? C.down : C.ink }}>{who?.name || k.name || k.number}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                      <Icon size={13} color={missed ? C.down : C.ink3} strokeWidth={2.4} />
                      <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 12, color: C.ink3 }}>{[CALL_WORD[k.type], timeOf(k.date), fmtDuration(k.duration)].filter(Boolean).join(' · ')}</Text>
                    </View>
                  </View>
                  <CallBtn onPress={() => callNumber(k.number)} label={`Call back ${who?.name || k.number}`} />
                </Pressable>
              );
            })}
          </View>
        </View>
      )} />
  );

  const folderView = (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 14, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
        {folders.map((f) => {
          const members = contacts.filter((c) => of(c).some((x) => x.id === f.id));
          const Icon = folderIcon(f.icon);
          return (
            <View key={f.id} style={{ width: '50%', padding: 6 }}>
              <Pressable onPress={() => { tap(); navigation.navigate('ContactFolder', { id: f.id }); }} accessibilityRole="button" accessibilityLabel={f.name}
                style={({ pressed }) => ({ height: 150, borderRadius: 16, padding: 14, backgroundColor: C.surface, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <IconCircle Icon={Icon} size={40} square bg={C.navy} color="#fff" />
                <View>
                  <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{f.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, minHeight: 26 }}>
                    <T v="caption">{members.length} {members.length === 1 ? 'person' : 'people'}</T>
                    <FaceStack list={members} />
                  </View>
                </View>
              </Pressable>
            </View>
          );
        })}
        <View style={{ width: '50%', padding: 6 }}>
          <Pressable onPress={() => { tap(); setEditFolder(newFolder()); }} accessibilityRole="button" accessibilityLabel="New folder"
            style={({ pressed }) => ({ height: 150, borderRadius: 16, padding: 14, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? 0.8 : 1 })}>
            <FolderPlus size={26} color={C.navy} strokeWidth={2.2} />
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.navy }}>New folder</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );

  if (allowed === false) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ height: 60, flexDirection: 'row', alignItems: 'center' }}><BackButton onPress={() => navigation.goBack()} /></View>
        </View>
        <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 14 }}>
          <View style={{ alignSelf: 'center' }}><IconCircle Icon={Users} size={72} /></View>
          <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.ink, textAlign: 'center' }}>Your contacts, organised</Text>
          <T v="label" style={{ textAlign: 'center' }}>Call from here, sort people into folders like Family, Company and Needs, and clean up names in bulk. Contacts are read on this phone only and never uploaded.</T>
          <Button title="Allow contacts" onPress={allow} />
          {blocked && <Button title="Open settings" kind="tonal" onPress={() => Linking.openSettings()} />}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      {header}
      {tab === 'people' ? people : tab === 'recents' ? recents : folderView}

      <FolderSheet folder={editFolder} onClose={() => setEditFolder(null)} />
      <FolderPickSheet list={pick} onClose={() => { setPick(null); setSel(null); }} onNew={() => { setPick(null); setEditFolder(newFolder()); }} />
      <FixNamesSheet list={fix} onClose={() => setFix(null)} onApply={(changes) => { setFix(null); run(() => rename(changes), `Renamed ${changes.length} ${changes.length === 1 ? 'contact' : 'contacts'}.`); }} />
      <ConfirmSheet visible={!!ask} onClose={() => setAsk(null)}
        title={ask?.kind === 'merge' ? `Merge ${ask.list.length} contacts into one?` : `Delete ${ask?.list.length} ${ask?.list.length === 1 ? 'contact' : 'contacts'}?`}
        sub={ask?.kind === 'merge'
          ? `${ask.list.map((c) => c.name).slice(0, 4).join(', ')}${ask.list.length > 4 ? '…' : ''} become one contact with all their numbers. A backup file is saved first.`
          : `They are removed from this phone${isSample ? '' : ', and from your Google account if your contacts sync there'}. A backup .vcf file is saved first so you can bring them back.`}
        confirm={ask?.kind === 'merge' ? 'Merge' : 'Delete'}
        onConfirm={() => { const a = ask!; run(() => (a.kind === 'merge' ? merge(a.list) : remove(a.list)), a.kind === 'merge' ? `Merged ${a.list.length} contacts.` : `Deleted ${a.list.length} ${a.list.length === 1 ? 'contact' : 'contacts'}.`); }} />
      <Dialog visible={!!done || busy} onClose={() => !busy && setDone(null)}
        footer={busy ? undefined : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {done?.file && Platform.OS !== 'web' && <Button title="Save backup" kind="tonal" size="md" style={{ flex: 1 }} onPress={() => Sharing.shareAsync(done.file!, { mimeType: 'text/x-vcard', dialogTitle: 'Save the contacts backup' }).catch(() => {})} />}
            <Button title="Done" size="md" style={{ flex: 1 }} onPress={() => setDone(null)} />
          </View>
        )}>
        <T v="h2">{busy ? 'Working…' : done?.text}</T>
        {!busy && done?.file ? <T v="label" style={{ marginTop: 6 }}>A backup of the contacts as they were is kept in FinTrack. Save it to Drive or Files to keep it safe; opening it in Contacts brings them back.</T> : null}
      </Dialog>
    </SafeAreaView>
  );
}
