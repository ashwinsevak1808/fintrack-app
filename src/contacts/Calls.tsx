import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ArrowDownLeft, ArrowUpRight, Ban, Phone, PhoneMissed, PhoneOff } from 'lucide-react-native';
import { Call, Contact, askPermissions, canSeeCalls, clearMissed, digits, placeCall } from '../lib/contacts';
import { tap } from '../ui/kit';
import { Pal, usePal, useFolderStyle } from './theme';
import { BigTitle, Btn, CScreen, Card, Face, MiniFolder, Pill, Primary, Section, Txt } from './ui';
import { CallRow, ago, clock, dayName, groupCalls, hm, startOfDay, startOfWeek, talked, toCallBack, useBook } from './data';

export const CALL_WORD: Record<Call['type'], string> = { in: 'Incoming', out: 'Outgoing', missed: 'Missed', rejected: 'Declined', blocked: 'Blocked', other: 'Call' };

export function DirIcon({ type, p, size = 14 }: { type: Call['type']; p: Pal; size?: number }) {
  if (type === 'missed') return <PhoneMissed size={size} color={p.red} strokeWidth={2.4} />;
  if (type === 'rejected') return <PhoneOff size={size} color={p.red} strokeWidth={2.4} />;
  if (type === 'blocked') return <Ban size={size} color={p.ink3} strokeWidth={2.4} />;
  if (type === 'out') return <ArrowUpRight size={size} color={p.accent} strokeWidth={2.6} />;
  return <ArrowDownLeft size={size} color={p.green} strokeWidth={2.6} />;
}

function useCallsAllowed() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { canSeeCalls().then(setOk); }, []);
  return [ok, async () => { await askPermissions(); setOk(await canSeeCalls()); }] as const;
}
function NoCalls({ onAllow }: { onAllow: () => void }) {
  const p = usePal();
  return (
    <Card style={{ margin: 16, padding: 18 }}>
      <Txt s={16} w="heavy">Call history is off</Txt>
      <Txt s={13} c={p.ink2} style={{ marginTop: 6, lineHeight: 18 }}>Allow call logs to see recent calls here. They stay on this phone. The build ending in “-sms” is needed for this.</Txt>
      <Primary title="Allow call history" onPress={onAllow} style={{ marginTop: 14 }} />
    </Card>
  );
}

/* ---------- Recents ---------- */

type F = 'all' | 'missed' | 'in' | 'out';
type Item = { k: 'h'; t: string } | { k: 'r'; r: CallRow; first: boolean; last: boolean };

