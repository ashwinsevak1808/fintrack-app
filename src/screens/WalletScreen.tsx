import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Check, ChevronRight, Copy, Landmark, Layers, List, Pencil, Plus, QrCode, ShieldCheck, Trash2 } from 'lucide-react-native';
import { BankCard, IdKind, PayId } from '../types';
import { ID_KINDS } from '../data/seed';
import { C, F, shadow } from '../theme';
import { accountMonth } from '../lib/calc';
import { compact, monthLabel, uid } from '../lib/format';
import { useStore } from '../store';
import { Button, Card, Chip, Divider, Empty, Field, IconBtn, IconCircle, Label, Screen, Segmented, Sheet, T, TitleBar, UnderlineTabs, tap, thud, useRupees } from '../ui/kit';
import { CARD_H, CardFace, cardColors } from '../ui/parts';
import { AccountSheet } from './AccountScreen';

type Tab = 'cards' | 'ids' | 'accounts';
const APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM', 'Amazon Pay', 'Bank app'];

const PEEK = 66;      // how much of each card shows in the closed stack
const GAP = 22;       // space under the open card
const STRIP = 12;     // how much of each card shows in the stack under an open card

function Wallet({ cards, onEdit, onRemove }: { cards: BankCard[]; onEdit: (c: BankCard) => void; onRemove: (c: BankCard) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const ys = useRef<Animated.Value[]>([]).current;
  while (ys.length < cards.length) ys.push(new Animated.Value(ys.length * PEEK));
  const n = cards.length;
  const closedH = (n - 1) * PEEK + CARD_H;
  const openH = n > 1 ? CARD_H + GAP + (n - 2) * STRIP + 46 : CARD_H;
  const height = useRef(new Animated.Value(closedH)).current;

  useEffect(() => {
    const target = (i: number) => {
      if (sel === null) return i * PEEK;
      if (i === sel) return 0;
      const j = i < sel ? i : i - 1;
      return CARD_H + GAP + j * STRIP;
    };
    Animated.parallel([
      ...cards.map((_, i) => Animated.spring(ys[i], { toValue: target(i), useNativeDriver: false, speed: 14, bounciness: 7 })),
      Animated.timing(height, { toValue: sel === null ? closedH : openH, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start();
  }, [sel, n]);

  useEffect(() => { if (sel !== null && sel >= n) setSel(null); }, [n]);
  const c = sel !== null ? cards[sel] : null;

  return (
    <View>
      <Animated.View style={{ height, overflow: 'hidden', marginTop: 6 }}>
        {cards.map((card, i) => (
          <Animated.View key={card.id} style={[{ position: 'absolute', left: 0, right: 0, transform: [{ translateY: ys[i] }] }, shadow, { shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 + i }]}>
            <Pressable onPress={() => { tap(); setSel(sel === i ? null : i); }} accessibilityRole="button" accessibilityLabel={`${card.bank} card`}>
              <CardFace c={card} />
            </Pressable>
          </Animated.View>
        ))}
      </Animated.View>
      {c ? (
        <View style={{ marginTop: 16 }}>
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {[['Bank', c.bank], ['Type', `${c.kind} card`], ['Number', c.last4 ? `•••• ${c.last4}` : 'Not added'], ['Expires', c.expiry || 'Not added'], ['Network', c.network || 'Not added']].map(([k, v], i) => (
              <View key={k}>
                {i > 0 && <Divider />}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13 }}>
                  <T v="label">{k}</T>
                  <T v="title">{v}</T>
                </View>
              </View>
            ))}
          </Card>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Button title="Edit card" Icon={Pencil} size="md" kind="outline" style={{ flex: 1 }} onPress={() => onEdit(c)} />
            <Button title="Remove" Icon={Trash2} size="md" kind="danger" style={{ flex: 1 }} onPress={() => onRemove(c)} />
          </View>
        </View>
      ) : (
        n > 0 && <T v="caption" style={{ textAlign: 'center', marginTop: 12 }}>Tap a card to open it</T>
      )}
    </View>
  );
}


function IdRow({ p, onEdit }: { p: PayId; onEdit: () => void }) {
  const s = useStore();
  const [copied, setCopied] = useState(false);
  const acc = s.accounts.find((a) => a.id === p.account)?.name;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
      <IconCircle Icon={QrCode} size={36} square />
      <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => { tap(); onEdit(); }}>
        <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }} numberOfLines={1} selectable>{p.value}</Text>
        <T v="caption" numberOfLines={1} style={{ marginTop: 1 }}>{p.label}{acc ? ` · ${acc}` : ''}</T>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Copy ${p.value}`} hitSlop={6}
        onPress={async () => { await Clipboard.setStringAsync(p.value); thud(); setCopied(true); setTimeout(() => setCopied(false), 1400); }}
        style={({ pressed }) => ({ height: 30, paddingHorizontal: 10, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: copied ? C.upBg : C.mist, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        {copied ? <Check size={13} color={C.up} strokeWidth={2.8} /> : <Copy size={13} color={C.navy} strokeWidth={2.4} />}
        <Text style={{ fontFamily: F.bold, fontSize: 12, color: copied ? C.up : C.navy }}>{copied ? 'Copied' : 'Copy'}</Text>
      </Pressable>
    </View>
  );
}

export function WalletScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? 'cards');
  const [view, setView] = useState<'stack' | 'list'>('stack');
  const [remove, setRemove] = useState<BankCard | null>(null);
  const [idEdit, setIdEdit] = useState<PayId | null>(null);
  const [idNew, setIdNew] = useState(false);
  const [accSheet, setAccSheet] = useState(false);
  useEffect(() => { if (route.params?.tab) { setTab(route.params.tab); navigation.setParams({ tab: undefined }); } }, [route.params?.tab]);
  const edit = (c: BankCard) => navigation.navigate('AddCard', { id: c.id });
  const accounts = s.accounts.filter((a) => !a.archived).map((a) => accountMonth(s, a, s.month));
  const groups = (Object.keys(ID_KINDS) as IdKind[]).map((k) => ({ k, items: s.ids.filter((x) => x.kind === k) })).filter((g) => g.items.length);

  const add = () => {
    if (tab === 'cards') navigation.navigate('AddCard');
    else if (tab === 'ids') { setIdNew(true); setIdEdit({ id: uid(), kind: 'upi', label: 'GPay', value: '', account: s.accounts[0]?.id }); }
    else setAccSheet(true);
  };

  return (
    <Screen>
      <TitleBar title="Wallet" sub={`${s.cards.length} cards · ${s.ids.length} IDs · ${accounts.length} banks`} right={<IconBtn Icon={Plus} label="Add" onPress={add} />} />
      <UnderlineTabs value={tab} onChange={setTab} style={{ marginBottom: 16 }}
        items={[['cards', 'Cards', s.cards.length], ['ids', 'UPI & IDs', s.ids.length], ['accounts', 'Banks', accounts.length]]} />

      {tab === 'cards' && (
        <>
          <Segmented items={[['stack', 'Stack', Layers], ['list', 'List', List]]} value={view} onChange={setView} style={{ marginBottom: 14 }} />
          {s.cards.length === 0 ? (
            <Pressable onPress={() => navigation.navigate('AddCard')}
              style={{ height: CARD_H, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: '#C9D0E0', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Plus size={26} color={C.ink} strokeWidth={2.4} />
              <T v="title">Add your first card</T>
            </Pressable>
          ) : view === 'stack' ? (
            <Wallet cards={s.cards} onEdit={edit} onRemove={setRemove} />
          ) : (
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {s.cards.map((c, i) => {
                const [a] = cardColors(c.theme);
                return (
                  <View key={c.id}>
                    {i > 0 && <Divider inset={72} />}
                    <Pressable onPress={() => { tap(); edit(c); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, opacity: pressed ? 0.6 : 1 })}>
                      <View style={{ width: 56, height: 36, borderRadius: 8, overflow: 'hidden', borderWidth: a === '#FAFBFD' ? 1 : 0, borderColor: C.line }}>
                        <CardFace c={c} height={36} compactView />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T v="title">{c.bank}</T>
                        <T v="caption">{c.kind}{c.last4 ? ` · •••• ${c.last4}` : ''}{c.expiry ? ` · ${c.expiry}` : ''}</T>
                      </View>
                      <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.ink2 }}>{c.network}</Text>
                      <ChevronRight size={17} color={C.ink3} />
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, padding: 12, borderRadius: 16, backgroundColor: C.mist }}>
            <ShieldCheck size={17} color={C.navy} strokeWidth={2.2} />
            <T v="caption" style={{ flex: 1, color: C.ink2 }}>Only the last 4 digits and expiry are kept. Full card numbers and CVV are never stored.</T>
          </View>
        </>
      )}

      {tab === 'ids' && (
        groups.length === 0 ? (
          <Card><Empty Icon={QrCode} title="No UPI IDs yet" sub="Keep your UPI IDs, wallets and FASTag here, ready to copy and share." action="Add UPI ID" onAction={add} /></Card>
        ) : groups.map((g) => (
          <View key={g.k} style={{ marginBottom: 14 }}>
            <Label>{ID_KINDS[g.k].toUpperCase()}</Label>
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {g.items.map((p, i) => (
                <View key={p.id}>{i > 0 && <Divider inset={48} />}<IdRow p={p} onEdit={() => { setIdNew(false); setIdEdit(p); }} /></View>
              ))}
            </Card>
          </View>
        ))
      )}

      {tab === 'accounts' && (
        <>
          <T v="caption" style={{ marginBottom: 10 }}>{monthLabel(s.month)} · opening balance, money in and out, closing balance</T>
          <View style={{ gap: 10 }}>
            {accounts.map((a) => (
              <Pressable key={a.acc.id} onPress={() => { tap(); navigation.navigate('Account', { id: a.acc.id }); }}
                style={({ pressed }) => [{ backgroundColor: C.surface, borderRadius: 20, padding: 16, transform: [{ scale: pressed ? 0.98 : 1 }] }, shadow]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <IconCircle Icon={Landmark} size={38} square />
                  <View style={{ flex: 1 }}>
                    <T v="title">{a.acc.name}</T>
                    <T v="caption">{a.acc.type}{a.acc.last4 ? ` · ••${a.acc.last4}` : ''} · {a.acc.role}</T>
                  </View>
                  <ChevronRight size={17} color={C.ink3} />
                </View>
                <View style={{ flexDirection: 'row', marginTop: 14, backgroundColor: C.bg, borderRadius: 14, paddingVertical: 10 }}>
                  {[['Opening', a.opening, C.ink], ['In', a.tin, C.up], ['Out', a.tout, C.ink], ['Closing', a.closing, C.navy]].map(([l, v, c], i) => (
                    <View key={l as string} style={{ flex: 1, paddingHorizontal: 10, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.line }}>
                      <T v="caption">{l as string}</T>
                      <Text style={{ fontFamily: F.bold, fontSize: 13, color: c as string, marginTop: 2, fontVariant: ['tabular-nums'] }} numberOfLines={1}>{compact(v as number, s.hidden)}</Text>
                    </View>
                  ))}
                </View>
              </Pressable>
            ))}
          </View>
          <Button title="Add bank account" kind="tonal" size="md" Icon={Plus} style={{ marginTop: 14 }} onPress={() => setAccSheet(true)} />
        </>
      )}

      <Sheet visible={!!remove} onClose={() => setRemove(null)} title={`Remove ${remove?.bank ?? ''} card?`} sub="Only the card details are removed. Entries stay as they are.">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancel" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setRemove(null)} />
          <Button title="Remove" size="md" style={{ flex: 1 }} color={C.down} onPress={() => { s.removeCard(remove!.id); setRemove(null); }} />
        </View>
      </Sheet>

      <IdSheet item={idEdit} isNew={idNew} onClose={() => setIdEdit(null)} />
      <AccountSheet visible={accSheet} onClose={() => setAccSheet(false)} />
    </Screen>
  );
}

function IdSheet({ item, isNew, onClose }: { item: PayId | null; isNew: boolean; onClose: () => void }) {
  const s = useStore();
  const [d, setD] = useState<PayId | null>(item);
  const [del, setDel] = useState(false);
  useEffect(() => { setD(item); setDel(false); }, [item]);
  const valid = !!d && d.value.trim().length > 2 && (d.kind !== 'upi' || /^[\w.\-]+@[\w.\-]+$/.test(d.value.trim()));
  return (
    <Sheet visible={!!item} onClose={onClose} title={isNew ? 'Add UPI ID or handle' : 'Edit'}
      footer={del ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Keep" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setDel(false)} />
          <Button title="Delete" size="md" color={C.down} style={{ flex: 1 }} onPress={() => { s.removeId(d!.id); onClose(); }} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {!isNew && <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }} onPress={() => setDel(true)} />}
          <Button title="Save" size="md" style={{ flex: 2 }} disabled={!valid} onPress={() => { s.saveId({ ...d!, value: d!.value.trim(), label: d!.label.trim() || ID_KINDS[d!.kind] }); thud(); onClose(); }} />
        </View>
      )}>
      {d && (
        <View style={{ gap: 18 }}>
          <View>
            <Label>Type</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(ID_KINDS) as IdKind[]).map((k) => <Chip key={k} label={ID_KINDS[k]} on={d.kind === k} onPress={() => setD({ ...d, kind: k })} />)}
            </View>
          </View>
          <Field label={d.kind === 'upi' ? 'UPI ID' : d.kind === 'fastag' ? 'Vehicle or tag number' : 'ID or number'} value={d.value} caps="none"
            placeholder={d.kind === 'upi' ? 'name@okicici' : ''} onChangeText={(v) => setD({ ...d, value: v })}
            error={d.kind === 'upi' && d.value.length > 3 && !valid ? 'A UPI ID looks like name@bank' : undefined} />
          <View>
            <Field label="App or label" value={d.label} onChangeText={(v) => setD({ ...d, label: v })} />
            {d.kind === 'upi' && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {APPS.map((a) => <Chip key={a} label={a} on={d.label === a} onPress={() => setD({ ...d, label: a })} />)}
              </View>
            )}
          </View>
          <View>
            <Label>Linked bank account</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {s.accounts.filter((a) => !a.archived).map((a) => <Chip key={a.id} label={a.name} on={d.account === a.id} onPress={() => setD({ ...d, account: d.account === a.id ? undefined : a.id })} />)}
            </View>
          </View>
        </View>
      )}
    </Sheet>
  );
}
