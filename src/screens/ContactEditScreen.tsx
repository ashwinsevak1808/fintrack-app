import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, FolderPlus, Minus, Plus, Star } from 'lucide-react-native';
import { C, F } from '../theme';
import { Contact, Draft, PHONE_TYPES, RELATIONS, cleanName, cleanPath, digits, isSample, saveContact, splitName, useContacts } from '../lib/contacts';
import { BackButton, Button, Card, Chip, Field, T, Toggle, tap, thud } from '../ui/kit';
import { FormScroll, KeyboardLift } from '../ui/keyboard';
import { labelIcon, useFolders, useLabels } from '../ui/contactsui';

type PhoneRow = { number: string; type: number; custom?: string };

// Create or edit a contact. Saved to your Google account only, field by field the way Google keeps it.
export function ContactEditScreen({ navigation, route }: any) {
  const { contacts, main } = useContacts();
  const { flat, of } = useLabels(contacts);
  const old = useFolders();
  const c: Contact | undefined = contacts.find((x) => x.id === route.params?.id);
  const [name, setName] = useState('');
  const [given, setGiven] = useState('');
  const [family, setFamily] = useState('');
  const [splitTouched, setSplitTouched] = useState(false);
  const [phones, setPhones] = useState<PhoneRow[]>([{ number: '', type: 2 }]);
  const [labels, setLabels] = useState<string[]>([]);
  const [newPath, setNewPath] = useState('');
  const [company, setCompany] = useState('');
  const [job, setJob] = useState('');
  const [relation, setRelation] = useState('');
  const [nickname, setNickname] = useState('');
  const [note, setNote] = useState('');
  const [starred, setStarred] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (c) {
      // Older builds kept relation, designation and notes in FinTrack only: they fill empty fields.
      const info = old.infoOf(c);
      const oldNote = old.noteOf(c);
      setName(c.name); setGiven(c.given ?? ''); setFamily(c.family ?? ''); setSplitTouched(!!(c.given || c.family));
      setPhones(c.phones.length ? c.phones.map((p) => ({ number: p.number, type: p.type ?? 2, custom: p.custom })) : [{ number: '', type: 2 }]);
      setLabels(of(c)); setCompany(c.company ?? ''); setJob(c.job ?? info.role ?? ''); setRelation(c.relation ?? info.relation ?? '');
      setNickname(c.nickname ?? ''); setNote(c.note ?? oldNote ?? ''); setStarred(c.starred);
    } else if (route.params?.number) setPhones([{ number: route.params.number, type: 2 }]);
  }, [c?.id]);

  // First and last name follow the name until you change them yourself.
  const auto = useMemo(() => splitName(cleanName(name)), [name]);
  const g = splitTouched ? given : auto.given;
  const f = splitTouched ? family : auto.family;
  const clean = cleanName(name);
  const dupe = useMemo(() => {
    const mine = new Set(phones.map((p) => digits(p.number)).filter((d) => d.length >= 7));
    return contacts.find((x) => x.id !== c?.id && x.phones.some((p) => mine.has(digits(p.number))));
  }, [phones, contacts, c?.id]);
  const allLabels = [...new Set([...flat.filter((x) => x.real).map((x) => x.path), ...labels])].sort();

  const save = async () => {
    setErr('');
    if (!clean) { setErr('A name is needed.'); return; }
    if (!main && !isSample) { setErr('Pick your Google account first (Contacts › Accounts). FinTrack saves only there.'); return; }
    const d: Draft = {
      id: c?.id, name: clean, given: g.trim(), family: f.trim(),
      phones: phones.filter((p) => digits(p.number).length >= 3).map((p) => ({ ...p, number: p.number.trim() })),
      company: company.trim(), job: job.trim(), relation: relation.trim(), nickname: nickname.trim(), note: note.trim(), starred,
      groups: [...new Set([...labels, ...(newPath.trim() ? [cleanPath(newPath)] : [])])],
    };
    setBusy(true);
    try {
      const id = await saveContact(d);
      thud();
      if (c) navigation.goBack(); else navigation.replace('Contact', { id });
    } catch (e: any) { setErr(e?.message?.includes('Permission') ? 'FinTrack is not allowed to change contacts. Allow “Contacts” for FinTrack in the phone settings.' : e?.message ?? 'Could not save.'); }
    finally { setBusy(false); }
  };

  const setPhone = (i: number, p: Partial<PhoneRow>) => setPhones((cur) => cur.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const section = (title: string, children: React.ReactNode, sub?: string) => (
    <Card style={{ gap: 14 }}>
      <View><T v="title">{title}</T>{sub ? <T v="caption" style={{ marginTop: 2 }}>{sub}</T> : null}</View>
      {children}
    </Card>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardLift style={{ flex: 1 }}>
        <View style={{ height: 60, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton onPress={() => navigation.goBack()} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{c ? 'Edit contact' : 'New contact'}</Text>
            <T v="caption" numberOfLines={1}>{main ? `Saved in ${main}` : isSample ? 'Preview' : 'Pick your account first'}</T>
          </View>
          <Pressable onPress={() => { tap(); setStarred(!starred); }} accessibilityRole="switch" accessibilityState={{ checked: starred }} accessibilityLabel="Favourite"
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: starred ? C.navy : C.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Star size={18} color={starred ? '#FFD166' : C.ink} fill={starred ? '#FFD166' : 'none'} strokeWidth={2.3} />
          </Pressable>
        </View>
        <FormScroll contentContainerStyle={{ padding: 20, paddingTop: 6, gap: 14, paddingBottom: 30 }}>
          {c && !c.mine && main ? (
            <View style={{ padding: 12, borderRadius: 10, backgroundColor: C.mist }}>
              <T v="caption" style={{ color: C.navy, fontFamily: F.semi }}>This contact is only in {c.accounts.join(', ')}. Saving makes your own copy in {main} and links the two; the shared one stays exactly as it is.</T>
            </View>
          ) : null}

          {section('Name', <>
            <Field label="Full name" value={name} onChangeText={setName} placeholder="Archil Chaturvedi" caps="words" />
            {clean && clean !== name.trim() ? (
              <Pressable onPress={() => { tap(); setName(clean); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6 }}>
                <Check size={13} color={C.navy} strokeWidth={2.8} />
                <T v="caption" style={{ color: C.navy, fontFamily: F.semi }}>Saved as “{clean}”{/[([{]/.test(name) ? ' (tags in brackets go to Organization or Relation)' : ''}</T>
              </Pressable>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}><Field label="First name" value={g} onChangeText={(v) => { if (!splitTouched) setFamily(f); setSplitTouched(true); setGiven(v); }} placeholder="Dr. Ramesh" caps="words" /></View>
              <View style={{ flex: 1 }}><Field label="Last name" value={f} onChangeText={(v) => { if (!splitTouched) setGiven(g); setSplitTouched(true); setFamily(v); }} placeholder="Optional" caps="words" /></View>
            </View>
            <Field label="Nickname" value={nickname} onChangeText={setNickname} placeholder="Archu" caps="words" hint={nickname.trim() ? `Shows as “aka ${nickname.trim()}”` : undefined} />
          </>)}

          {section('Phone', <>
            {phones.map((p, i) => (
              <View key={i} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
                  <View style={{ flex: 1 }}><Field label={i ? `Number ${i + 1}` : 'Number'} value={p.number} onChangeText={(v) => setPhone(i, { number: v })} placeholder="+91 98765 43210" keyboard="phone-pad" /></View>
                  {phones.length > 1 && (
                    <Pressable onPress={() => { tap(); setPhones(phones.filter((_, k) => k !== i)); }} accessibilityLabel="Remove number" hitSlop={6}
                      style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                      <Minus size={16} color={C.ink} strokeWidth={2.6} />
                    </Pressable>
                  )}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {PHONE_TYPES.map(([t, l]) => <Chip key={t} label={l} on={p.type === t} onPress={() => setPhone(i, { type: t })} />)}
                </View>
              </View>
            ))}
            {dupe ? <T v="caption" style={{ color: C.navy }}>{dupe.name} already has this number. Save anyway, or open {dupe.name.split(' ')[0]} instead.</T> : null}
            <Button title="Add another number" kind="tonal" size="md" Icon={Plus} onPress={() => setPhones([...phones, { number: '', type: 2 }])} />
          </>, 'Keep +91 or +44. Calls are matched on the last 10 digits.')}

          {section('Work', <>
            <Field label="Organization" value={company} onChangeText={setCompany} placeholder="Idealake, ICICI Lombard, Chandrabhan Sharma College…" caps="words" />
            <Field label="Designation" value={job} onChangeText={setJob} placeholder="React Developer, Teacher, Client, Trainer…" caps="words" />
            {(job.trim() || company.trim()) ? <T v="caption">On the call screen: {[job.trim(), company.trim()].filter(Boolean).join(' · ')}</T> : null}
          </>)}

          {section('Relation', <>
            <Field label="Relation" value={relation} onChangeText={setRelation} placeholder="Mother, Bade Papa, Doctor / Landlord…" caps="words" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {RELATIONS.map((r) => <Chip key={r} label={r} on={relation.trim().toLowerCase() === r.toLowerCase()} onPress={() => setRelation(relation.trim().toLowerCase() === r.toLowerCase() ? '' : r)} />)}
            </View>
          </>, 'A small badge on the contact and the call screen.')}

          {section('Folders', <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {allLabels.map((t) => {
                const on = labels.includes(t);
                return <Chip key={t} label={t.replace(/ \/ /g, ' › ')} Icon={labelIcon(t)} on={on} onPress={() => setLabels(on ? labels.filter((x) => x !== t) : [...labels, t])} />;
              })}
            </View>
            <Field label="New folder" value={newPath} onChangeText={setNewPath} placeholder="Work / Neemo  or  Friends" caps="words"
              hint={newPath.trim() ? `Makes “${cleanPath(newPath)}”${cleanPath(newPath).includes(' / ') ? ', a folder inside ' + cleanPath(newPath).split(' / ').slice(0, -1).join(' › ') : ''}` : 'Use “ / ” to put a folder inside another'}
              right={newPath.trim() ? (
                <Pressable onPress={() => { tap(); const p = cleanPath(newPath); if (p && !labels.includes(p)) setLabels([...labels, p]); setNewPath(''); }} hitSlop={8}>
                  <FolderPlus size={18} color={C.navy} strokeWidth={2.4} />
                </Pressable>
              ) : undefined} />
          </>, 'Your Google Contacts labels. Always also in My Contacts.')}

          {section('Note', <>
            <Field label="Note" value={note} onChangeText={setNote} placeholder="Sipur · 2024 batch · Room rent owner in Mumbai" multiline caps="sentences" />
            <T v="caption">The first line shows quietly on the call screen. Notes you type after a call are added at the end.</T>
          </>)}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 }}>
            <View style={{ flex: 1 }}><T v="title">Favourite</T><T v="caption">Pinned at the top and in the quick-dial row</T></View>
            <Toggle value={starred} onChange={setStarred} label="Favourite" />
          </View>
          {err ? <T v="label" style={{ color: C.down }}>{err}</T> : null}
        </FormScroll>
        <View style={{ paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 }}>
          <Button title={busy ? 'Saving…' : c ? 'Save changes' : 'Save contact'} disabled={busy || !clean} onPress={save} />
        </View>
      </KeyboardLift>
    </SafeAreaView>
  );
}