export function RecentsTab({ navigation }: any) {
  const p = usePal();
  const { calls, byNumber, reload } = useBook();
  const [ok, allow] = useCallsAllowed();
  const [f, setF] = useState<F>('all');
  useFocusEffect(useCallback(() => { reload(); clearMissed(); }, []));
  const back = useMemo(() => toCallBack(calls), [calls]);
  const missedN = useMemo(() => calls.filter((k) => k.type === 'missed' && Date.now() - k.date < 7 * 86400000).length, [calls]);
  const items = useMemo(() => {
    const keep = calls.filter((k) => f === 'all' || (f === 'missed' ? k.type === 'missed' || k.type === 'rejected' : k.type === f));
    const rows = groupCalls(keep);
    const out: Item[] = [];
    let day = '';
    let group: Extract<Item, { k: 'r' }>[] = [];
    const flush = () => { if (group.length) { group[group.length - 1].last = true; out.push(...group); group = []; } };
    for (const r of rows) {
      const d = dayName(r.date);
      if (d !== day) { flush(); day = d; out.push({ k: 'h', t: d }); }
      group.push({ k: 'r', r, first: group.length === 0, last: false });
    }
    flush();
    return out;
  }, [calls, f]);
  const who = (n: string) => byNumber.get(digits(n));
  const open = (n: string) => { const c = who(n); navigation.navigate('Contact', c ? { id: c.id } : { number: n }); };

  if (ok === false) return <CScreen><BigTitle title="Recents" /><NoCalls onAllow={allow} /></CScreen>;

  const header = (
    <View>
      <BigTitle title="Recents" sub={`${calls.filter((k) => k.date >= startOfWeek(Date.now())).length} calls this week`} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 7 }}>
        <Pill label="All" on={f === 'all'} onPress={() => setF('all')} />
        <Pill label={missedN ? `Missed · ${missedN}` : 'Missed'} on={f === 'missed'} onPress={() => setF('missed')} />
        <Pill label="Incoming" on={f === 'in'} onPress={() => setF('in')} />
        <Pill label="Outgoing" on={f === 'out'} onPress={() => setF('out')} />
      </ScrollView>
      {back.length > 0 && f !== 'out' && f !== 'in' ? (
        <Card style={{ marginHorizontal: 16, marginTop: 14, padding: 14, backgroundColor: p.redSoft }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <PhoneMissed size={18} color={p.red} strokeWidth={2.4} />
            <Txt s={15} w="heavy" style={{ flex: 1 }}>{back.length} to call back</Txt>
          </View>
          {back.slice(0, 3).map((k) => {
            const c = who(k.number);
            return (
              <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
                <Face c={c} name={k.name || k.number} size={34} />
                <Pressable style={{ flex: 1 }} onPress={() => open(k.number)}>
                  <Txt s={14} w="bold" lines={1}>{c?.name || k.name || k.number}</Txt>
                  <Txt s={12} c={p.ink2}>Missed {ago(k.date)}, {clock(k.date)}</Txt>
                </Pressable>
                <Pressable onPress={() => { tap(); placeCall(k.number); }} accessibilityRole="button" accessibilityLabel={`Call back ${c?.name || k.number}`}
                  style={{ height: 34, borderRadius: 17, paddingHorizontal: 13, backgroundColor: p.green, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Phone size={14} color="#fff" strokeWidth={2.6} /><Txt s={12.5} w="heavy" c="#fff">Call back</Txt>
                </Pressable>
              </View>
            );
          })}
        </Card>
      ) : null}
    </View>
  );

  return (
    <CScreen>
      <FlatList
        data={items}
        ListHeaderComponent={header}
        keyExtractor={(it) => (it.k === 'h' ? 'h' + it.t : it.r.key)}
        initialNumToRender={20}
        renderItem={({ item }) => {
          if (item.k === 'h') return <Section title={item.t} style={{ marginBottom: 6 }} />;
          const { r } = item;
          const c = who(r.number);
          const missed = r.type === 'missed' || r.type === 'rejected';
          const label = c?.phones.find((x) => digits(x.number) === digits(r.number))?.label;
          return (
            <Pressable onPress={() => { tap(); open(r.number); }} accessibilityRole="button"
              style={({ pressed }) => ({ marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 62, backgroundColor: pressed ? p.press : p.surface,
                borderTopWidth: item.first ? 0 : 1, borderTopColor: p.line, borderTopLeftRadius: item.first ? 18 : 0, borderTopRightRadius: item.first ? 18 : 0, borderBottomLeftRadius: item.last ? 18 : 0, borderBottomRightRadius: item.last ? 18 : 0 })}>
              <Face c={c} name={c?.name || r.number} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt s={15} w="bold" c={missed ? p.red : p.ink} lines={1}>{(c?.name || r.number) + (r.count > 1 ? ` (${r.count})` : '')}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                  <DirIcon type={r.type} p={p} size={13} />
                  <Txt s={12.5} c={p.ink3} lines={1}>{[c ? label || 'Mobile' : CALL_WORD[r.type], clock(r.date), r.duration ? hm(r.duration) : ''].filter(Boolean).join(' · ')}</Txt>
                </View>
              </View>
              <Btn Icon={Phone} label={`Call ${c?.name || r.number}`} size={38} bg={p.s2} color={p.green} onPress={() => placeCall(r.number)} />
            </Pressable>
          );
        }}
        ListEmptyComponent={<Txt s={14} c={p.ink3} style={{ textAlign: 'center', padding: 30 }}>No calls here yet</Txt>}
        contentContainerStyle={{ paddingBottom: 20 }}
      />
    </CScreen>
  );
}

/* ---------- Insights ---------- */

export function InsightsTab({ navigation }: any) {
  const p = usePal();
  const st = useFolderStyle();
  const { calls, contacts, byNumber, labels, reload } = useBook();
  const [ok, allow] = useCallsAllowed();
  useFocusEffect(useCallback(() => { reload(); }, []));
  const data = useMemo(() => {
    const now = Date.now();
    const week0 = startOfWeek(now);
    const days = Array.from({ length: 7 }, (_, i) => ({ d: week0 + i * 86400000, sec: 0 }));
    const lastWeek0 = week0 - 7 * 86400000;
    let lastWeek = 0;
    const month = calls.filter((k) => k.date > now - 30 * 86400000);
    for (const k of calls) {
      if (!talked(k)) continue;
      if (k.date >= week0) days[Math.min(6, Math.floor((startOfDay(k.date) - week0) / 86400000))].sec += k.duration;
      else if (k.date >= lastWeek0) lastWeek += k.duration;
    }
    const byWho = new Map<string, { c?: Contact; n: string; sec: number; calls: number }>();
    const byFolder = new Map<string, number>();
    for (const k of month) {
      if (!talked(k)) continue;
      const c = byNumber.get(digits(k.number));
      const key = c?.id ?? digits(k.number);
      const w = byWho.get(key) ?? { c, n: k.name || k.number, sec: 0, calls: 0 };
      w.sec += k.duration; w.calls++; byWho.set(key, w);
      const top = c ? labels(c)[0]?.split(' / ')[0] : undefined;
      byFolder.set(top ?? '', (byFolder.get(top ?? '') ?? 0) + k.duration);
    }
    // Nudges: favourites and family you have not called for a while, and missed calls not returned.
    const last = new Map<string, number>();
    for (const k of calls) { const d = digits(k.number); if (talked(k) || k.type === 'out') last.set(d, Math.max(last.get(d) ?? 0, k.date)); }
    const quiet = contacts
      .filter((c) => c.starred || labels(c).some((l) => /^family/i.test(l)))
      .map((c) => ({ c, at: Math.max(0, ...c.phones.map((x) => last.get(digits(x.number)) ?? 0)) }))
      .filter((x) => x.at && now - x.at > 14 * 86400000)
      .sort((a, b) => a.at - b.at).slice(0, 3);
    return {
      days, week: days.reduce((a, b) => a + b.sec, 0), lastWeek, monthCalls: month.length,
      missed: month.filter((k) => k.type === 'missed').length,
      top: [...byWho.values()].sort((a, b) => b.sec - a.sec).slice(0, 5),
      folders: [...byFolder.entries()].sort((a, b) => b[1] - a[1]),
      quiet, back: toCallBack(calls),
    };
  }, [calls, contacts]);

  if (ok === false) return <CScreen><BigTitle title="Insights" /><NoCalls onAllow={allow} /></CScreen>;
  const max = Math.max(1, ...data.days.map((d) => d.sec));
  const today = startOfDay(Date.now());
  const fTotal = data.folders.reduce((a, b) => a + b[1], 0) || 1;
  const diff = data.lastWeek ? Math.round(((data.week - data.lastWeek) / data.lastWeek) * 100) : 0;
  const open = (c: Contact | undefined, n: string) => navigation.navigate('Contact', c ? { id: c.id } : { number: n });

  return (
    <CScreen>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <BigTitle title="Insights" sub="Your calls, on this phone only" />
        <Card style={{ marginHorizontal: 16, padding: 16 }}>
          <Txt s={12.5} w="bold" c={p.ink3}>TALK TIME THIS WEEK</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 4 }}>
            <Txt s={32} w="black" style={{ letterSpacing: -1 }}>{hm(data.week)}</Txt>
            {data.lastWeek ? <Txt s={13} w="bold" c={p.ink2} style={{ marginBottom: 6 }}>{diff >= 0 ? `${diff}% more` : `${-diff}% less`} than last week</Txt> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 110, marginTop: 14 }}>
            {data.days.map((d) => {
              const on = d.d === today;
              return (
                <View key={d.d} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ width: '100%', height: 86, justifyContent: 'flex-end' }}>
                    <View style={{ height: Math.max(4, (d.sec / max) * 86), borderRadius: 7, backgroundColor: on ? p.accent : d.d > today ? p.s2 : p.accentSoft }} />
                  </View>
                  <Txt s={11} w={on ? 'heavy' : 'semi'} c={on ? p.ink : p.ink3}>{new Date(d.d).toLocaleDateString('en-IN', { weekday: 'narrow' })}</Txt>
                </View>
              );
            })}
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 10 }}>
          <Card style={{ flex: 1, padding: 14 }}><Txt s={22} w="black">{data.monthCalls}</Txt><Txt s={12} w="bold" c={p.ink3}>calls in 30 days</Txt></Card>
          <Card style={{ flex: 1, padding: 14 }}><Txt s={22} w="black" c={data.missed ? p.red : p.ink}>{data.missed}</Txt><Txt s={12} w="bold" c={p.ink3}>missed</Txt></Card>
        </View>

        {data.folders.length > 0 && (
          <>
            <Section title="By folder · 30 days" />
            <Card style={{ marginHorizontal: 16, padding: 16 }}>
              <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>
                {data.folders.map(([f, sec]) => <View key={f || '-'} style={{ flex: sec / fTotal, backgroundColor: f ? st.of(f).grad[1] : p.ink3 }} />)}
              </View>
              <View style={{ marginTop: 12, gap: 9 }}>
                {data.folders.slice(0, 5).map(([f, sec]) => (
                  <View key={f || '-'} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    {f ? <MiniFolder path={f} size={22} /> : <View style={{ width: 22, height: 18, borderRadius: 5, backgroundColor: p.s2 }} />}
                    <Txt s={14} w="bold" style={{ flex: 1 }}>{f || 'No folder'}</Txt>
                    <Txt s={13} w="bold" c={p.ink2}>{hm(sec)} · {Math.round((sec / fTotal) * 100)}%</Txt>
                  </View>
                ))}
              </View>
            </Card>
          </>
        )}

        {data.top.length > 0 && (
          <>
            <Section title="Most talked to · 30 days" />
            <Card style={{ marginHorizontal: 16 }}>
              {data.top.map((w, i) => (
                <Pressable key={w.n + i} onPress={() => open(w.c, w.n)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: p.line }}>
                  <Txt s={13} w="heavy" c={p.ink3} style={{ width: 14 }}>{i + 1}</Txt>
                  <Face c={w.c} name={w.n} size={38} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt s={14.5} w="bold" lines={1}>{w.c?.name || w.n}</Txt>
                    <View style={{ height: 5, borderRadius: 3, backgroundColor: p.s2, marginTop: 6 }}>
                      <View style={{ width: `${Math.max(6, (w.sec / data.top[0].sec) * 100)}%`, height: 5, borderRadius: 3, backgroundColor: p.accent }} />
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Txt s={13.5} w="heavy">{hm(w.sec)}</Txt>
                    <Txt s={11.5} c={p.ink3}>{w.calls} calls</Txt>
                  </View>
                </Pressable>
              ))}
            </Card>
          </>
        )}

        {(data.quiet.length > 0 || data.back.length > 0) && (
          <>
            <Section title="Worth a call" />
            <View style={{ marginHorizontal: 16, gap: 8 }}>
              {data.back.length > 0 && (
                <Card style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.redSoft, alignItems: 'center', justifyContent: 'center' }}><PhoneMissed size={18} color={p.red} /></View>
                  <Txt s={14} w="bold" style={{ flex: 1 }}>{data.back.length} missed, not called back</Txt>
                  <Pressable onPress={() => navigation.navigate('Recents')}><Txt s={13.5} w="heavy" c={p.accent}>See</Txt></Pressable>
                </Card>
              )}
              {data.quiet.map(({ c, at }) => (
                <Card key={c.id} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Face c={c} size={38} />
                  <Pressable style={{ flex: 1 }} onPress={() => open(c, '')}>
                    <Txt s={14} w="bold">{Math.round((today - startOfDay(at)) / 86400000)} days since you called {c.name.split(' ')[0]}</Txt>
                    <Txt s={12} c={p.ink3}>Last call {ago(at)}</Txt>
                  </Pressable>
                  {c.phones[0] ? <Btn Icon={Phone} label={`Call ${c.name}`} size={38} bg={p.s2} color={p.green} onPress={() => placeCall(c.phones[0].number)} /> : null}
                </Card>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </CScreen>
  );
}
