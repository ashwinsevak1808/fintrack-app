import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import type { KeyboardTypeOptions } from 'react-native';
import { Check, ChevronRight, Minus, Plus, X } from 'lucide-react-native';
import { Contact, Draft, PHONE_TYPES, RELATIONS, cleanName, digits, isSample, saveContact, splitName } from '../lib/contacts';
import { tap, thud } from '../ui/kit';
import { FormScroll, KeyboardLift } from '../ui/keyboard';
import { useFolders } from '../ui/contactsui';
import { FF, usePal } from './theme';
import { Btn, CScreen, Card, Face, FolderDot, Pill, Primary, Txt } from './ui';
import { SaveToSheet } from './sheets';
import { useBook } from './data';
import { errText } from './People';

type PhoneRow = { number: string; type: number; custom?: string };

function Field({ label, value, onChange, placeholder, keyboard, caps = 'words', multiline, autoFocus }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; keyboard?: KeyboardTypeOptions; caps?: 'words' | 'sentences' | 'none'; multiline?: boolean; autoFocus?: boolean;
}) {
  const p = usePal();
  return (
    <View style={{ flex: 1 }}>
      <Txt s={12} w="bold" c={p.ink3} style={{ marginBottom: 6, marginLeft: 2 }}>{label}</Txt>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.ink3} keyboardType={keyboard} autoCapitalize={caps} multiline={multiline} autoFocus={autoFocus}
        style={{ minHeight: 50, borderRadius: 14, backgroundColor: p.s2, paddingHorizontal: 14, paddingVertical: multiline ? 12 : 0, fontFamily: FF.bold, fontSize: 15.5, color: p.ink, textAlignVertical: multiline ? 'top' : 'center', outlineStyle: 'none' } as any} />
    </View>
  );
}

