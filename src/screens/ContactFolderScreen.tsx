import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronRight, Combine, FolderMinus, FolderPlus, Pencil, Search, UserPlus, X } from 'lucide-react-native';
import { C, F } from '../theme';
import { Contact, callNumber, duplicates, findFolder, isSample, matches, merge, setLabel, useContacts } from '../lib/contacts';
import { useStore } from '../store';
import { BackButton, Button, Card, Dialog, IconBtn, IconCircle, Sheet, T, inputStyle, tap, thud } from '../ui/kit';
import { ConfirmSheet } from '../ui/ds';
import { CallBtn, ContactAvatar, FolderArt, LabelSheet, ReadOnlyTag, labelIcon, useLabels } from '../ui/contactsui';

export function ContactFolderScreen({ navigation, route }: any) {
  const { width } = useWindowDimensions();
  const { contacts, main } = useContacts();
  const { tree, of } = useLabels(contacts);
  const path: string = route.params?.path ?? '';
  const f = findFolder(tree, path);
  const [edit, setEdit] = useState<{ path?: string; parent?: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [msg, setMsg] = useState('');
  if (!f) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: 20 }}><BackButton onPress={() => navigation.goBack()} /><T v="label" style={{ marginTop: 20 }}>This folder is empty or was deleted.</T></SafeAreaView>;
  const members = f.all;
  const others = contacts.filter((c) => !members.includes(c) && matches(c, q, of(c)));
  const Icon = labelIcon(f.path);
  const crumbs = f.path.split(' / ');
  // Which of this folder's labels a person is in (here, or a folder inside it).
  const where = (c: Contact) => of(c).filter((t) => t.toLowerCase() === f.path.toLowerCase() || t.toLowerCase().startsWith(f.path.toLowerCase() + ' / '));
  const guard = () => { if (!main && !isSample) { setMsg('Pick your Google account first (Contacts › Accounts). FinTrack only changes contacts there.'); return false; } return true; };
  const out = async (list: Contact[]) => {
    if (!guard()) return;
    const mine = list.filter((c) => c.mine);
    const titles = [...new Set(mine.flatMap(where))];
    try { for (const t of titles) await setLabel(mine.filter((c) => where(c).includes(t)), t, false); } catch (e: any) { setMsg(e?.message ?? 'Could not change the folder.'); }
    if (mine.length < list.length) setMsg(`${list.length - mine.length} left in: only in a shared account, which FinTrack never changes.`);
    setSel(null); thud();
  };
  const add = async () => {
    if (!guard()) return;
    const list = contacts.filter((c) => pick.has(c.id));
    try { const r = await setLabel(list.filter((c) => c.mine), f.path, true); const sk = r.skipped + list.filter((c) => !c.mine).length; if (sk) setMsg(`${sk} not added: only in a shared account. Edit them in FinTrack to save your own copy first.`); } catch (e: any) { setMsg(e?.message ?? 'Could not add them.'); }
    thud(); setAdding(false);
  };
  const tw = Math.floor((Math.min(width, 520) - 40 - 12) / 2);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {sel ? <IconBtn Icon={X} label="Cancel" onPress={() => setSel(null)} /> : <BackButton onPress={() => navigation.goBack()} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{sel ? `${sel.size} selected` : f.name}</Text>
            <T v="caption" numberOfLines={1}>{sel ? 'Tap to pick' : crumbs.length > 1 ? crumbs.slice(0, -1).join(' › ') + ' › ' + f.name : `${members.length} ${members.length === 1 ? 'person' : 'people'}`}</T>
          </View>
          {sel ? <Button title="Take out" size="sm" kind="tonal" Icon={FolderMinus} disabled={!sel.size} onPress={() => out(members.filter((c) => sel.has(c.id)))} />
            : <IconBtn Icon={Pencil} label="Edit folder" onPress={() => guard() && setEdit({ path: f.path })} />}
        </View>
      </View>
      <FlatList data={members} keyExtractor={(c) => c.id} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
        ListHeaderComponent={
          <View style={{ marginTop: 6, marginBottom: 16, gap: 14 }}>
            <FolderArt w={Math.min(width, 520) - 40} h={184} shade={Math.max(0, tree.findIndex((t) => t.path === crumbs[0]))} people={members} id={'big' + f.path} pocket={0.46} face={34}>
              <View style={{ flex: 1, padding: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}><Icon size={22} color="#fff" strokeWidth={2.2} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 22, color: '#fff', letterSpacing: -0.4 }}>{f.name}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.7)', marginTop: 2 }}>
                    {[members.length ? (members.length === 1 ? '1 person' : `${members.length} people`) : 'Empty for now', f.children.length ? `${f.children.length} ${f.children.length === 1 ? 'folder' : 'folders'} inside` : ''].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>
            </FolderArt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {f.children.map((ch) => {
                const I = labelIcon(ch.path);
                return (
                  <Pressable key={ch.path} onPress={() => { tap(); navigation.push('ContactFolder', { path: ch.path }); }} accessibilityRole="button" accessibilityLabel={`${ch.name}, ${ch.all.length}`}
                    style={({ pressed }) => ({ width: tw, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                    <FolderArt w={tw} h={86} light id={'sub' + ch.path} pocket={0.34}>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 }}>
                        <I size={15} color={C.navy} strokeWidth={2.4} />
                        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 13.5, color: C.ink }}>{ch.name}</Text>
                        <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.navy }}>{ch.all.length}</Text>
                      </View>
                    </FolderArt>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => { tap(); guard() && setEdit({ parent: f.path }); }} accessibilityRole="button" accessibilityLabel={`New folder in ${f.name}`}
                style={({ pressed }) => ({ width: tw, height: 86, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: '#C9D1E8', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}>
                <FolderPlus size={18} color={C.navy} strokeWidth={2.4} />
                <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>Folder inside</Text>
              </Pressable>
            </View>
            {members.length > 0 && <T v="caption" style={{ marginLeft: 4 }}>{f.children.length ? 'Everyone here and in the folders inside. ' : ''}Long-press people to take them out</T>}
          </View>
        }
        ListEmptyComponent={<Card style={{ alignItems: 'center', gap: 8 }}><T v="title">No one here yet</T><T v="caption">Add people from your contacts.</T></Card>}
        renderItem={({ item: c, index: i }) => {
          const on = sel?.has(c.id);
          const sub = where(c).filter((t) => t.toLowerCase() !== f.path.toLowerCase()).map((t) => t.slice(f.path.length + 3).replace(/ \/ /g, ' › '));
          return (
            <Pressable onPress={() => { tap(); sel ? setSel(new Set(on ? [...sel].filter((x) => x !== c.id) : [...sel, c.id])) : navigation.navigate('Contact', { id: c.id }); }}
              onLongPress={() => { tap(); setSel(new Set([...(sel ?? []), c.id])); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: on ? '#EEF1FA' : C.surface,
                borderTopLeftRadius: i === 0 ? 14 : 0, borderTopRightRadius: i === 0 ? 14 : 0, borderBottomLeftRadius: i === members.length - 1 ? 14 : 0, borderBottomRightRadius: i === members.length - 1 ? 14 : 0,
                borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              {on ? <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Check size={20} color="#fff" strokeWidth={3} /></View> : <ContactAvatar c={c} />}
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>{c.name}</Text>
                  {!!main && !c.mine && <ReadOnlyTag />}
                </View>
                <T v="caption" numberOfLines={1}>{[c.job, c.company].filter(Boolean).join(' · ') || [c.relation, sub[0]].filter(Boolean).join(' · ') || c.phones[0]?.number || ''}</T>
              </View>
                            {!sel && c.phones[0] && <CallBtn onPress={() => callNumber(c.phones[0].number)} label={`Call ${c.name}`} />}
            </Pressable>
          );
        }} />
      {!sel && (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 24 }}>
          <Button title={`Add people to ${f.name}`} Icon={UserPlus} onPress={() => { if (!guard()) return; setQ(''); setPick(new Set()); setAdding(true); }} />
        </View>
      )}

      <Sheet visible={adding} onClose={() => setAdding(false)} title={`Add to ${f.name}`} sub={pick.size ? `${pick.size} picked` : 'Tap people to pick them'}
        footer={<Button title={pick.size ? `Add ${pick.size}` : 'Pick people'} disabled={!pick.size} onPress={add} />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 2, borderBottomColor: q ? C.navy : C.line, marginBottom: 8 }}>
          <Search size={17} color={C.ink3} strokeWidth={2.4} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search name, company, note…" placeholderTextColor="#B8BDCC" underlineColorAndroid="transparent" style={[inputStyle, { flex: 1, height: 42, fontSize: 15 }]} />
        </View>
        {others.slice(0, 300).map((c) => {
          const on = pick.has(c.id);
          return (
            <Pressable key={c.id} disabled={!!main && !c.mine} onPress={() => { tap(); const n = new Set(pick); on ? n.delete(c.id) : n.add(c.id); setPick(n); }} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !!main && !c.mine }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, opacity: main && !c.mine ? 0.45 : 1 }}>
              <ContactAvatar c={c} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="title" numberOfLines={1}>{c.name}</T>
                <T v="caption" numberOfLines={1}>{main && !c.mine ? 'Only in a shared account' : [c.job, c.company].filter(Boolean).join(' · ') || c.phones[0]?.number || ''}</T>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.navy : 'transparent', borderWidth: on ? 0 : 2, borderColor: '#B5BDD0' }}>
                {on && <Check size={14} color="#fff" strokeWidth={3} />}
              </View>
            </Pressable>
          );
        })}
      </Sheet>
      <LabelSheet open={!!edit} path={edit?.path} parent={edit?.parent} onClose={() => setEdit(null)}
        onDone={(p) => { if (edit?.path) { if (p === null) navigation.goBack(); else navigation.setParams({ path: p }); } }} />
      <Dialog visible={!!msg} onClose={() => setMsg('')} footer={<Button title="OK" size="md" onPress={() => setMsg('')} />}><T v="label">{msg}</T></Dialog>
    </SafeAreaView>
  );
}

