import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, Pressable, ScrollView, Text, TextInput, TextInputInstance, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDownLeft, ArrowLeft, ArrowUpRight, Bell, CalendarPlus, ChevronRight, Clock, CreditCard, HandCoins, KeyRound, Landmark, PieChart, QrCode,
  Contact, FileSpreadsheet, PhoneCall, Receipt, Search, TrendingUp, User, X,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F } from '../theme';
import { CATS, ID_KINDS, INVEST_KINDS } from '../data/seed';
import { accountMonth, allocRow, byDateDesc } from '../lib/calc';
import { fmtDay, inr, monthKey, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, Avatar, Chip, Divider, IconCircle, T, inputStyle, tap, useRupees, BackButton } from '../ui/kit';
import { Glow } from '../ui/brand';
import { AllocIcon, TxRow } from '../ui/parts';

const SHORTCUTS: { label: string; keys: string; Icon: LucideIcon; go: [string, object?] }[] = [
  { label: 'Add expense', keys: 'add expense spend new entry', Icon: ArrowUpRight, go: ['Add', { type: 'out' }] },
  { label: 'Add income', keys: 'add income salary credit', Icon: ArrowDownLeft, go: ['Add', { type: 'in' }] },
  { label: 'Start this month', keys: 'start new month carry forward record', Icon: CalendarPlus, go: ['StartMonth', { month: monthKey(todayISO()) }] },
  { label: 'Plan the month', keys: 'plan month split allocation budget', Icon: PieChart, go: ['PlanMonth'] },
  { label: 'Investments', keys: 'investments sip mutual fund stocks portfolio', Icon: TrendingUp, go: ['Investments'] },
  { label: 'Money lent & borrowed', keys: 'lending lent borrowed owe loan gave took', Icon: HandCoins, go: ['Lending'] },
  { label: 'Contacts', keys: 'contacts people phone call calls recent missed folders family company needs duplicates merge', Icon: Contact, go: ['Contacts'] },
  { label: 'Call screen', keys: 'call screen caller incoming outgoing phone app default dialer answer truecaller block', Icon: PhoneCall, go: ['Calls'] },
  { label: 'Dial pad', keys: 'dial pad keypad dialer call number', Icon: PhoneCall, go: ['Dialer'] },
  { label: 'Recent calls', keys: 'recent calls missed incoming outgoing call log who called', Icon: PhoneCall, go: ['Contacts', { screen: 'Recents' }] },
  { label: 'Backup & sync', keys: 'backup sync google sheet excel xlsx export restore drive', Icon: FileSpreadsheet, go: ['Backup'] },
  { label: 'Bills & subscriptions', keys: 'bills subscriptions netflix rent electricity due pay recurring autopay', Icon: Receipt, go: ['Bills'] },
  { label: 'Reminders', keys: 'notifications reminders alerts', Icon: Bell, go: ['Notifications'] },
  { label: 'Edit profile', keys: 'profile name dob birthday phone email', Icon: User, go: ['EditProfile'] },
  { label: 'Vault', keys: 'vault password epfo login', Icon: KeyRound, go: ['Profile'] },
];

type Scope = 'all' | 'tx' | 'people' | 'money' | 'allocs' | 'go';
const SCOPES: [Scope, string][] = [['all', 'All'], ['tx', 'Entries'], ['people', 'People'], ['money', 'Banks & cards'], ['allocs', 'Allocations'], ['go', 'Go to']];

