import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowLeft, BookOpen, EllipsisVertical, ExternalLink, FolderPlus, Mail, MessageCircle, MessageSquareText, Pencil, Phone, Share2, Star, Trash2, UserPlus, Video,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useStore } from '../store';
import { fmtDay } from '../lib/format';
import { Contact, digits, isSample, mail, openOnPhone, placeCall, setLabel, setStarred, textNumber, videoCall, whatsApp } from '../lib/contacts';
import { Amt, tap, thud, useRupees } from '../ui/kit';
import { useFolders } from '../ui/contactsui';
import { usePal } from './theme';
import { Btn, CScreen, Card, Face, FolderDot, Txt, toast } from './ui';
import { DeleteDialog, MenuSheet, SaveToSheet } from './sheets';
import { clock, hm, subLine, talked, useBook } from './data';
import { CALL_WORD, DirIcon } from './Calls';
import { errText, useDelete } from './People';

const pretty = (n: string) => {
  const d = n.replace(/[^\d+]/g, '');
  if (/^\+91\d{10}$/.test(d)) return `+91 ${d.slice(3, 8)} ${d.slice(8)}`;
  if (/^\d{10}$/.test(d)) return `${d.slice(0, 5)} ${d.slice(5)}`;
  return n;
};

export function ContactPage({ navigation, route }: any) {
  const p = usePal();
  const s = useStore();
  const rs = useRupees();
  const { contacts, calls, labels, main } = useBook();
  const { noteOf } = useFolders();
  const want = route.params?.number ? digits(route.params.number) : '';
  const c: Contact | undefined = contacts.find((x) => x.id === route.params?.id) ?? (want ? contacts.find((x) => x.phones.some((ph) => digits(ph.number) === want)) : undefined);
  const number: string | undefined = c?.phones[0]?.number ?? route.params?.number;
  const [menu, setMenu] = useState(false);
  const [folders, setFolders] = useState(false);
  const [del, setDel] = useState<Contact[] | null>(null);
  const doDelete = useDelete(toast);

  const nums = new Set((c?.phones ?? (number ? [{ number }] : [])).map((x) => digits(x.number)));
  const history = useMemo(() => calls.filter((k) => nums.has(digits(k.number))), [calls, c?.id, number]);
  const months = useMemo(() => {
    const now = new Date();
    const out = Array.from({ length: 12 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); return { y: d.getFullYear(), m: d.getMonth(), n: 0 }; });
    for (const k of history) { const d = new Date(k.date); const b = out.find((x) => x.y === d.getFullYear() && x.m === d.getMonth()); if (b) b.n++; }
    return out;
  }, [history]);
  const talk = history.filter(talked).reduce((a, k) => a + k.duration, 0);
  const inFolders = c ? labels(c) : [];
  const shared = !!c && !!main && !c.mine;
  const name = c?.name || (number ? pretty(number) : 'Unknown');
  const oldNote = c ? noteOf(c) : undefined;

  // Money with this person, matched by name.
  const nl = (c?.name ?? '').trim().toLowerCase();
  const same = (x?: string) => !!x && nl.length >= 3 && (x.trim().toLowerCase() === nl || nl.startsWith(x.trim().toLowerCase() + ' ') || x.trim().toLowerCase().startsWith(nl + ' '));
  const loans = s.loans.filter((l) => same(l.person));
  const owedToMe = loans.filter((l) => l.dir === 'lent').reduce((x, l) => x + l.amount - l.returned, 0);
  const iOwe = loans.filter((l) => l.dir === 'borrowed').reduce((x, l) => x + l.amount - l.returned, 0);
  const entries = c ? s.tx.filter((t) => same(t.person) || (nl.length >= 4 && t.title.toLowerCase().includes(nl))).sort((a, b) => b.date.localeCompare(a.date)) : [];

  const edit = () => navigation.navigate('ContactEdit', { id: c?.id, number: c ? undefined : number });
  const star = async () => { if (!c) return; try { await setStarred(c, !c.starred); thud(); } catch (e) { toast({ text: errText(e) }); } };
  const setFolderList = async (paths: string[]) => {
    setFolders(false);
    if (!c) return;
    try {
      for (const l of inFolders.filter((l) => !paths.some((x) => x.toLowerCase() === l.toLowerCase()))) await setLabel([c], l, false);
      for (const t of paths.filter((x) => !inFolders.some((l) => l.toLowerCase() === x.toLowerCase()))) await setLabel([c], t, true);
      thud();
    } catch (e) { toast({ text: errText(e) }); }
  };

  const action = (Icon: LucideIcon, label: string, onPress: () => void, main?: boolean) => (
    <Pressable key={label} onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 7, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: main ? p.accent : p.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={main ? '#fff' : p.ink} strokeWidth={2.3} />
      </View>
      <Txt s={12} w="bold" c={p.ink2}>{label}</Txt>
    </Pressable>
  );
  const max = Math.max(1, ...months.map((m) => m.n));

  return (
    <CScreen>
      <View style={{ height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn Icon={ArrowLeft} label="Back" onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }} />
        <Btn Icon={c ? Pencil : UserPlus} label={c ? 'Edit' : 'Save contact'} onPress={edit} />
        {c ? <Btn Icon={EllipsisVertical} label="More" onPress={() => setMenu(true)} /> : null}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <View style={{ alignItems: 'center', paddingTop: 4 }}>
          <Face c={c} name={c?.name || number} size={96} />
          <Txt s={27} w="heavy" style={{ marginTop: 14, textAlign: 'center', letterSpacing: -0.8 }}>{name}</Txt>
          <Txt s={14} w="semi" c={p.ink2} style={{ marginTop: 3, textAlign: 'center' }}>{c ? subLine(c) : 'Not saved'}</Txt>
          {(inFolders.length > 0 || c?.relation || shared || c?.starred) && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 12 }}>
              {c?.starred ? <View style={{ height: 30, borderRadius: 15, paddingHorizontal: 10, backgroundColor: p.surface, flexDirection: 'row', alignItems: 'center', gap: 5 }}><Star size={13} color="#F5A524" fill="#F5A524" /><Txt s={12.5} w="bold">Favourite</Txt></View> : null}
              {inFolders.map((f) => (
                <Pressable key={f} onPress={() => { tap(); navigation.navigate('ContactFolder', { path: f }); }} style={{ height: 30, borderRadius: 15, paddingHorizontal: 11, backgroundColor: p.surface, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <FolderDot path={f} /><Txt s={12.5} w="bold">{f.replace(/ \/ /g, ' › ')}</Txt>
                </Pressable>
              ))}
              {c?.relation ? <View style={{ height: 30, borderRadius: 15, paddingHorizontal: 11, backgroundColor: p.ink, justifyContent: 'center' }}><Txt s={12.5} w="heavy" c={p.bg}>{c.relation}</Txt></View> : null}
              {shared ? <View style={{ height: 30, borderRadius: 15, paddingHorizontal: 11, backgroundColor: p.s2, justifyContent: 'center' }}><Txt s={12.5} w="bold" c={p.ink2}>Shared · read only</Txt></View> : null}
            </View>
          )}
        </View>

        {number ? (
          <View style={{ flexDirection: 'row', marginTop: 22 }}>
            {action(Phone, 'Call', () => placeCall(number), true)}
            {action(MessageCircle, 'Message', () => textNumber(number))}
            {action(MessageSquareText, 'WhatsApp', () => whatsApp(number))}
            {action(Video, 'Video', () => videoCall(number))}
            {action(BookOpen, 'Diary', () => toast({ text: 'The contact diary comes in the next build.' }))}
          </View>
        ) : null}

        <Card style={{ marginTop: 20 }}>
          {(c?.phones ?? (number ? [{ number, label: 'Mobile' }] : [])).map((ph, i) => (
            <Pressable key={ph.number + i} onPress={() => { tap(); placeCall(ph.number); }} onLongPress={async () => { tap(); await Clipboard.setStringAsync(ph.number); toast({ text: 'Number copied.' }); }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 62, borderTopWidth: i ? 1 : 0, borderTopColor: p.line, backgroundColor: pressed ? p.press : 'transparent' })}>
              <Phone size={19} color={p.ink2} strokeWidth={2.2} />
              <View style={{ flex: 1 }}>
                <Txt s={16} w="bold">{pretty(ph.number)}</Txt>
                <Txt s={12} c={p.ink3}>{ph.label || 'Mobile'}</Txt>
              </View>
              <Btn Icon={MessageCircle} label={`Message ${ph.number}`} size={38} bg={p.s2} onPress={() => textNumber(ph.number)} />
            </Pressable>
          ))}
          {(c?.emails ?? []).map((e, i) => (
            <Pressable key={e + i} onPress={() => mail(e)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 56, borderTopWidth: 1, borderTopColor: p.line }}>
              <Mail size={19} color={p.ink2} strokeWidth={2.2} />
              <Txt s={15} w="bold" lines={1} style={{ flex: 1 }}>{e}</Txt>
            </Pressable>
          ))}
        </Card>

        {history.length > 0 && (
          <Card style={{ marginTop: 12, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Txt s={16} w="heavy" style={{ flex: 1 }}>Calls together</Txt>
              <Txt s={12.5} w="bold" c={p.ink3}>{history.length} calls · {hm(talk)}</Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 64, marginTop: 14 }}>
              {months.map((m, i) => <View key={i} style={{ flex: 1, height: Math.max(4, (m.n / max) * 64), borderRadius: 4, backgroundColor: i === 11 ? p.accent : m.n ? p.accentSoft : p.s2 }} />)}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <Txt s={11} c={p.ink3}>{new Date(months[0].y, months[0].m).toLocaleDateString('en-IN', { month: 'short' })}</Txt>
              <Txt s={11} c={p.ink3}>{new Date(months[11].y, months[11].m).toLocaleDateString('en-IN', { month: 'short' })}</Txt>
            </View>
            <View style={{ marginTop: 10 }}>
              {history.slice(0, 4).map((k) => (
                <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: p.line }}>
                  <DirIcon type={k.type} p={p} />
                  <Txt s={13.5} w="bold" c={k.type === 'missed' ? p.red : p.ink} style={{ flex: 1 }}>{CALL_WORD[k.type]}{k.duration ? ` · ${hm(k.duration)}` : ''}</Txt>
                  <Txt s={12} c={p.ink3}>{new Date(k.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, {clock(k.date)}</Txt>
                </View>
              ))}
            </View>
          </Card>
        )}

        {c && (
          <Pressable onPress={edit}>
            <Card style={{ marginTop: 12, padding: 16 }}>
              <Txt s={12.5} w="bold" c={p.ink3}>Note</Txt>
              {c.note ? <Txt s={15} w="bold" style={{ marginTop: 4, lineHeight: 21 }}>{c.note}</Txt>
                : <Txt s={13.5} c={p.ink3} style={{ marginTop: 4 }}>{oldNote ? `Kept in FinTrack: “${oldNote.split('\n')[0]}”. Tap to save it on the contact.` : 'Where they are from, how you know them… The first line shows on the call screen.'}</Txt>}
            </Card>
          </Pressable>
        )}

        {c && (loans.length > 0 || entries.length > 0) && (
          <Card style={{ marginTop: 12, padding: 16, gap: 10 }}>
            <Txt s={16} w="heavy">Money with {c.name.split(' ')[0]}</Txt>
            {(owedToMe > 0 || iOwe > 0) && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {owedToMe > 0 && <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: p.s2 }}><Txt s={12} c={p.ink3}>They owe you</Txt><Amt style={{ fontFamily: 'Geist_800ExtraBold', fontSize: 18, color: p.green, marginTop: 2 }}>{rs(owedToMe)}</Amt></View>}
                {iOwe > 0 && <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: p.s2 }}><Txt s={12} c={p.ink3}>You owe them</Txt><Amt style={{ fontFamily: 'Geist_800ExtraBold', fontSize: 18, color: p.ink, marginTop: 2 }}>{rs(iOwe)}</Amt></View>}
              </View>
            )}
            {entries.slice(0, 4).map((t) => (
              <Pressable key={t.id} onPress={() => navigation.navigate('Tabs', { screen: 'Activity', params: { focus: t.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt s={14} w="bold" lines={1}>{t.title}</Txt>
                  <Txt s={12} c={p.ink3}>{fmtDay(t.date)}</Txt>
                </View>
                <Amt style={{ fontFamily: 'Geist_700Bold', fontSize: 14, color: t.dir === 'in' ? p.green : p.ink }}>{t.dir === 'in' ? '+' : '−'}{rs(t.amount)}</Amt>
              </Pressable>
            ))}
          </Card>
        )}
        {shared ? <Txt s={12.5} c={p.ink3} style={{ textAlign: 'center', marginTop: 16, lineHeight: 18 }}>Only in a shared account, so it is never changed or deleted here. Edit saves your own copy.</Txt> : null}
      </ScrollView>

      <MenuSheet open={menu} onClose={() => setMenu(false)} title={name} items={[
        { Icon: Star, label: c?.starred ? 'Remove from favourites' : 'Add to favourites', onPress: star, hide: shared },
        { Icon: FolderPlus, label: 'Folders', sub: inFolders.length ? inFolders.map((f) => f.split(' / ').pop()).join(', ') : 'In no folder', onPress: () => setFolders(true), hide: shared },
        { Icon: Share2, label: 'Share contact', onPress: () => c && Share.share({ message: [c.name, ...c.phones.map((x) => x.number)].join('\n') }).catch(() => {}) },
        { Icon: ExternalLink, label: "Open in the phone's Contacts", onPress: () => c && openOnPhone(c, false), hide: isSample },
        { Icon: Trash2, label: 'Delete contact', danger: true, onPress: () => c && setDel([c]), hide: shared },
      ]} />
      {c ? <SaveToSheet open={folders} name={c.name} initial={inFolders} company={c.company} onClose={() => setFolders(false)} onDone={setFolderList}
        confirm={(n) => (n ? `Save · ${n} ${n === 1 ? 'folder' : 'folders'}` : 'Save · no folder')} /> : null}
      <DeleteDialog list={del} onCancel={() => setDel(null)} onConfirm={(mine, notes) => { setDel(null); doDelete(mine, notes); navigation.goBack(); }} />
    </CScreen>
  );
}