export function DuplicatesScreen({ navigation }: any) {
  const s = useStore();
  const { contacts } = useContacts();
  const [ask, setAsk] = useState<Contact[] | null>(null);
  const [busy, setBusy] = useState(false);
  const key = (g: Contact[]) => 'dup:' + g.map((c) => c.lookup).sort().join('|');
  const groups = duplicates(contacts).filter((g) => !s.dismissed.includes(key(g)));
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20, height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>Possible duplicates</Text>
          <T v="caption">{groups.length} {groups.length === 1 ? 'group' : 'groups'} with the same number or name</T>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 6, gap: 14, paddingBottom: 40 }}>
        {groups.length === 0 && <Card style={{ alignItems: 'center', gap: 8 }}><IconCircle Icon={Check} size={48} /><T v="title">No duplicates left</T></Card>}
        {groups.map((g) => (
          <Card key={key(g)} style={{ gap: 10 }}>
            {g.map((c, i) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: i ? 10 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <ContactAvatar c={c} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="title" numberOfLines={1}>{c.name}</T>
                  <T v="caption" numberOfLines={1}>{c.phones.map((p) => p.number).join(', ') || 'No number'}</T>
                </View>
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <Button title="Not the same" kind="tonal" size="md" style={{ flex: 1 }} onPress={() => s.dismiss(key(g))} />
              <Button title={`Merge ${g.length}`} size="md" Icon={Combine} style={{ flex: 1 }} onPress={() => setAsk(g)} />
            </View>
          </Card>
        ))}
      </ScrollView>
      <ConfirmSheet visible={!!ask} onClose={() => setAsk(null)} title={`Merge into “${ask?.[0].name}”?`} confirm={busy ? 'Merging…' : 'Merge'}
        sub="They become one contact with all their numbers, the same as the phone's own Merge. A backup file is kept in FinTrack first."
        onConfirm={async () => { const g = ask!; setBusy(true); await merge(g).catch(() => {}); setBusy(false); thud(); }} />
    </SafeAreaView>
  );
}
