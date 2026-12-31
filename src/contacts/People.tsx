import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Sharing from 'expo-sharing';
import {
  Combine, Copy, EllipsisVertical, FolderInput, FolderPlus, PhoneCall, ScanSearch, Share2, ShieldCheck, Trash2, UserPlus, UserRound, Wand2, X,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useStore } from '../store';
import {
  Contact, GOOGLE, askPermissions, openFullScreenSettings, phoneAppState, canSeeCalls, duplicates, hasContactsPermission, isSample, keysOf, matches, merge, placeCall, rename, setLabel, textNumber,
} from '../lib/contacts';
import { FixNamesSheet, useFolders } from '../ui/contactsui';
import { tap, thud } from '../ui/kit';
import { FF, usePal } from './theme';
import { BigTitle, Btn, CDialog, CScreen, Check2, Face, FolderDot, MiniFolder, Pill, Primary, SearchBar, SwipeRow, Txt, justSwiped, toast } from './ui';
import { AccountsSheet, DeleteDialog, MenuSheet, SaveToSheet } from './sheets';
import { deleteLater, subLine, useBook } from './data';

type Item = { k: 'h'; L: string } | { k: 'c'; c: Contact; first: boolean; last: boolean };
export const errText = (e: any) => (String(e?.message ?? e).includes('Permission') ? 'FinTrack is not allowed to change contacts. Allow “Contacts” for FinTrack in the phone settings.' : e?.message ?? 'Could not change the contacts.');

export const useToast = () => ({ show: toast });

// Deletes with a 10-second undo, then says what happened.
export function useDelete(show: typeof toast) {
  const s = useStore();
  return (mine: Contact[], notes: boolean) => {
    thud();
    const undo = deleteLater(mine, (r) => {
      if (r instanceof Error) { show({ text: errText(r) }); return; }
      if (notes) mine.forEach((c) => keysOf(c).forEach((k) => s.setPersonNote(k, '')));
      show({
        text: `${r.done} deleted${r.skipped ? ` · ${r.skipped} left: only in a shared account` : ''}. A backup file was kept.`,
        ...(r.file ? { action: 'Backup', onAction: () => Sharing.shareAsync(r.file!, { mimeType: 'text/x-vcard', dialogTitle: 'Contacts backup' }).catch(() => {}) } : {}),
        ms: 6000,
      });
    });
    show({ text: `Deleting ${mine.length === 1 ? mine[0].name || 'contact' : `${mine.length} contacts`}…`, action: 'Undo', onAction: () => { undo(); show({ text: 'Not deleted.' }); }, ms: 10000 });
  };
}

