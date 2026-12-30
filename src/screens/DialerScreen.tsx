import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { ClipboardPaste, Delete, Phone, UserPlus } from 'lucide-react-native';
import { C, F } from '../theme';
import { addOnPhone, digits, dialMatches, isSample, placeCall, sims, useContacts } from '../lib/contacts';
import { BackButton, Chip, IconBtn, T, tap } from '../ui/kit';
import { ContactAvatar } from '../ui/contactsui';

const KEYS: [string, string][] = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
const pretty = (n: string) => {
  const d = n.replace(/\s/g, '');
  if (/^\+91\d{10}$/.test(d)) return `+91 ${d.slice(3, 8)} ${d.slice(8)}`;
  if (/^\d{10}$/.test(d)) return `${d.slice(0, 5)} ${d.slice(5)}`;
  return d;
};

export function DialerScreen({ navigation, route }: any) {
  const { contacts, calls, byNumber } = useContacts();
  const [num, setNum] = useState<string>(route.params?.number ?? '');
  const simList = useMemo(() => sims(), []);
  const [sim, setSim] = useState<string | undefined>(undefined);
  useEffect(() => { if (route.params?.number !== undefined) setNum(route.params.number); }, [route.params?.number]);

  const matches = useMemo(() => dialMatches(contacts, num, 4), [contacts, num]);
  const known = num.replace(/\D/g, '').length >= 6 ? byNumber.get(digits(num)) : undefined;
  const recent = useMemo(() => {
    const seen = new Set<string>(); const out: { number: string; name: string }[] = [];
    for (const k of calls) { const d = digits(k.number); if (!d || seen.has(d)) continue; seen.add(d); out.push({ number: k.number, name: byNumber.get(d)?.name || k.name || '' }); if (out.length >= 4) break; }
    return out;
  }, [calls]);

  const press = (d: string) => { tap(); setNum((n) => (n + d).slice(0, 24)); };
  const call = (n = num) => { if (!n.replace(/\D/g, '')) return; tap(); placeCall(n, sim); };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20, height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 18, color: C.ink }}>Dial pad</Text>
        {simList.length > 1 && (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {simList.map((s) => <Chip key={s.id} label={s.label} on={sim === s.id} onPress={() => setSim(sim === s.id ? undefined : s.id)} />)}
          </View>
        )}
        {!num && <IconBtn Icon={ClipboardPaste} label="Paste number" onPress={async () => { const t = (await Clipboard.getStringAsync()).replace(/[^\d+*#]/g, ''); if (t) setNum(t.slice(0, 24)); }} />}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8, flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
        {!num && recent.length > 0 && (
          <View style={{ marginBottom: 10 }}>
            <T v="caption" style={{ marginBottom: 6, marginLeft: 4 }}>Recent</T>
            <View style={{ borderRadius: 14, backgroundColor: C.surface, overflow: 'hidden' }}>
              {recent.map((r, i) => (
                <Pressable key={r.number + i} onPress={() => call(r.number)} accessibilityRole="button" accessibilityLabel={`Call ${r.name || r.number}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: pressed ? '#F6F7FB' : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: C.line })}>
                  <ContactAvatar c={byNumber.get(digits(r.number))} name={r.name} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{r.name || pretty(r.number)}</Text>
                    {r.name ? <T v="caption">{pretty(r.number)}</T> : null}
                  </View>
                  <Phone size={16} color={C.navy} strokeWidth={2.4} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {matches.length > 0 && (
          <View style={{ borderRadius: 14, backgroundColor: C.surface, overflow: 'hidden', marginBottom: 10 }}>
            {matches.map(({ c, number }, i) => (
              <Pressable key={c.id} onPress={() => { setNum(number.replace(/\s/g, '')); call(number); }} accessibilityRole="button" accessibilityLabel={`Call ${c.name}`}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: pressed ? '#F6F7FB' : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: C.line })}>
                <ContactAvatar c={c} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{c.name}</Text>
                  <T v="caption">{number}</T>
                </View>
                <Phone size={16} color={C.navy} strokeWidth={2.4} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingBottom: 14 }}>
        <View style={{ height: 64, alignItems: 'center', justifyContent: 'center' }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: 34, letterSpacing: 1, color: num ? C.ink : '#B8BDCC' }}>{num ? pretty(num) : 'Enter a number'}</Text>
          {known ? <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.navy }}>{known.name}</Text>
            : num.replace(/\D/g, '').length >= 6 && !isSample ? (
              <Pressable onPress={() => addOnPhone('', num)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <UserPlus size={13} color={C.navy} strokeWidth={2.4} /><Text style={{ fontFamily: F.semi, fontSize: 13, color: C.navy }}>Add to contacts</Text>
              </Pressable>
            ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
          {KEYS.map(([d, l]) => (
            <View key={d} style={{ width: '33.33%', alignItems: 'center', paddingVertical: 5 }}>
              <Pressable onPress={() => press(d)} onLongPress={d === '0' ? () => { tap(); setNum((n) => n + '+'); } : undefined} accessibilityRole="button" accessibilityLabel={d}
                style={({ pressed }) => ({ width: 72, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#DDE3F2' : C.surface })}>
                <Text style={{ fontFamily: F.bold, fontSize: 26, color: C.ink }}>{d}</Text>
                {l ? <Text style={{ fontFamily: F.semi, fontSize: 9.5, letterSpacing: 1.4, color: C.ink3, marginTop: -1 }}>{l}</Text> : null}
              </Pressable>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => call()} accessibilityRole="button" accessibilityLabel="Call"
            style={({ pressed }) => ({ width: 68, height: 68, borderRadius: 34, backgroundColor: num ? C.navy : '#9AA6C9', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
            <Phone size={26} color="#fff" strokeWidth={2.4} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {num ? (
              <Pressable onPress={() => { tap(); setNum((n) => n.slice(0, -1)); }} onLongPress={() => { tap(); setNum(''); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="Delete digit">
                <Delete size={26} color={C.ink2} strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
