import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Sharing from 'expo-sharing';
import {
  ArrowDownLeft, ArrowUpRight, Check, CheckCheck, CircleUserRound, Combine, FolderInput, FolderPlus, Grip, Pencil, PhoneMissed, PhoneOff, Plus, Search, ShieldCheck, Star, Trash2, UserRound, Users, X,
} from 'lucide-react-native';
import { C, F } from '../theme';
import { addDays, fmtDay, todayISO } from '../lib/format';
import {
  Call, Contact, FolderNode, GOOGLE, askPermissions, callNumber, canSeeCalls, digits, duplicates, findFolder, fmtDuration, hasContactsPermission, isSample, matches, merge, phoneAppOffered, remove, rename, setLabel, useContacts,
} from '../lib/contacts';
import { useStore } from '../store';
import { BackButton, Button, Card, Chip, Dialog, IconBtn, IconCircle, T, UnderlineTabs, inputStyle, tap, thud } from '../ui/kit';
import { ConfirmSheet } from '../ui/ds';
import { AccountsSheet, CallBtn, ContactAvatar, FixNamesSheet, FolderTile, LabelPickSheet, LabelSheet, MiniFolder, NewFolderTile, ReadOnlyTag, accountLabel, labelIcon, useFolders, useLabels } from '../ui/contactsui';

type Tab = 'people' | 'recents' | 'folders';
const isoOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayTitle = (iso: string) => (iso === todayISO() ? 'Today' : iso === addDays(todayISO(), -1) ? 'Yesterday' : `${fmtDay(iso)}${iso.slice(0, 4) !== todayISO().slice(0, 4) ? ' ' + iso.slice(0, 4) : ''}`);
export const CALL_WORD: Record<Call['type'], string> = { in: 'Incoming', out: 'Outgoing', missed: 'Missed', rejected: 'Declined', blocked: 'Blocked', other: 'Call' };

