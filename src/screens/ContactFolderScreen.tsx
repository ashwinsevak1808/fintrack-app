import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Combine, FolderMinus, Pencil, Search, UserPlus, X } from 'lucide-react-native';
import { C, F } from '../theme';
import { Contact, callNumber, digits, duplicates, merge, useContacts } from '../lib/contacts';
import { useStore } from '../store';
import { BackButton, Button, Card, IconBtn, IconCircle, Sheet, T, inputStyle, tap, thud } from '../ui/kit';
import { ConfirmSheet } from '../ui/ds';
import { CallBtn, ContactAvatar, FolderArt, FolderSheet, folderIcon, useFolders } from '../ui/contactsui';

export function ContactFolderScreen({ navigation, route }: any) {
  const s = useStore();
  const { width } = useWindowDimensions();
  const { contacts } = useContacts();
  const { folders, of } = useFolders();
  const f = folders.find((x) => x.id === route.params?.id);
  const [edit, setEdit] = useState(false);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Set<string> | null>(null);
  if (!f) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: 20 }}><BackButton onPress={() => navigation.goBack()} /><T v="label" style={{ marginTop: 20 }}>This folder was deleted.</T></SafeAreaView>;
  const members = contacts.filter((c) => of(c).some((x) => x.id === f.id));
  const others = contacts.filter((c) => !members.includes(c) && (!q || c.name.toLowerCase().includes(q.toLowerCase()) || c.phones.some((p) => p.number.includes(q))));
  const Icon = folderIcon(f.icon);
  const out = (list: Contact[]) => { s.setFolder(list.flatMap((c) => [c.lookup, ...c.lookup.split('.')]), f.id, false); setSel(null); thud(); };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {sel ? <IconBtn Icon={X} label="Cancel" onPress={() => setSel(null)} /> : <BackButton onPress={() => navigation.goBack()} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{sel ? `${sel.size} selected` : f.name}</Text>
            <T v="caption">{sel ? 'Tap to pick' : `${members.length} ${members.length === 1 ? 'person' : 'people'}`}</T>
          </View>
          {sel ? <Button title="Take out" size="sm" kind="tonal" Icon={FolderMinus} disabled={!sel.size} onPress={() => out(members.filter((c) => sel.has(c.id)))} />
            : <IconBtn Icon={Pencil} label="Edit folder" onPress={() => setEdit(true)} />}
        </View>
      </View>
      <FlatList data={members} keyExtractor={(c) => c.id} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
        ListHeaderComponent={
          <View style={{ marginTop: 6, marginBottom: 16 }}>
            <FolderArt w={Math.min(width, 520) - 40} h={184} shade={Math.max(0, folders.indexOf(f))} people={members} id={'big' + f.id} pocket={0.46} face={34}>
              <View style={{ flex: 1, padding: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}><Icon size={22} color="#fff" strokeWidth={2.2} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 22, color: '#fff', letterSpacing: -0.4 }}>{f.name}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.7)', marginTop: 2 }}>{members.length ? (members.length === 1 ? '1 person' : `${members.length} people`) : 'Empty for now'}</Text>
                </View>
              </View>
            </FolderArt>
            {members.length > 0 && <T v="caption" style={{ marginTop: 10, marginLeft: 4 }}>Long-press people to take them out of {f.name}</T>}
          </View>
        }
        ListEmptyComponent={<Card style={{ alignItems: 'center', gap: 8 }}><T v="title">No one here yet</T><T v="caption">Add people from your contacts.</T></Card>}
        renderItem={({ item: c, index: i }) => {
          const on = sel?.has(c.id);
          return (
            <Pressable onPress={() => { tap(); sel ? setSel(new Set(on ? [...sel].filter((x) => x !== c.id) : [...sel, c.id])) : navigation.navigate('Contact', { id: c.id }); }}
              onLongPress={() => { tap(); setSel(new Set([...(sel ?? []), c.id])); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: on ? '#EEF1FA' : C.surface,
                borderTopLeftRadius: i === 0 ? 14 : 0, borderTopRightRadius: i === 0 ? 14 : 0, borderBottomLeftRadius: i === members.length - 1 ? 14 : 0, borderBottomRightRadius: i === members.length - 1 ? 14 : 0,
                borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              {on ? <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Check size={20} color="#fff" strokeWidth={3} /></View> : <ContactAvatar c={c} />}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{c.name}</Text>
                <T v="caption" numberOfLines={1}>{c.company || c.phones[0]?.number || ''}</T>
              </View>
              {!sel && c.phones[0] && <CallBtn onPress={() => callNumber(c.phones[0].number)} label={`Call ${c.name}`} />}
            </Pressable>
          );
        }} />
      {!sel && (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 24 }}>
          <Button title="Add people" Icon={UserPlus} onPress={() => { setQ(''); setPick(new Set()); setAdding(true); }} />
        </View>
      )}

      <Sheet visible={adding} onClose={() => setAdding(false)} title={`Add to ${f.name}`} sub={pick.size ? `${pick.size} picked` : 'Tap people to pick them'}
        footer={<Button title={pick.size ? `Add ${pick.size}` : 'Pick people'} disabled={!pick.size} onPress={() => { s.setFolder(contacts.filter((c) => pick.has(c.id)).map((c) => c.lookup), f.id, true); thud(); setAdding(false); }} />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 2, borderBottomColor: q ? C.navy : C.line, marginBottom: 8 }}>
          <Search size={17} color={C.ink3} strokeWidth={2.4} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor="#B8BDCC" underlineColorAndroid="transparent" style={[inputStyle, { flex: 1, height: 42, fontSize: 15 }]} />
        </View>
        {others.slice(0, 300).map((c) => {
          const on = pick.has(c.id);
          return (
            <Pressable key={c.id} onPress={() => { tap(); const n = new Set(pick); on ? n.delete(c.id) : n.add(c.id); setPick(n); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
              <ContactAvatar c={c} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="title" numberOfLines={1}>{c.name}</T>
                <T v="caption" numberOfLines={1}>{c.phones[0]?.number ?? ''}</T>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.navy : 'transparent', borderWidth: on ? 0 : 2, borderColor: '#B5BDD0' }}>
                {on && <Check size={14} color="#fff" strokeWidth={3} />}
              </View>
            </Pressable>
          );
        })}
      </Sheet>
      <FolderSheet folder={edit ? f : null} onClose={() => { setEdit(false); if (!(s.folders ?? []).some((x) => x.id === f.id)) navigation.goBack(); }} />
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