export function PeopleTab({ navigation }: any) {
  const p = usePal();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const { ready, contacts, accounts, main, tree, labels, reload } = useBook();
  const old = useFolders();
  const [allowed, setAllowed] = useState<boolean | null>(isSample ? true : null);
  const [blocked, setBlocked] = useState(false);
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState<string>('all');
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [menu, setMenu] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [fix, setFix] = useState<Contact[] | null>(null);
  const [del, setDel] = useState<Contact[] | null>(null);
  const [mergeAsk, setMergeAsk] = useState<Contact[] | null>(null);
  const [move, setMove] = useState<'move' | 'add' | null>(null);
  const { show } = useToast();
  const doDelete = useDelete(show);

  useEffect(() => { if (!isSample) hasContactsPermission().then(setAllowed); }, []);
  const [callBanner, setCallBanner] = useState(false);
  useFocusEffect(useCallback(() => { const st = phoneAppState(); setCallBanner(st.isDefault && (st.fullScreen === false || st.notifications === false)); }, []));
  useFocusEffect(useCallback(() => { if (allowed) reload(); return () => setSel(null); }, [allowed]));
  // While picking, the bottom bar gives way to the actions.
  useLayoutEffect(() => { navigation.setOptions({ tabBarStyle: sel ? { display: 'none' } : undefined }); }, [!!sel]);

  const allow = async () => {
    const r = await askPermissions();
    setAllowed(r === 'granted'); setBlocked(r === 'blocked');
    if (r === 'granted') { reload(); canSeeCalls(); }
  };

  const node = useMemo(() => {
    if (folder === 'all' || folder === 'none') return undefined;
    return tree.find((n) => n.path === folder);
  }, [tree, folder]);
  const inNode = useMemo(() => new Set(node?.all.map((c) => c.id) ?? []), [node]);
  const list = useMemo(() => contacts.filter((c) => (folder === 'all' || (folder === 'none' ? labels(c).length === 0 : inNode.has(c.id))) && matches(c, q, labels(c))), [contacts, folder, inNode, q]);
  const favs = contacts.filter((c) => c.starred);
  const noneCount = useMemo(() => contacts.filter((c) => labels(c).length === 0).length, [contacts]);
  const dupes = useMemo(() => duplicates(contacts).length, [contacts]);
  const items = useMemo(() => {
    const m = new Map<string, Contact[]>();
    for (const c of list) { const L = /^[a-z]/i.test(c.name) ? c.name[0].toUpperCase() : '#'; m.set(L, [...(m.get(L) ?? []), c]); }
    const out: Item[] = [];
    [...m.entries()].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b))).forEach(([L, cs]) => {
      out.push({ k: 'h', L });
      cs.forEach((c, i) => out.push({ k: 'c', c, first: i === 0, last: i === cs.length - 1 }));
    });
    return out;
  }, [list]);
  const selList = contacts.filter((c) => sel?.has(c.id));
  const selMine = selList.filter((c) => !main || c.mine);
  const toggle = (c: Contact) => setSel((cur) => { const n = new Set(cur ?? []); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; });
  const open = (c: Contact) => navigation.navigate('Contact', { id: c.id });
  const newContact = () => (main || isSample ? navigation.navigate('ContactEdit', {}) : setAccountsOpen(true));

  const oldFolders = old.folders.map((f) => ({ f, people: contacts.filter((c) => old.of(c).some((x) => x.id === f.id)) })).filter((x) => x.people.length);
  const copyOld = async () => {
    try {
      let skipped = 0;
      for (const { f, people } of oldFolders) { const r = await setLabel(people.filter((c) => c.mine), f.name, true); skipped += people.filter((c) => !c.mine).length + r.skipped; }
      oldFolders.forEach(({ f }) => s.removeFolder(f.id));
      show({ text: `Copied ${oldFolders.length} folders to your Google account.${skipped ? ` ${skipped} shared contacts left as they are.` : ''}` });
    } catch (e) { show({ text: errText(e) }); }
  };
  const moveTo = async (paths: string[]) => {
    const kind = move; setMove(null);
    const mine = selMine;
    if (!mine.length || !paths.length) return;
    try {
      if (kind === 'move') {
        const from = folder !== 'all' && folder !== 'none' ? [...new Set(mine.flatMap(labels))].filter((l) => l === folder || l.startsWith(folder + ' / ')) : [...new Set(mine.flatMap(labels))];
        for (const l of from.filter((l) => !paths.includes(l))) await setLabel(mine.filter((c) => labels(c).includes(l)), l, false);
      }
      for (const t of paths) await setLabel(mine, t, true);
      thud(); setSel(null);
      show({ text: `${kind === 'move' ? 'Moved' : 'Added'} ${mine.length} to ${paths.map((x) => x.split(' / ').pop()).join(', ')}.${selList.length > mine.length ? ` ${selList.length - mine.length} shared skipped.` : ''}` });
    } catch (e) { show({ text: errText(e) }); }
  };

  if (allowed === false) {
    return (
      <CScreen>
        <BigTitle title="Contacts" />
        <View style={{ flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: p.accentSoft, alignItems: 'center', justifyContent: 'center' }}><ShieldCheck size={34} color={p.accent} /></View>
          <Txt s={22} w="heavy" style={{ marginTop: 18, textAlign: 'center' }}>Allow contacts and calls</Txt>
          <Txt s={14} c={p.ink2} style={{ marginTop: 8, textAlign: 'center', lineHeight: 20 }}>Your contacts and call history stay on this phone. They are never sent anywhere, not even to your Sheet backup.</Txt>
          <Primary title={blocked ? 'Open phone settings' : 'Allow'} onPress={() => (blocked ? Linking.openSettings() : allow())} style={{ marginTop: 22, alignSelf: 'stretch' }} />
        </View>
      </CScreen>
    );
  }

  const google = accounts.filter((a) => a.type === GOOGLE);
  const header = (
    <View>
      {!sel ? (
        <BigTitle title="Contacts" sub={ready ? `${contacts.length} people${main ? '' : ''}` : 'Loading…'}
          right={<>
            <Btn Icon={UserPlus} label="New contact" solid onPress={newContact} />
            <Btn Icon={EllipsisVertical} label="More" onPress={() => setMenu(true)} />
          </>} />
      ) : null}
      {!sel && !main && !isSample && google.length > 0 ? (
        <Pressable onPress={() => setAccountsOpen(true)} style={{ marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 18, backgroundColor: p.accentSoft, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <UserRound size={20} color={p.accent} />
          <View style={{ flex: 1 }}>
            <Txt s={14.5} w="heavy">Which Google account is yours?</Txt>
            <Txt s={12.5} c={p.ink2}>Changes go only there. Shared accounts stay read only.</Txt>
          </View>
        </Pressable>
      ) : null}
      {!sel && callBanner ? (
        <Pressable onPress={() => { tap(); openFullScreenSettings(); }} style={{ marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 18, backgroundColor: p.accentSoft, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <PhoneCall size={20} color={p.accent} />
          <View style={{ flex: 1 }}>
            <Txt s={14.5} w="heavy">Calls on the lock screen show only a banner</Txt>
            <Txt s={12.5} c={p.ink2}>Tap to allow full-screen calls for FinTrack</Txt>
          </View>
        </Pressable>
      ) : null}
      {sel ? (
        <View style={{ marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 14, backgroundColor: p.surface }}>
          <Txt s={12.5} c={p.ink2}>
            {selMine.length} in your account{selList.length > selMine.length ? <Text style={{ fontFamily: FF.heavy, color: p.ink }}> · {selList.length - selMine.length} shared (read only, will be skipped)</Text> : null}
          </Txt>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 16 }}><SearchBar value={q} onChange={setQ} placeholder="Search name, number, company" /></View>
      )}
      {!sel && !q && folder === 'all' && favs.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14, paddingTop: 14 }}>
          {favs.map((c) => (
            <Pressable key={c.id} onPress={() => { tap(); open(c); }} accessibilityLabel={c.name} style={{ alignItems: 'center', width: 62 }}>
              <Face c={c} size={56} />
              <Txt s={12} w="bold" lines={1} style={{ marginTop: 6 }}>{c.name.split(' ')[0]}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {!sel ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 7, paddingTop: 14, paddingBottom: 2 }}>
          <Pill label="All" on={folder === 'all'} onPress={() => setFolder('all')} />
          {tree.map((n) => <Pill key={n.path} label={n.name} on={folder === n.path} onPress={() => setFolder(folder === n.path ? 'all' : n.path)} left={<MiniFolder path={n.path} size={18} />} />)}
          {noneCount > 0 && <Pill label={`No folder · ${noneCount}`} on={folder === 'none'} onPress={() => setFolder(folder === 'none' ? 'all' : 'none')} />}
        </ScrollView>
      ) : null}
    </View>
  );

  const row = (it: Extract<Item, { k: 'c' }>) => {
    const c = it.c;
    const on = !!sel?.has(c.id);
    const ro = !!main && !c.mine;
    const f = labels(c)[0];
    const phone = c.phones[0]?.number;
    const body = (
      <Pressable onPress={() => { if (justSwiped()) return; tap(); sel ? toggle(c) : open(c); }} onLongPress={() => { tap(); setSel(new Set([...(sel ?? []), c.id])); }} delayLongPress={320}
        accessibilityRole="button" accessibilityLabel={c.name || phone}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 64, backgroundColor: on ? p.sel : pressed ? p.press : p.surface, borderTopWidth: it.first ? 0 : 1, borderTopColor: p.line })}>
        {sel ? <Check2 on={on} round /> : null}
        <Face c={c} size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt s={15.5} w="bold" lines={1}>{c.name || phone || 'No name'}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            {f ? <FolderDot path={f} /> : null}
            <Txt s={12.5} c={p.ink3} lines={1} style={{ flexShrink: 1 }}>{ro ? 'Shared · read only' : subLine(c)}</Txt>
          </View>
        </View>
      </Pressable>
    );
    return (
      <View style={{ marginHorizontal: 16, borderTopLeftRadius: it.first ? 18 : 0, borderTopRightRadius: it.first ? 18 : 0, borderBottomLeftRadius: it.last ? 18 : 0, borderBottomRightRadius: it.last ? 18 : 0, overflow: 'hidden' }}>
        <SwipeRow disabled={!!sel || !phone} onRight={phone ? () => placeCall(phone) : undefined} onLeft={phone ? () => textNumber(phone) : undefined}>{body}</SwipeRow>
      </View>
    );
  };

  const act = (Icon: LucideIcon, label: string, onPress: () => void, danger?: boolean, off?: boolean) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={() => { tap(); onPress(); }} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, opacity: off ? 0.35 : 1 }}>
      <Icon size={21} color={danger ? p.red : p.ink} strokeWidth={2.2} />
      <Txt s={11.5} w="bold" c={danger ? p.red : p.ink} style={{ marginTop: 4 }}>{label}</Txt>
    </Pressable>
  );

  return (
    <CScreen>
      {sel ? (
        <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
          <Btn Icon={X} label="Cancel" onPress={() => setSel(null)} />
          <Txt s={24} w="heavy" style={{ flex: 1, letterSpacing: -0.6 }}>{sel.size} selected</Txt>
          <Pressable hitSlop={8} onPress={() => { tap(); setSel(sel.size === list.length ? new Set() : new Set(list.map((c) => c.id))); }}>
            <Txt s={14} w="heavy" c={p.accent}>{sel.size === list.length ? 'Select none' : 'Select all'}</Txt>
          </Pressable>
        </View>
      ) : null}
      <FlatList
        data={items}
        keyExtractor={(it) => (it.k === 'h' ? 'h' + it.L : it.c.id)}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={24}
        windowSize={11}
        renderItem={({ item }) => (item.k === 'h'
          ? <Txt s={13} w="heavy" c={p.accent} style={{ paddingHorizontal: 22, paddingTop: 14, paddingBottom: 6 }}>{item.L}</Txt>
          : row(item))}
        ListEmptyComponent={ready ? (
          <View style={{ alignItems: 'center', padding: 30 }}>
            <Txt s={15} w="bold" c={p.ink2}>{q ? `No one matches “${q}”` : 'No contacts here'}</Txt>
            {q && /\d{5,}/.test(q) ? <Primary title={`Save ${q}`} Icon={UserPlus} kind="soft" onPress={() => navigation.navigate('ContactEdit', { number: q })} style={{ marginTop: 14 }} /> : null}
          </View>
        ) : undefined}
        ListFooterComponent={!sel && items.length ? <Txt s={12} c={p.ink3} style={{ textAlign: 'center', paddingVertical: 16 }}>Swipe right to call · left to message</Txt> : <View style={{ height: 20 }} />}
        contentContainerStyle={{ paddingBottom: sel ? 90 : 16 }}
      />

      {sel ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: p.nav, borderTopWidth: 1, borderTopColor: p.line, paddingBottom: insets.bottom + 4, paddingHorizontal: 6 }}>
          {act(FolderInput, 'Move', () => setMove('move'), false, !selMine.length)}
          {act(FolderPlus, 'Add to', () => setMove('add'), false, !selMine.length)}
          {act(Combine, 'Merge', () => setMergeAsk(selList), false, selList.length < 2)}
          {act(Share2, 'Share', () => Share.share({ message: selList.map((c) => [c.name, ...c.phones.map((x) => x.number)].join(' · ')).join('\n') }).catch(() => {}), false, !selList.length)}
          {act(Trash2, 'Delete', () => setDel(selList), true, !selList.length)}
        </View>
      ) : null}

      <MenuSheet open={menu} onClose={() => setMenu(false)} title="Contacts" items={[
        { Icon: UserRound, label: 'Your Google account', sub: main || 'Not picked yet', onPress: () => setAccountsOpen(true) },
        { Icon: ScanSearch, label: 'Find duplicates', sub: dupes ? `${dupes} groups found` : 'None found', onPress: () => navigation.navigate('Duplicates') },
        { Icon: Wand2, label: 'Tidy names', sub: 'Remove or change words in many names', onPress: () => setFix(contacts.filter((c) => !main || c.mine)) },
        { Icon: PhoneCall, label: 'Call screen', sub: 'Your own incoming call screen', onPress: () => navigation.navigate('Calls') },
        { Icon: Copy, label: 'Copy old FinTrack folders', sub: `${oldFolders.length} from an older build`, onPress: () => (main || isSample ? copyOld() : setAccountsOpen(true)), hide: !oldFolders.length },
      ]} />
      <AccountsSheet open={accountsOpen} onClose={() => setAccountsOpen(false)} />
      <FixNamesSheet list={fix} onClose={() => setFix(null)} onApply={async (changes) => {
        setFix(null);
        try { const r = await rename(changes); thud(); show({ text: `Renamed ${r.done}.${r.skipped ? ` ${r.skipped} shared left as they are.` : ''}` }); } catch (e) { show({ text: errText(e) }); }
      }} />
      <SaveToSheet open={!!move} name={selMine.length === 1 ? selMine[0].name : `${selMine.length} people`} initial={[]} onClose={() => setMove(null)} onDone={moveTo}
        confirm={(n) => (n ? `${move === 'move' ? 'Move' : 'Add'} ${selMine.length} here` : 'Pick a folder')} />
      <DeleteDialog list={del} onCancel={() => setDel(null)} onConfirm={(mine, notes) => { setDel(null); setSel(null); doDelete(mine, notes); }} />
      <CDialog open={!!mergeAsk} onClose={() => setMergeAsk(null)}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: p.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Combine size={24} color={p.accent} /></View>
        <Txt s={21} w="heavy" style={{ marginTop: 14 }}>Merge {mergeAsk?.length} into one?</Txt>
        <Txt s={13.5} c={p.ink2} style={{ marginTop: 8, lineHeight: 19 }}>They show as one person with all their numbers. Nothing is deleted, and a backup file is kept.</Txt>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Primary title="Cancel" kind="soft" onPress={() => setMergeAsk(null)} style={{ flex: 1 }} />
          <Primary title="Merge" onPress={async () => { const l = mergeAsk!; setMergeAsk(null); try { await merge(l); thud(); setSel(null); show({ text: `Merged ${l.length} into ${l[0].name}.` }); } catch (e) { show({ text: errText(e) }); } }} style={{ flex: 1 }} />
        </View>
      </CDialog>
    </CScreen>
  );
}
