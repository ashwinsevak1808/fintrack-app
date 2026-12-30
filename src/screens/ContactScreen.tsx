import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { ArrowDownLeft, ArrowUpRight, Mail, MessageCircle, MessageSquareText, Pencil, Phone, PhoneMissed, Plus, Star, Trash2, UserPlus } from 'lucide-react-native';
import { C, F, NAVY } from '../theme';
import { fmtDay } from '../lib/format';
import { Contact, addOnPhone, callNumber, digits, fmtDuration, isSample, mail, openOnPhone, remove, setStarred, textNumber, useContacts, whatsApp } from '../lib/contacts';
import { useStore } from '../store';
import { Amt, BackButton, Card, Chip, IconBtn, T, inputStyle, tap, thud, useRupees } from '../ui/kit';
import { ConfirmSheet } from '../ui/ds';
import { ContactAvatar, FolderSheet, folderIcon, newFolder, useFolders } from '../ui/contactsui';
import { CALL_WORD } from './ContactsScreen';

export function ContactScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const { contacts, calls } = useContacts();
  const { folders, of, noteOf, infoOf } = useFolders();
  const want = route.params?.number ? digits(route.params.number) : '';
  const c: Contact | undefined = contacts.find((x) => x.id === route.params?.id) ?? (want ? contacts.find((x) => x.phones.some((p) => digits(p.number) === want)) : undefined);
  const number: string | undefined = c?.phones[0]?.number ?? route.params?.number;
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState('');
  const [ask, setAsk] = useState(false);
  const [editFolder, setEditFolder] = useState<ReturnType<typeof newFolder> | null>(null);
  const [relation, setRelation] = useState('');
  const [role, setRole] = useState('');
  useEffect(() => { if (c) { setNote(noteOf(c) ?? ''); const i = infoOf(c); setRelation(i.relation ?? ''); setRole(i.role ?? ''); } }, [c?.id]);

  const name = c?.name || number || 'Unknown';
  const mine = new Set((c?.phones ?? (number ? [{ number }] : [])).map((p) => digits(p.number)));
  const history = calls.filter((k) => mine.has(digits(k.number))).slice(0, 8);
  const inFolders = c ? of(c) : [];

  // Money with this person, matched by name.
  const nl = (c?.name ?? '').trim().toLowerCase();
  const same = (p?: string) => !!p && nl.length >= 3 && (p.trim().toLowerCase() === nl || nl.startsWith(p.trim().toLowerCase() + ' ') || p.trim().toLowerCase().startsWith(nl + ' '));
  const loans = s.loans.filter((l) => same(l.person));
  const owedToMe = loans.filter((l) => l.dir === 'lent').reduce((x, l) => x + l.amount - l.returned, 0);
  const iOwe = loans.filter((l) => l.dir === 'borrowed').reduce((x, l) => x + l.amount - l.returned, 0);
  const entries = s.tx.filter((t) => same(t.person) || (nl.length >= 4 && t.title.toLowerCase().includes(nl))).sort((a, b) => b.date.localeCompare(a.date));

  const action = (Icon: any, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: label === 'Call' ? C.navy : NAVY[50], alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={label === 'Call' ? '#fff' : C.navy} strokeWidth={2.3} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.ink }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ backgroundColor: C.navy, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, paddingBottom: 46 }}>
          <SafeAreaView edges={['top']}>
            <View style={{ height: 60, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <BackButton dark onPress={() => navigation.goBack()} />
              <View style={{ flex: 1 }} />
              {c && <IconBtn Icon={Star} tone="dark" active={c.starred} label={c.starred ? 'Remove from favourites' : 'Add to favourites'} onPress={() => setStarred(c, !c.starred)} />}
              {c && !isSample && <IconBtn Icon={Pencil} tone="dark" label="Edit on phone" onPress={() => openOnPhone(c, true)} />}
            </View>
          </SafeAreaView>
          <View style={{ alignItems: 'center', paddingHorizontal: 24, gap: 8 }}>
            <View style={{ padding: 3, borderRadius: 54, backgroundColor: 'rgba(255,255,255,0.16)' }}><ContactAvatar c={c} name={name} size={96} /></View>
            <Text numberOfLines={2} style={{ fontFamily: F.bold, fontSize: 24, letterSpacing: -0.5, color: '#fff', textAlign: 'center', marginTop: 4 }}>{name}</Text>
            {c?.company || c?.job ? <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>{[c.job, c.company].filter(Boolean).join(' · ')}</Text> : null}
            {!c && <Text style={{ fontFamily: F.semi, fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>Not in your contacts</Text>}
            {inFolders.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 4 }}>
                {inFolders.map((f) => {
                  const I = folderIcon(f.icon);
                  return (
                    <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.16)' }}>
                      <I size={12} color="#fff" strokeWidth={2.4} />
                      <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: '#fff' }}>{f.name}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: -30, gap: 14 }}>
          <Card style={{ flexDirection: 'row', paddingVertical: 14 }} pad={8}>
            {number ? [
              action(Phone, 'Call', () => callNumber(number)),
              action(MessageSquareText, 'Message', () => textNumber(number)),
              action(MessageCircle, 'WhatsApp', () => whatsApp(number)),
              c?.emails[0] ? action(Mail, 'Email', () => mail(c.emails[0])) : !c && !isSample ? action(UserPlus, 'Save', () => addOnPhone('', number)) : null,
            ] : <T v="label" style={{ padding: 8 }}>No phone number saved for this contact.</T>}
          </Card>

          {c && c.phones.length > 0 && (
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {c.phones.map((p, i) => (
                <Pressable key={p.number} onPress={() => { tap(); callNumber(p.number); }} onLongPress={async () => { await Clipboard.setStringAsync(p.number); thud(); setCopied(p.number); setTimeout(() => setCopied(''), 1500); }}
                  accessibilityRole="button" accessibilityLabel={`Call ${p.number}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <T v="caption">{copied === p.number ? 'Copied' : p.label || 'Phone'}</T>
                    <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, marginTop: 1, letterSpacing: 0.2 }}>{p.number}</Text>
                  </View>
                  <Pressable onPress={() => { tap(); whatsApp(p.number); }} hitSlop={6} accessibilityLabel={`WhatsApp ${p.number}`}
                    style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}>
                    <MessageCircle size={16} color={C.navy} strokeWidth={2.4} />
                  </Pressable>
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
                    <Phone size={16} color="#fff" strokeWidth={2.4} />
                  </View>
                </Pressable>
              ))}
              {c.emails.map((e) => (
                <Pressable key={e} onPress={() => { tap(); mail(e); }} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
                  <T v="caption">Email</T>
                  <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, marginTop: 1 }}>{e}</Text>
                </Pressable>
              ))}
            </Card>
          )}

          {c && (
            <Card style={{ gap: 12 }}>
              <T v="title">Folders</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {folders.map((f) => {
                  const on = inFolders.some((x) => x.id === f.id);
                  return <Chip key={f.id} label={f.name} Icon={folderIcon(f.icon)} on={on} onPress={() => s.setFolder(on ? [c.lookup, ...c.lookup.split('.')] : [c.lookup], f.id, !on)} />;
                })}
                <Chip label="New folder" Icon={Plus} onPress={() => setEditFolder(newFolder())} />
              </View>
            </Card>
          )}

          {c && (
            <Card style={{ gap: 6 }}>
              <T v="title">On the call screen</T>
              <T v="caption" style={{ marginTop: 4 }}>Relation</T>
              <TextInput value={relation} onChangeText={setRelation} onEndEditing={() => s.setPersonInfo(c.lookup, { relation })} onBlur={() => s.setPersonInfo(c.lookup, { relation })}
                placeholder="Brother-in-law, Manager, Plumber…" placeholderTextColor="#B8BDCC" underlineColorAndroid="transparent" selectionColor={C.navy} style={[inputStyle, { fontSize: 14.5 }]} />
              <T v="caption" style={{ marginTop: 8 }}>Designation</T>
              <TextInput value={role} onChangeText={setRole} onEndEditing={() => s.setPersonInfo(c.lookup, { role })} onBlur={() => s.setPersonInfo(c.lookup, { role })}
                placeholder="Senior Manager · Infosys" placeholderTextColor="#B8BDCC" underlineColorAndroid="transparent" selectionColor={C.navy} style={[inputStyle, { fontSize: 14.5 }]} />
              <T v="caption" style={{ marginTop: 6 }}>Shown big when they call. If empty, the job title saved on the phone is used.</T>
            </Card>
          )}

          {c && (
            <Card style={{ gap: 6 }}>
              <T v="title">Note</T>
              <TextInput value={note} onChangeText={setNote} onEndEditing={() => s.setPersonNote(c.lookup, note)} onBlur={() => s.setPersonNote(c.lookup, note)}
                placeholder="Plumber, comes Sundays. Owes ₹500 from Diwali…" placeholderTextColor="#B8BDCC" multiline underlineColorAndroid="transparent" selectionColor={C.navy}
                style={[inputStyle, { minHeight: 44, fontSize: 14.5, textAlignVertical: 'top' }]} />
              <T v="caption">Kept in FinTrack only, not on the phone's contact.</T>
            </Card>
          )}

          {c && (loans.length > 0 || entries.length > 0) && (
            <Card style={{ gap: 12 }}>
              <T v="title">Money with {c.name.split(' ')[0]}</T>
              {(owedToMe > 0 || iOwe > 0) && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {owedToMe > 0 && <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: C.upBg }}><T v="caption">They owe you</T><Amt style={{ fontFamily: F.bold, fontSize: 18, color: C.up, marginTop: 2 }}>{rs(owedToMe)}</Amt></View>}
                  {iOwe > 0 && <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: C.mist }}><T v="caption">You owe them</T><Amt style={{ fontFamily: F.bold, fontSize: 18, color: C.ink, marginTop: 2 }}>{rs(iOwe)}</Amt></View>}
                </View>
              )}
              {entries.slice(0, 4).map((t) => (
                <Pressable key={t.id} onPress={() => navigation.navigate('Tabs', { screen: 'Activity', params: { focus: t.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="title" numberOfLines={1}>{t.title}</T>
                    <T v="caption">{fmtDay(t.date)}</T>
                  </View>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14, color: t.dir === 'in' ? C.up : C.ink }}>{t.dir === 'in' ? '+' : '−'}{rs(t.amount)}</Amt>
                </Pressable>
              ))}
              <Pressable onPress={() => navigation.navigate('Lending')}><Text style={{ fontFamily: F.bold, fontSize: 13, color: C.navy }}>Money lent & borrowed</Text></Pressable>
            </Card>
          )}

          {history.length > 0 && (
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              <T v="title" style={{ paddingTop: 14, paddingBottom: 4 }}>Calls</T>
              {history.map((k) => {
                const missed = k.type === 'missed' || k.type === 'rejected';
                const I = missed ? PhoneMissed : k.type === 'out' ? ArrowUpRight : ArrowDownLeft;
                const d = new Date(k.date);
                return (
                  <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
                    <I size={15} color={missed ? C.down : C.ink3} strokeWidth={2.4} />
                    <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13.5, color: missed ? C.down : C.ink }}>{CALL_WORD[k.type]}{k.duration ? ` · ${fmtDuration(k.duration)}` : ''}</Text>
                    <T v="caption">{d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, {d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</T>
                  </View>
                );
              })}
            </Card>
          )}

          {c && (
            <Pressable onPress={() => setAsk(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44 }}>
              <Trash2 size={16} color={C.down} strokeWidth={2.4} />
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.down }}>Delete contact</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <FolderSheet folder={editFolder} onClose={() => setEditFolder(null)} />
      <ConfirmSheet visible={ask} onClose={() => setAsk(false)} title={`Delete ${name}?`}
        sub="Removed from this phone, and from your Google account if contacts sync there. A backup file is kept in FinTrack first."
        onConfirm={async () => { if (c) { await remove([c]).catch(() => {}); navigation.goBack(); } }} />
    </View>
  );
}
