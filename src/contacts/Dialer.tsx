import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { ArrowLeft, ClipboardPaste, Delete, MessageCircle, Phone, UserPlus, UserRound, UserRoundPlus } from 'lucide-react-native';
import { Contact, digits, dialMatches, placeCall, sims, textNumber } from '../lib/contacts';
import { tap } from '../ui/kit';
import { FF, usePal } from './theme';
import { Btn, CScreen, Card, Face, FolderDot, Pill, Txt } from './ui';
import { PickPeopleSheet } from './sheets';
import { ago, clock, useBook } from './data';
import { DirIcon } from './Calls';

const KEYS: [string, string][] = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
const T9: Record<string, string> = { a: '2', b: '2', c: '2', d: '3', e: '3', f: '3', g: '4', h: '4', i: '4', j: '5', k: '5', l: '5', m: '6', n: '6', o: '6', p: '7', q: '7', r: '7', s: '7', t: '8', u: '8', v: '8', w: '9', x: '9', y: '9', z: '9' };
const t9 = (w: string) => w.toLowerCase().split('').map((ch) => T9[ch] ?? (/[0-9]/.test(ch) ? ch : '')).join('');
export const pretty = (n: string) => {
  const d = n.replace(/\s/g, '');
  if (/^\+91\d{10}$/.test(d)) return `+91 ${d.slice(3, 8)} ${d.slice(8)}`;
  if (/^\d{10}$/.test(d)) return `${d.slice(0, 5)} ${d.slice(5)}`;
  return d;
};

// The typed digits, in bold blue, inside a number written with spaces.
function NumberHl({ number, q, color, hl }: { number: string; q: string; color: string; hl: string }) {
  const ds = number.replace(/\D/g, '');
  const at = q ? ds.indexOf(q) : -1;
  let k = -1;
  return (
    <Text numberOfLines={1} style={{ fontFamily: FF.semi, fontSize: 12.5, color }}>
      {number.split('').map((ch, i) => {
        if (/\d/.test(ch)) k++;
        const on = at >= 0 && /\d/.test(ch) && k >= at && k < at + q.length;
        return <Text key={i} style={on ? { fontFamily: FF.heavy, color: hl } : undefined}>{ch}</Text>;
      })}
    </Text>
  );
}
// The letters of the name that the keys spell, in bold blue.
function NameHl({ name, q, color, hl }: { name: string; q: string; color: string; hl: string }) {
  const words = name.split(/(\s+)/);
  let done = false;
  const hit = words.findIndex((w) => /\S/.test(w) && t9(w).startsWith(q));
  return (
    <Text numberOfLines={1} style={{ fontFamily: FF.bold, fontSize: 15, color }}>
      {hit >= 0 ? words.map((w, i) => (i === hit ? <Text key={i}><Text style={{ color: hl, fontFamily: FF.heavy }}>{w.slice(0, q.length)}</Text>{w.slice(q.length)}</Text> : <Text key={i}>{w}</Text>))
        : name.split('').map((ch, i) => {
          // Matched across words ("rohanm…"): light up letters until the typed length is used.
          const before = t9(name.slice(0, i + 1).replace(/\s+/g, '')).length;
          const on = !done && /\S/.test(ch) && before <= q.length;
          if (before >= q.length) done = true;
          return <Text key={i} style={on ? { color: hl, fontFamily: FF.heavy } : undefined}>{ch}</Text>;
        })}
    </Text>
  );
}