export function ContactsScreen({ navigation, route }: any) {
  const s = useStore();
  const { width } = useWindowDimensions();
  const { ready, contacts, calls, byNumber, reload, accounts, main } = useContacts();
  const { tree, flat, of } = useLabels(contacts);
  const old = useFolders();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [callsOn, setCallsOn] = useState(false);
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? 'people');
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState<string>('all');
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [acct, setAcct] = useState<string>('all');
  const [callFilter, setCallFilter] = useState<'all' | 'missed' | 'in' | 'out'>('all');
  const [label, setLabelSheet] = useState<{ path?: string; parent?: string } | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [pick, setPick] = useState<Contact[] | null>(null);
  const [fix, setFix] = useState<Contact[] | null>(null);
  const [ask, setAsk] = useState<{ kind: 'delete' | 'merge'; list: Contact[] } | null>(null);
  const [done, setDone] = useState<{ text: string; file?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { hasContactsPermission().then(setAllowed); canSeeCalls().then(setCallsOn); }, []);
  // Coming back from the phone's own contact editor: read the list again.
  useFocusEffect(useCallback(() => { if (allowed) reload(); return () => setSel(null); }, [allowed]));

  const allow = async () => {
    const r = await askPermissions();
    setAllowed(r === 'granted'); setBlocked(r === 'blocked');
    setCallsOn(await canSeeCalls());
    if (r === 'granted') reload();
  };

  const node = folder !== 'all' && folder !== 'none' ? findFolder(tree, folder) : undefined;
  const inFolder = useMemo(() => new Set(node?.all.map((c) => c.id) ?? []), [node]);
  const acctList = accounts.filter((a) => contacts.some((c) => c.accounts.includes(a.name)));
  const list = contacts.filter((c) => (acct === 'all' || c.accounts.includes(acct)) && (folder === 'all' || (folder === 'none' ? of(c).length === 0 : inFolder.has(c.id))) && matches(c, q, of(c)));
  const favs = contacts.filter((c) => c.starred);
  const dupes = useMemo(() => duplicates(contacts), [contacts]);
  // Starred people are pinned at the top, then A to Z.
  const groups = useMemo(() => {
    const m = new Map<string, Contact[]>();
    const pinned = !q.trim() ? list.filter((c) => c.starred) : [];
    for (const c of list) { if (pinned.includes(c)) continue; const L = /^[a-z]/i.test(c.name) ? c.name[0].toUpperCase() : '#'; m.set(L, [...(m.get(L) ?? []), c]); }
    const az = [...m.entries()].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
    return pinned.length ? [['Starred', pinned] as [string, Contact[]], ...az] : az;
  }, [list, q]);
  const topOf = folder === 'all' || folder === 'none' ? undefined : findFolder(tree, folder.split(' / ')[0]);
  // FinTrack folders from older builds, which can be copied to Google labels.
  const oldFolders = old.folders.map((f) => ({ f, people: contacts.filter((c) => old.of(c).some((x) => x.id === f.id)) })).filter((x) => x.people.length);
  const copyOld = () => run(async () => {
    let skipped = 0;
    for (const { f, people } of oldFolders) { const r = await setLabel(people.filter((c) => c.mine), f.name, true); skipped += people.filter((c) => !c.mine).length + r.skipped; }
    oldFolders.forEach(({ f }) => s.removeFolder(f.id));
    return { skipped };
  }, `Copied ${oldFolders.length} ${oldFolders.length === 1 ? 'folder' : 'folders'} to your Google labels.`);
  const selList = contacts.filter((c) => sel?.has(c.id));
  const toggle = (c: Contact) => setSel((cur) => { const n = new Set(cur ?? []); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; });
  const open = (c: Contact) => navigation.navigate('Contact', { id: c.id });

  const run = async (fn: () => Promise<{ file?: string; skipped?: number } | string | undefined | void>, text: string) => {
    setBusy(true);
    try {
      const r = await fn(); thud(); setSel(null);
      const o = typeof r === 'object' && r ? r : { file: r || undefined };
      setDone({ text: text + (o.skipped ? ` ${o.skipped} left as they are: only in a shared account, which FinTrack never changes.` : ''), file: o.file });
    }
    catch (e: any) { setDone({ text: e?.message?.includes('Permission') ? 'FinTrack is not allowed to change contacts. Allow “Contacts” for FinTrack in the phone settings.' : e?.message ?? 'Could not change the contacts.' }); }
    finally { setBusy(false); }
  };

  /* ---------- Pieces ---------- */

  const row = (c: Contact, i: number) => {
    const on = sel?.has(c.id);
    const fs = of(c);
    const role = [c.job, c.company].filter(Boolean).join(' · ');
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
            {!!main && !c.mine && <ReadOnlyTag />}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            {c.relation ? <View style={{ height: 18, paddingHorizontal: 6, borderRadius: 5, backgroundColor: '#EEF1FA', justifyContent: 'center' }}><Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 10.5, color: C.navy }}>{c.relation}</Text></View> : null}
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.semi, fontSize: 12, color: C.ink3 }}>
              {[c.nickname ? `aka ${c.nickname}` : '', role || fs.map((f) => f.split(' / ').pop()).join(', ') || c.phones[0]?.number || 'No number'].filter(Boolean).join(' · ')}
            </Text>
          </View>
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
            <T v="caption" numberOfLines={1}>{ready ? `${contacts.length} people · ${flat.length} folders` : 'Reading your contacts…'}</T>
          </View>
          <IconBtn Icon={CircleUserRound} label="Accounts" onPress={() => setAccountsOpen(true)} />
          {(phoneAppOffered || isSample) && <IconBtn Icon={Grip} label="Dial pad" onPress={() => navigation.navigate('Dialer')} />}
          <IconBtn Icon={Plus} label="New contact" onPress={() => (main || isSample ? navigation.navigate('ContactEdit', {}) : setAccountsOpen(true))} />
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
            <TextInput value={q} onChangeText={setQ} placeholder="Search name, number, note…" placeholderTextColor="#A9B0C2" underlineColorAndroid="transparent" selectionColor={C.navy}
              style={[inputStyle, { flex: 1, minWidth: 0, fontSize: 15, paddingVertical: 0, height: 46 }]} />
            {q ? <Pressable accessibilityLabel="Clear" hitSlop={10} onPress={() => setQ('')}><X size={16} color={C.ink3} strokeWidth={2.6} /></Pressable> : null}
          </View>
          <UnderlineTabs style={{ marginTop: 10 }} value={tab} onChange={(t) => { setTab(t); setSel(null); }}
            items={[['people', 'People', contacts.length], ['recents', 'Recents'], ['folders', 'Folders', flat.length]]} />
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
      {!isSample && ready && !main && accounts.some((a) => a.type === GOOGLE) && (
        <Pressable onPress={() => { tap(); setAccountsOpen(true); }} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, backgroundColor: C.navy, opacity: pressed ? 0.9 : 1 })}>
          <IconCircle Icon={CircleUserRound} size={38} square bg="rgba(255,255,255,0.14)" color="#fff" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: '#fff' }}>Which Google account is yours?</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>FinTrack will only change contacts there. Shared accounts stay untouched.</Text>
          </View>
        </Pressable>
      )}
      {acctList.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="All accounts" on={acct === 'all'} onPress={() => setAcct('all')} />
          {acctList.map((a) => <Chip key={a.name + a.type} label={`${a.name === main ? 'Yours · ' : ''}${accountLabel(a.name)} ${contacts.filter((c) => c.accounts.includes(a.name)).length}`} on={acct === a.name} onPress={() => setAcct(acct === a.name ? 'all' : a.name)} />)}
        </ScrollView>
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
        <MiniFolder id="all" label="Everyone" count={contacts.length} Icon={Users} on={folder === 'all'} onPress={() => setFolder('all')} />
        {tree.map((f, i) => <MiniFolder key={f.path} id={f.path} shade={i} label={f.name} count={f.all.length} Icon={labelIcon(f.path)} on={topOf?.path === f.path} onPress={() => setFolder(topOf?.path === f.path && folder === f.path ? 'all' : f.path)} />)}
        <MiniFolder id="none" label="No folder" count={contacts.filter((c) => of(c).length === 0).length} Icon={UserRound} on={folder === 'none'} onPress={() => setFolder(folder === 'none' ? 'all' : 'none')} />
        <MiniFolder id="add" label="New folder" Icon={Plus} on={false} onPress={() => (main || isSample ? setLabelSheet({}) : setAccountsOpen(true))} />
      </ScrollView>
      {topOf && topOf.children.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label={`All ${topOf.name} ${topOf.all.length}`} on={folder === topOf.path} onPress={() => setFolder(topOf.path)} />
          {topOf.children.map((ch) => <Chip key={ch.path} label={`${ch.name} ${ch.all.length}`} Icon={labelIcon(ch.path)} on={folder === ch.path || folder.startsWith(ch.path + ' / ')} onPress={() => setFolder(folder === ch.path ? topOf.path : ch.path)} />)}
        </ScrollView>
      )}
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
          {folder !== 'all' && folder !== 'none' && <Button title="Open folder" size="sm" kind="tonal" onPress={() => navigation.navigate('ContactFolder', { path: folder })} />}
        </Card>
      ) : undefined}
      renderItem={({ item: [L, cs] }) => (
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6, marginLeft: 4 }}>
            {L === 'Starred' && <Star size={12} color={C.navy} fill={C.navy} />}
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.navy }}>{L}</Text>
          </View>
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

  const tileW = Math.floor((Math.min(width, 520) - 40 - 14) / 2);
  const folderView = (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 16, paddingBottom: 40 }}>
      {oldFolders.length > 0 && !isSample && (
        <Card style={{ gap: 10, marginBottom: 18 }}>
          <IconCircle Icon={FolderInput} square />
          <T v="title">Move your FinTrack folders to Google</T>
          <T v="label">{oldFolders.map((x) => `${x.f.name} (${x.people.length})`).join(', ')} {oldFolders.length === 1 ? 'was' : 'were'} kept in FinTrack only. Copy {oldFolders.length === 1 ? 'it' : 'them'} to labels in your Google account so they show in Google Contacts and on the call screen.</T>
          <Button title={main ? 'Copy to Google labels' : 'Pick your account first'} size="md" onPress={() => (main ? copyOld() : setAccountsOpen(true))} />
        </Card>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 18 }}>
        {tree.map((f, i) => (
          <FolderTile key={f.path} f={f} index={i} width={tileW} onPress={() => navigation.navigate('ContactFolder', { path: f.path })} />
        ))}
        <NewFolderTile width={tileW} onPress={() => (main || isSample ? setLabelSheet({}) : setAccountsOpen(true))} />
      </View>
      <T v="caption" style={{ marginTop: 18, textAlign: 'center' }}>Folders are your Google Contacts labels. Open one to see the folders inside it. A person can be in more than one.</T>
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

      <LabelSheet open={!!label} path={label?.path} parent={label?.parent} onClose={() => setLabelSheet(null)} />
      <AccountsSheet open={accountsOpen} onClose={() => setAccountsOpen(false)} />
      <LabelPickSheet list={pick} onClose={() => { setPick(null); setSel(null); }} onNew={() => { setPick(null); setLabelSheet({}); }} onDone={(text) => setDone({ text })} />
      <FixNamesSheet list={fix} onClose={() => setFix(null)} onApply={(changes) => { setFix(null); run(() => rename(changes), `Renamed ${changes.length} ${changes.length === 1 ? 'contact' : 'contacts'}.`); }} />
      <ConfirmSheet visible={!!ask} onClose={() => setAsk(null)}
        title={ask?.kind === 'merge' ? `Merge ${ask.list.length} contacts into one?` : `Delete ${ask?.list.length} ${ask?.list.length === 1 ? 'contact' : 'contacts'}?`}
        sub={ask?.kind === 'merge'
          ? `${ask.list.map((c) => c.name).slice(0, 4).join(', ')}${ask.list.length > 4 ? '…' : ''} become one contact with all their numbers. A backup file is saved first.`
          : `Removed from your Google account${main ? ` (${main})` : ''}. Copies in shared accounts are never touched. A backup .vcf file is saved first so you can bring them back.`}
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