// Create or edit a contact: saved only to your Google account. A new contact then goes to "Save to…".
export function EditContact({ navigation, route }: any) {
  const p = usePal();
  const { contacts, main, labels: labelsOf } = useBook();
  const old = useFolders();
  const c: Contact | undefined = contacts.find((x) => x.id === route.params?.id);
  const [name, setName] = useState('');
  const [given, setGiven] = useState('');
  const [family, setFamily] = useState('');
  const [splitTouched, setSplitTouched] = useState(false);
  const [phones, setPhones] = useState<PhoneRow[]>([{ number: '', type: 2 }]);
  const [labels, setLabels] = useState<string[]>([]);
  const [company, setCompany] = useState('');
  const [job, setJob] = useState('');
  const [relation, setRelation] = useState('');
  const [nickname, setNickname] = useState('');
  const [note, setNote] = useState('');
  const [starred, setStarred] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<'new' | 'edit' | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (c) {
      const info = old.infoOf(c);
      const oldNote = old.noteOf(c);
      setName(c.name); setGiven(c.given ?? ''); setFamily(c.family ?? ''); setSplitTouched(!!(c.given || c.family));
      const ph: PhoneRow[] = c.phones.map((x) => ({ number: x.number, type: x.type ?? 2, custom: x.custom }));
      if (route.params?.addNumber && !ph.some((x) => digits(x.number) === digits(route.params.addNumber))) ph.push({ number: route.params.addNumber, type: 2 });
      setPhones(ph.length ? ph : [{ number: '', type: 2 }]);
      setLabels(labelsOf(c)); setCompany(c.company ?? ''); setJob(c.job ?? info.role ?? ''); setRelation(c.relation ?? info.relation ?? '');
      setNickname(c.nickname ?? ''); setNote(c.note ?? oldNote ?? ''); setStarred(c.starred);
      setMore(!!(c.nickname || c.given || c.family));
    } else if (route.params?.number) setPhones([{ number: route.params.number, type: 2 }]);
  }, [c?.id]);

  const auto = useMemo(() => splitName(cleanName(name)), [name]);
  const g = splitTouched ? given : auto.given;
  const f = splitTouched ? family : auto.family;
  const clean = cleanName(name);
  const dupe = useMemo(() => {
    const mine = new Set(phones.map((x) => digits(x.number)).filter((d) => d.length >= 7));
    return contacts.find((x) => x.id !== c?.id && x.phones.some((ph) => mine.has(digits(ph.number))));
  }, [phones, contacts, c?.id]);

  const save = async (groups: string[]) => {
    setErr('');
    if (!clean) { setErr('A name is needed.'); return; }
    if (!main && !isSample) { setErr('Pick your Google account first (Contacts › ⋮ › Your Google account). FinTrack saves only there.'); return; }
    const d: Draft = {
      id: c?.id, name: clean, given: g.trim(), family: f.trim(),
      phones: phones.filter((x) => digits(x.number).length >= 3).map((x) => ({ ...x, number: x.number.trim() })),
      company: company.trim(), job: job.trim(), relation: relation.trim(), nickname: nickname.trim(), note: note.trim(), starred, groups,
    };
    setBusy(true);
    try {
      const id = await saveContact(d);
      thud();
      if (c) navigation.goBack(); else navigation.replace('Contact', { id });
    } catch (e) { setErr(errText(e)); }
    finally { setBusy(false); }
  };
  const onSave = () => {
    if (!clean) { setErr('A name is needed.'); return; }
    if (c) save(labels); else setPick('new');
  };
  const setPhone = (i: number, v: Partial<PhoneRow>) => setPhones((cur) => cur.map((x, k) => (k === i ? { ...x, ...v } : x)));

  return (
    <CScreen edges={['top', 'bottom']}>
      <KeyboardLift style={{ flex: 1 }}>
        <View style={{ height: 62, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Btn Icon={X} label="Close" onPress={() => navigation.goBack()} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt s={20} w="heavy" lines={1}>{c ? 'Edit contact' : 'New contact'}</Txt>
            <Txt s={11.5} c={p.ink3} lines={1}>{main ? `Saved in ${main}` : isSample ? 'Preview' : 'Pick your account first'}</Txt>
          </View>
          <Pressable onPress={onSave} disabled={busy} accessibilityRole="button" accessibilityLabel="Save"
            style={({ pressed }) => ({ height: 40, borderRadius: 20, paddingHorizontal: 18, backgroundColor: p.accent, justifyContent: 'center', opacity: busy || !clean ? 0.5 : pressed ? 0.8 : 1 })}>
            <Txt s={14.5} w="heavy" c="#fff">{busy ? 'Saving…' : 'Save'}</Txt>
          </Pressable>
        </View>
        <FormScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 12 }}>
          {c && !c.mine && main ? (
            <View style={{ padding: 12, borderRadius: 14, backgroundColor: p.accentSoft }}>
              <Txt s={12.5} c={p.ink}>This contact is only in a shared account. Saving makes your own copy in {main} and links the two; the shared one stays exactly as it is.</Txt>
            </View>
          ) : null}
          <View style={{ alignItems: 'center', marginVertical: 4 }}><Face c={c} name={clean || name} size={80} /></View>

          <Card style={{ padding: 14, gap: 12 }}>
            <Field label="Name" value={name} onChange={setName} placeholder="Rohan Mehta" autoFocus={!c} />
            {clean && clean !== name.trim() ? (
              <Pressable onPress={() => { tap(); setName(clean); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 }}>
                <Check size={13} color={p.accent} strokeWidth={2.8} /><Txt s={12} w="bold" c={p.accent}>Saved as “{clean}”</Txt>
              </Pressable>
            ) : null}
            {more ? (
              <>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Field label="First name" value={g} onChange={(v) => { if (!splitTouched) setFamily(f); setSplitTouched(true); setGiven(v); }} />
                  <Field label="Last name" value={f} onChange={(v) => { if (!splitTouched) setGiven(g); setSplitTouched(true); setFamily(v); }} />
                </View>
                <Field label="Nickname" value={nickname} onChange={setNickname} placeholder="Optional" />
              </>
            ) : (
              <Pressable onPress={() => { tap(); setMore(true); }}><Txt s={13} w="heavy" c={p.accent}>First, last name and nickname</Txt></Pressable>
            )}
          </Card>

          <Card style={{ padding: 14, gap: 12 }}>
            {phones.map((ph, i) => (
              <View key={i} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                  <Field label={i ? `Phone ${i + 1}` : 'Phone'} value={ph.number} onChange={(v) => setPhone(i, { number: v })} placeholder="+91 98765 43210" keyboard="phone-pad" caps="none" />
                  {phones.length > 1 && <Btn Icon={Minus} label="Remove number" size={40} bg={p.s2} onPress={() => setPhones(phones.filter((_, k) => k !== i))} />}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {PHONE_TYPES.map(([t, l]) => <Pill key={t} label={l} on={ph.type === t} onPress={() => setPhone(i, { type: t })} style={{ height: 30, backgroundColor: ph.type === t ? p.ink : p.s2 }} />)}
                </View>
              </View>
            ))}
            {dupe ? <Txt s={12.5} w="bold" c={p.accent}>{dupe.name} already has this number.</Txt> : null}
            <Pressable onPress={() => { tap(); setPhones([...phones, { number: '', type: 2 }]); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Plus size={16} color={p.accent} strokeWidth={2.6} /><Txt s={13.5} w="heavy" c={p.accent}>Add another number</Txt>
            </Pressable>
          </Card>

          <Card style={{ padding: 14, gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Field label="Company" value={company} onChange={setCompany} placeholder="Idealake" />
              <Field label="Designation" value={job} onChange={setJob} placeholder="Designer" />
            </View>
            {(job.trim() || company.trim()) ? <Txt s={12} c={p.ink3}>On the call screen: Work › {[company.trim(), job.trim()].filter(Boolean).join(' › ')}</Txt> : null}
          </Card>

          <Card style={{ padding: 14, gap: 10 }}>
            <Field label="Relation" value={relation} onChange={setRelation} placeholder="Mother, Bade Papa, Landlord…" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {RELATIONS.map((r) => { const on = relation.trim().toLowerCase() === r.toLowerCase(); return <Pill key={r} label={r} on={on} onPress={() => setRelation(on ? '' : r)} style={{ height: 30, backgroundColor: on ? p.ink : p.s2 }} />; })}
            </ScrollView>
          </Card>

          {c ? (
            <Pressable onPress={() => { tap(); setPick('edit'); }}>
              <Card style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Txt s={12} w="bold" c={p.ink3}>Folders</Txt>
                  {labels.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                      {labels.map((l) => <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><FolderDot path={l} /><Txt s={14} w="bold">{l.replace(/ \/ /g, ' › ')}</Txt></View>)}
                    </View>
                  ) : <Txt s={14} w="bold" c={p.ink2} style={{ marginTop: 4 }}>In no folder</Txt>}
                </View>
                <ChevronRight size={18} color={p.ink3} />
              </Card>
            </Pressable>
          ) : null}

          <Card style={{ padding: 14, gap: 8 }}>
            <Field label="Note" value={note} onChange={setNote} placeholder="Where they are from, how you know them…" caps="sentences" multiline />
            <Txt s={12} c={p.ink3}>The first line shows on the call screen.</Txt>
          </Card>

          <Card style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}><Txt s={15} w="bold">Favourite</Txt><Txt s={12} c={p.ink3}>At the top of Contacts</Txt></View>
            <Switch value={starred} onValueChange={(v) => { tap(); setStarred(v); }} trackColor={{ true: p.accent, false: p.s2 }} thumbColor="#fff" />
          </Card>
          {err ? <Txt s={13} w="bold" c={p.red}>{err}</Txt> : null}
          {!c ? <Primary title="Save" onPress={onSave} disabled={busy || !clean} /> : null}
        </FormScroll>
      </KeyboardLift>
      <SaveToSheet open={!!pick} name={clean} initial={labels} company={company}
        confirm={pick === 'edit' ? (n) => (n ? `Done · ${n} ${n === 1 ? 'folder' : 'folders'}` : 'Done · no folder') : undefined}
        onClose={() => setPick(null)}
        onDone={(paths) => { const k = pick; setPick(null); setLabels(paths); if (k === 'new') save(paths); }} />
    </CScreen>
  );
}