export function Dialer({ navigation, route }: any) {
  const p = usePal();
  const { contacts, calls, byNumber, labels } = useBook();
  const [num, setNum] = useState<string>(route.params?.number ?? '');
  const simList = useMemo(() => sims(), []);
  const [sim, setSim] = useState<string | undefined>(undefined);
  const [addTo, setAddTo] = useState(false);
  useEffect(() => { if (route.params?.number !== undefined) setNum(route.params.number); }, [route.params?.number]);

  const q = num.replace(/\D/g, '');
  const matches = useMemo(() => dialMatches(contacts, num, 30), [contacts, num]);
  const known = q.length >= 6 ? byNumber.get(digits(num)) : undefined;
  const saved = useMemo(() => [...contacts].filter((c) => c.updated).sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0)).slice(0, 10), [contacts]);
  const recent = useMemo(() => {
    const seen = new Set<string>(); const out: typeof calls = [];
    for (const k of calls) { const d = digits(k.number); if (!d || seen.has(d)) continue; seen.add(d); out.push(k); if (out.length >= 4) break; }
    return out;
  }, [calls]);

  const press = (d: string) => { tap(); setNum((n) => (n + d).slice(0, 24)); };
  const call = (n = num) => { if (!n.replace(/\D/g, '')) return; tap(); placeCall(n, sim); };
  const open = (c: Contact) => navigation.navigate('Contact', { id: c.id });

  return (
    <CScreen edges={['top', 'bottom']}>
      <View style={{ paddingHorizontal: 14, height: 60, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn Icon={ArrowLeft} label="Back" onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }} />
        {simList.length > 1 && simList.map((s) => <Pill key={s.id} label={s.label} on={sim === s.id} onPress={() => setSim(sim === s.id ? undefined : s.id)} />)}
        {!num && <Btn Icon={ClipboardPaste} label="Paste number" onPress={async () => { const t = (await Clipboard.getStringAsync()).replace(/[^\d+*#]/g, ''); if (t) setNum(t.slice(0, 24)); }} />}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6 }} keyboardShouldPersistTaps="handled">
        {!num ? (
          <>
            {saved.length > 0 && (
              <>
                <Txt s={12} w="heavy" c={p.ink3} style={{ letterSpacing: 0.5, marginBottom: 10, marginLeft: 4 }}>RECENTLY SAVED</Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 2 }}>
                  {saved.map((c) => (
                    <Pressable key={c.id} onPress={() => { tap(); open(c); }} onLongPress={() => c.phones[0] && call(c.phones[0].number)} accessibilityLabel={c.name} style={{ alignItems: 'center', width: 60 }}>
                      <Face c={c} size={52} />
                      <Txt s={12} w="bold" lines={1} style={{ marginTop: 6 }}>{c.name.split(' ')[0]}</Txt>
                      <Txt s={10.5} c={p.ink3}>{ago(c.updated!)}</Txt>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
            {recent.length > 0 && (
              <>
                <Txt s={12} w="heavy" c={p.ink3} style={{ letterSpacing: 0.5, marginTop: 18, marginBottom: 8, marginLeft: 4 }}>RECENT CALLS</Txt>
                <Card>
                  {recent.map((k, i) => {
                    const c = byNumber.get(digits(k.number));
                    const missed = k.type === 'missed' || k.type === 'rejected';
                    return (
                      <Pressable key={k.id} onPress={() => call(k.number)} accessibilityRole="button" accessibilityLabel={`Call ${c?.name || k.number}`}
                        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 54, backgroundColor: pressed ? p.press : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: p.line })}>
                        <Face c={c} name={c?.name || k.name || k.number} size={34} />
                        <Txt s={14.5} w="bold" c={missed ? p.red : p.ink} lines={1} style={{ flex: 1 }}>{c?.name || k.name || pretty(k.number)}</Txt>
                        <DirIcon type={k.type} p={p} />
                        <Txt s={12} c={p.ink3} style={{ minWidth: 62, textAlign: 'right' }}>{ago(k.date) === 'today' ? clock(k.date) : ago(k.date)}</Txt>
                      </Pressable>
                    );
                  })}
                </Card>
              </>
            )}
          </>
        ) : (
          <>
            {matches.length > 0 && (
              <>
                <Txt s={12} w="heavy" c={p.ink3} style={{ letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 }}>{matches.length} {matches.length === 1 ? 'MATCH' : 'MATCHES'}</Txt>
                <Card>
                  {matches.map(({ c, number, how }, i) => {
                    const f = labels(c)[0];
                    return (
                      <Pressable key={c.id} onPress={() => { tap(); open(c); }} accessibilityRole="button" accessibilityLabel={c.name}
                        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 58, backgroundColor: pressed ? p.press : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: p.line })}>
                        <Face c={c} size={36} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          {how === 'name' ? <NameHl name={c.name} q={q} color={p.ink} hl={p.accent} /> : <Txt s={15} w="bold" lines={1}>{c.name}</Txt>}
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 }}>
                            {f ? <FolderDot path={f} size={7} /> : null}
                            {how === 'number' ? <NumberHl number={number} q={q} color={p.ink3} hl={p.accent} /> : <Txt s={12.5} c={p.ink3} lines={1}>name matches {q.split('').join('-')}</Txt>}
                          </View>
                        </View>
                        <Btn Icon={Phone} label={`Call ${c.name}`} size={36} bg={p.s2} color={p.green} onPress={() => { setNum(number.replace(/\s/g, '')); call(number); }} />
                      </Pressable>
                    );
                  })}
                </Card>
              </>
            )}
          </>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
        {num && !known ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingVertical: 8 }}>
            <Pill label="New contact" left={<UserPlus size={15} color={p.ink} strokeWidth={2.4} />} onPress={() => navigation.navigate('ContactEdit', { number: num })} />
            <Pill label="Add to contact" left={<UserRoundPlus size={15} color={p.ink} strokeWidth={2.4} />} onPress={() => setAddTo(true)} />
            <Pill label="SMS" left={<MessageCircle size={15} color={p.ink} strokeWidth={2.4} />} onPress={() => textNumber(num)} />
          </ScrollView>
        ) : null}
        <View style={{ height: 62, alignItems: 'center', justifyContent: 'center' }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: FF.heavy, fontSize: 36, letterSpacing: 0.5, color: num ? p.ink : p.ink3 }}>{num ? pretty(num) : ''}</Text>
          {!num ? <Txt s={15} w="semi" c={p.ink3}>Type a number or a name</Txt> : known ? <Txt s={13} w="bold" c={p.accent}>{known.name}</Txt> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
          {KEYS.map(([d, l]) => (
            <View key={d} style={{ width: '33.33%', alignItems: 'center', paddingVertical: 4 }}>
              <Pressable onPress={() => press(d)} onLongPress={d === '0' ? () => { tap(); setNum((n) => n + '+'); } : undefined} accessibilityRole="button" accessibilityLabel={d}
                style={({ pressed }) => ({ width: 78, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? p.s2 : p.surface })}>
                <Text style={{ fontFamily: FF.bold, fontSize: 26, color: p.ink, lineHeight: 30 }}>{d}</Text>
                {l ? <Text style={{ fontFamily: FF.semi, fontSize: 9, letterSpacing: 1.4, color: p.ink3, marginTop: -2 }}>{l}</Text> : null}
              </Pressable>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Pressable onPress={() => navigation.navigate('Contacts', { screen: 'People' })} hitSlop={10} accessibilityRole="button" accessibilityLabel="Contacts"><UserRound size={24} color={p.ink2} strokeWidth={2.2} /></Pressable>
          </View>
          <Pressable onPress={() => call()} accessibilityRole="button" accessibilityLabel="Call"
            style={({ pressed }) => ({ width: 70, height: 70, borderRadius: 35, backgroundColor: p.green, opacity: num ? 1 : 0.55, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
            <Phone size={28} color="#fff" strokeWidth={2.4} fill="#fff" />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {num ? (
              <Pressable onPress={() => { tap(); setNum((n) => n.slice(0, -1)); }} onLongPress={() => { tap(); setNum(''); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="Delete digit">
                <Delete size={26} color={p.ink2} strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
      <PickPeopleSheet open={addTo} title={`Add ${pretty(num)} to…`} onClose={() => setAddTo(false)}
        onDone={(list) => { setAddTo(false); if (list[0]) navigation.navigate('ContactEdit', { id: list[0].id, addNumber: num }); }} />
    </CScreen>
  );
}