// One group of results: a title with its count, then the rows in a card.
function Group({ title, count, children, delay, more, onMore }: { title: string; count: number; children: React.ReactNode; delay: number; more?: string; onMore?: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 280, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return (
    <Animated.View style={{ marginTop: 18, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, paddingHorizontal: 2 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{title}</Text>
        <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.bold, fontSize: 11, color: C.navy }}>{count}</Text>
        </View>
        <View style={{ flex: 1 }} />
        {more ? <Pressable hitSlop={8} onPress={onMore}><Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>{more}</Text></Pressable> : null}
      </View>
      <View style={{ backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 2 }}>{children}</View>
    </Animated.View>
  );
}

export function SearchScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const shows = (k: Scope) => scope === 'all' || scope === k;
  const input = useRef<TextInputInstance>(null);
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 380, easing: Easing.out(Easing.exp), useNativeDriver: true }).start();
    const t = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(t);
  }, []);

  const query = q.trim().toLowerCase();
  const num = Number(query.replace(/[₹,\s]/g, ''));
  const isNum = query.length > 0 && !Number.isNaN(num) && num > 0;
  const has = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(query));

  const res = useMemo(() => {
    if (!query) return null;
    const tx = s.tx.filter((t) => has(t.title, t.note, t.person, CATS[t.cat].name, s.allocs.find((a) => a.id === t.alloc)?.name, s.accounts.find((a) => a.id === t.account)?.name)
      || (isNum && (t.amount === num || String(t.amount).startsWith(String(num))))).sort(byDateDesc);
    return {
      allocs: s.allocs.filter((a) => has(a.name)),
      tx,
      accounts: s.accounts.filter((a) => has(a.name, a.type, a.last4)),
      cards: s.cards.filter((c) => has(c.bank, c.kind, c.network, c.last4)),
      ids: s.ids.filter((i) => has(i.label, i.value, ID_KINDS[i.kind])),
      invest: s.investments.filter((i) => has(i.name, INVEST_KINDS[i.kind])),
      people: [...new Set([...s.loans.map((l) => l.person), ...s.tx.map((t) => t.person).filter(Boolean) as string[]])].filter((p) => has(p)),
      vault: s.vault.filter((v) => has(v.label, v.kind)),
      go: SHORTCUTS.filter((x) => x.keys.includes(query) || x.label.toLowerCase().includes(query)),
    };
  }, [query, s.tx, s.allocs, s.accounts, s.cards, s.ids, s.investments, s.loans, s.vault]);

  const countOf = (k: Scope) => !res ? 0 : k === 'tx' ? res.tx.length : k === 'people' ? res.people.length : k === 'money' ? res.accounts.length + res.cards.length + res.ids.length + res.invest.length
    : k === 'allocs' ? res.allocs.length : k === 'go' ? res.go.length + res.vault.length : Object.values(res).reduce((x, v) => x + v.length, 0);
  const total = countOf(scope);
  const open = (name: string, params?: object) => {
    if (query) s.pushRecent(q.trim());
    Keyboard.dismiss();
    navigation.navigate(name, params);
  };
  const people = [...new Set(s.tx.map((t) => t.person).filter(Boolean) as string[])].slice(0, 4);
  const suggestions = ['Salary', ...s.allocs.slice(0, 3).map((a) => a.name), ...people, '10000'];

  const rowStyle = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingVertical: 11 };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <Animated.View style={{ paddingHorizontal: 20, paddingTop: 6, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 60 }}>
            <BackButton onPress={() => navigation.goBack()} />
            <View style={{ flex: 1, minWidth: 0, height: 46, borderRadius: 12, backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
              <Search size={18} color={C.ink3} strokeWidth={2.4} />
              <TextInput ref={input} value={q} onChangeText={setQ} placeholder="Search entries, people, banks" placeholderTextColor="#A9B0C2" returnKeyType="search"
                onSubmitEditing={() => q.trim() && s.pushRecent(q.trim())} selectionColor={C.navy} cursorColor={C.navy} autoCorrect={false} underlineColorAndroid="transparent"
                style={[inputStyle, { flex: 1, minWidth: 0, fontFamily: F.semi, fontSize: 15.5, paddingVertical: 0, height: 46 }]} />
              {q ? (
                <Pressable accessibilityLabel="Clear" onPress={() => { tap(); setQ(''); input.current?.focus(); }} hitSlop={10}
                  style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}>
                  <X size={13} color={C.ink} strokeWidth={2.8} />
                </Pressable>
              ) : null}
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingVertical: 4 }} style={{ marginHorizontal: -20 }}>
            <View style={{ width: 12 }} />
            {SCOPES.map(([k, l]) => {
              const n = res ? countOf(k) : undefined;
              return <Chip key={k} label={n !== undefined && k !== 'all' ? `${l} ${n}` : l} on={scope === k} onPress={() => setScope(k)} />;
            })}
            <View style={{ width: 12 }} />
          </ScrollView>
        </Animated.View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
          {!res && (
            <>
              {s.recent.length > 0 && (
                <Group title="Recent" count={s.recent.length} delay={120}>
                  {s.recent.map((r) => (
                    <Pressable key={r} onPress={() => { tap(); setQ(r); }} style={rowStyle}>
                      <Clock size={16} color={C.ink3} strokeWidth={2.2} />
                      <T v="body" style={{ flex: 1 }}>{r}</T>
                      <ArrowUpRight size={15} color={C.ink3} style={{ transform: [{ rotate: '-90deg' }] }} />
                    </Pressable>
                  ))}
                  <Pressable onPress={() => { tap(); s.clearRecent(); }} hitSlop={6}><Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.navy, marginTop: 4 }}>Clear recent</Text></Pressable>
                </Group>
              )}
              <Group title="Try" count={suggestions.length} delay={180}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  {suggestions.map((x) => <Chip key={x} label={/^\d+$/.test(x) ? `₹${inr(+x)}` : x} onPress={() => setQ(x)} />)}
                </View>
              </Group>
              <Group title="Go to" count={SHORTCUTS.length} delay={240}>
                {SHORTCUTS.slice(0, 6).map((x, i) => (
                  <View key={x.label}>
                    {i > 0 && <Divider inset={48} />}
                    <Pressable onPress={() => { tap(); open(x.go[0], x.go[1]); }} style={rowStyle}>
                      <IconCircle Icon={x.Icon} size={36} square />
                      <T v="title" style={{ flex: 1 }}>{x.label}</T>
                      <ChevronRight size={16} color={C.ink3} />
                    </Pressable>
                  </View>
                ))}
              </Group>
            </>
          )}

          {!res && <T v="caption" style={{ marginTop: 10 }}>Search by name, note, bank, card digits, UPI ID, allocation or an amount like 450.</T>}
          {res && total === 0 && (
            <View style={{ alignItems: 'center', paddingTop: 60 }}>
              <Search size={28} color={C.ink3} strokeWidth={2} />
              <T v="title" style={{ marginTop: 10 }}>Nothing matches “{q.trim()}”</T>
              <T v="caption" style={{ marginTop: 4 }}>Try a name, a bank, an amount or a UPI ID.</T>
            </View>
          )}

          {res && shows('go') && res.go.length > 0 && (
            <Group title="Go to" count={res.go.length} delay={0}>
              {res.go.map((x) => (
                <Pressable key={x.label} onPress={() => { tap(); open(x.go[0], x.go[1]); }} style={rowStyle}>
                  <IconCircle Icon={x.Icon} size={36} square />
                  <T v="title" style={{ flex: 1 }}>{x.label}</T>
                  <ChevronRight size={16} color={C.ink3} />
                </Pressable>
              ))}
            </Group>
          )}

          {res && shows('allocs') && res.allocs.length > 0 && (
            <Group title="Allocations" count={res.allocs.length} delay={40}>
              {res.allocs.map((a) => {
                const r = allocRow(s, a, s.month);
                return (
                  <Pressable key={a.id} onPress={() => { tap(); open('Allocation', { id: a.id }); }} style={rowStyle}>
                    <AllocIcon a={a} size={36} />
                    <View style={{ flex: 1 }}><T v="title">{a.name}</T><T v="caption">{rs(r.spent)} spent this month</T></View>
                    <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: r.left < 0 ? C.down : C.ink }}>{rs(r.left)}</Amt>
                  </Pressable>
                );
              })}
            </Group>
          )}

          {res && shows('tx') && res.tx.length > 0 && (
            <Group title="Entries" count={res.tx.length} delay={20} more={res.tx.length > 3 ? 'See in Activity' : undefined} onMore={() => open('Activity', { q: q.trim() })}>
              {res.tx.slice(0, scope === 'tx' ? 60 : 6).map((t, i) => (
                <View key={t.id}>{i > 0 && <Divider inset={52} />}<TxRow t={t} onPress={() => open('Activity', { focus: t.id })} /></View>
              ))}
              {scope !== 'tx' && res.tx.length > 6 && (
                <Pressable onPress={() => setScope('tx')} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
                  <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.navy, textAlign: 'center' }}>Show all {res.tx.length} entries</Text>
                </Pressable>
              )}
            </Group>
          )}

          {res && shows('people') && res.people.length > 0 && (
            <Group title="People" count={res.people.length} delay={120}>
              {res.people.map((p) => {
                const sum = s.tx.filter((t) => t.person === p && t.dir === 'out').reduce((x, t) => x + t.amount, 0);
                return (
                  <Pressable key={p} onPress={() => { tap(); setQ(p); }} style={rowStyle}>
                    <Avatar name={p} size={36} />
                    <View style={{ flex: 1 }}><T v="title">{p}</T><T v="caption">{rs(sum)} paid in total</T></View>
                  </Pressable>
                );
              })}
            </Group>
          )}

          {res && shows('money') && res.accounts.length > 0 && (
            <Group title="Bank accounts" count={res.accounts.length} delay={160}>
              {res.accounts.map((a) => (
                <Pressable key={a.id} onPress={() => { tap(); open('Account', { id: a.id }); }} style={rowStyle}>
                  <IconCircle Icon={Landmark} size={36} square />
                  <View style={{ flex: 1 }}><T v="title">{a.name}</T><T v="caption">{a.type}{a.last4 ? ` · ••${a.last4}` : ''}</T></View>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(accountMonth(s, a, s.month).closing)}</Amt>
                </Pressable>
              ))}
            </Group>
          )}

          {res && shows('money') && (res.cards.length > 0 || res.ids.length > 0) && (
            <Group title="Cards & IDs" count={res.cards.length + res.ids.length} delay={200}>
              {res.cards.map((c) => (
                <Pressable key={c.id} onPress={() => { tap(); open('CardActivity', { id: c.id }); }} style={rowStyle}>
                  <IconCircle Icon={CreditCard} size={36} square />
                  <View style={{ flex: 1 }}><T v="title">{c.bank} {c.kind}</T><T v="caption">{c.last4 ? `•••• ${c.last4}` : 'Number not added'}{c.expiry ? ` · ${c.expiry}` : ''}</T></View>
                </Pressable>
              ))}
              {res.ids.map((i) => (
                <Pressable key={i.id} onPress={() => { tap(); open('Wallet', { tab: 'ids' }); }} style={rowStyle}>
                  <IconCircle Icon={QrCode} size={36} square />
                  <View style={{ flex: 1 }}><T v="title">{i.value}</T><T v="caption">{i.label} · {ID_KINDS[i.kind]}</T></View>
                </Pressable>
              ))}
            </Group>
          )}

          {res && shows('money') && res.invest.length > 0 && (
            <Group title="Investments" count={res.invest.length} delay={240}>
              {res.invest.map((i) => (
                <Pressable key={i.id} onPress={() => { tap(); open('Investments'); }} style={rowStyle}>
                  <IconCircle Icon={TrendingUp} size={36} square />
                  <View style={{ flex: 1 }}><T v="title">{i.name}</T><T v="caption">{INVEST_KINDS[i.kind]} · updated {fmtDay(i.updated)}</T></View>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(i.current)}</Amt>
                </Pressable>
              ))}
            </Group>
          )}

          {res && shows('go') && res.vault.length > 0 && (
            <Group title="Vault" count={res.vault.length} delay={280}>
              {res.vault.map((v) => (
                <Pressable key={v.id} onPress={() => { tap(); open('Profile'); }} style={rowStyle}>
                  <IconCircle Icon={KeyRound} size={36} square />
                  <View style={{ flex: 1 }}><T v="title">{v.label}</T><T v="caption">{v.kind} · locked</T></View>
                </Pressable>
              ))}
            </Group>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
