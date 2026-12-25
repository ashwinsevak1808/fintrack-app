import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Copy, CreditCard, Keyboard, Layers, List, Pencil, Plus, QrCode, Receipt, ScanLine, ShieldCheck, Tag, Trash2, User } from 'lucide-react-native';
import { BankCard, IdKind, PayId } from '../types';
import { ID_KINDS } from '../data/seed';
import { C, F, float, shadow } from '../theme';
import { accountMonth, cardOwed, needsLimit, unpaidCardTx } from '../lib/calc';
import { compact, fmtDay, monthLabel, uid } from '../lib/format';
import { useStore } from '../store';
import { Button, Card, Chip, Divider, Empty, Field, IconBtn, IconCircle, Label, Screen, Sheet, T, TitleBar, UnderlineTabs, tap, thud, useRupees } from '../ui/kit';
import { CARD_H, CardFace } from '../ui/parts';
import { BankMark, NetworkMark } from '../ui/brand';
import { DetailRow, SwipeRow, useUndo } from '../ui/ds';
import { AccountSheet } from './AccountScreen';

type Tab = 'cards' | 'ids' | 'accounts';
const APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM', 'Amazon Pay', 'Bank app'];

const STEP = 22;      // how far down each card behind the front one sits
const SHRINK = 0.05;  // how much smaller each card behind gets
const SWIPE = 90;     // drag distance that sends the front card to the back

// A real deck: the front card sits on top, the next two peek out underneath, smaller.
// Swipe the front card sideways (or tap the arrows or dots) to send it to the back.
function Wallet({ cards, onEdit, onRemove, onOpen }: { cards: BankCard[]; onEdit: (c: BankCard) => void; onRemove: (c: BankCard) => void; onOpen: (c: BankCard) => void }) {
  const s = useStore();
  const rs = useRupees();
  const n = cards.length;
  const [front, setFront] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const state = useRef({ n, front });
  state.current = { n, front };
  useEffect(() => { if (front >= n) setFront(0); }, [n]);

  const go = (dir: 1 | -1) => {
    if (busy.current || state.current.n < 2) return;
    busy.current = true;
    tap();
    Animated.timing(x, { toValue: dir * -420, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: false }).start(() => {
      const { n: count, front: f } = state.current;
      setFront((f + (dir === 1 ? 1 : count - 1)) % count);
      x.setValue(0);
      busy.current = false;
    });
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_, g) => x.setValue(g.dx),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > SWIPE || Math.abs(g.vx) > 0.6) go(g.dx < 0 ? 1 : -1);
      else Animated.spring(x, { toValue: 0, useNativeDriver: false, speed: 16, bounciness: 8 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start(),
  })).current;

  if (!n) return null;
  const visible = Math.min(n, 3);
  const progress = x.interpolate({ inputRange: [-140, 0, 140], outputRange: [1, 0, 1], extrapolate: 'clamp' });
  const c = cards[front % n];
  const layers = Array.from({ length: visible }, (_, k) => k).reverse();

  return (
    <View>
      <View style={{ height: CARD_H + (STEP - (CARD_H * SHRINK) / 2) * (visible - 1) + 12, marginTop: 4 }}>
        {layers.map((k) => {
          const card = cards[(front + k) % n];
          const isFront = k === 0;
          const y = isFront ? 0 : Animated.subtract(STEP * k, Animated.multiply(progress, STEP));
          const scale = isFront ? 1 : Animated.add(1 - SHRINK * k, Animated.multiply(progress, SHRINK));
          const style = isFront
            ? { transform: [{ translateX: x }, { rotate: x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-8deg', '0deg', '8deg'] }) }] }
            : { transform: [{ translateY: y }, { scale }], opacity: k === 2 ? Animated.add(0.55, Animated.multiply(progress, 0.45)) : 1 };
          return (
            <Animated.View key={card.id + ':' + k} {...(isFront ? pan.panHandlers : {})}
              style={[{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 10 - k, borderRadius: 14 }, float, { elevation: 8 - k * 2, shadowOpacity: isFront ? 0.18 : 0.08 }, style]}>
              <CardFace c={card} />
            </Animated.View>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
        <IconBtn Icon={ChevronLeft} label="Previous card" size={36} onPress={() => go(-1)} />
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {cards.map((cd, i) => (
            <Pressable key={cd.id} hitSlop={6} accessibilityLabel={`${cd.bank} card`} onPress={() => { tap(); setFront(i); }}>
              <View style={{ width: i === front % n ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: i === front % n ? C.navy : '#C9D0E0' }} />
            </Pressable>
          ))}
        </View>
        <IconBtn Icon={ChevronRight} label="Next card" size={36} onPress={() => go(1)} />
      </View>

      {c.kind === 'Credit' && (c.limit || c.available !== undefined || c.outstanding || s.tx.some((t) => t.card === c.id)) ? (() => {
        const linked = s.tx.some((t) => t.card === c.id);
        const due = cardOwed(c, s.tx);
        const lim = c.limit ?? (c.available !== undefined ? c.available + due : 0);
        const used = lim ? Math.min(1, due / lim) : 0;
        return (
          <Card style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <View>
                <T v="caption">{c.limit && c.available !== undefined ? 'You owe now' : linked && c.outstanding === undefined ? 'Spent on it, not paid yet' : 'Due on this card'}</T>
                <Text style={{ fontFamily: F.bold, fontSize: 24, color: due ? C.ink : C.up, letterSpacing: -0.6, marginTop: 2 }}>{rs(due)}</Text>
              </View>
              {c.dueDate ? <View style={{ alignItems: 'flex-end' }}><T v="caption">Pay by</T><Text style={{ fontFamily: F.bold, fontSize: 14, color: c.dueDate < new Date().toISOString().slice(0, 10) && due ? C.down : C.ink }}>{fmtDay(c.dueDate)}</Text></View> : null}
            </View>
            {lim > 0 && (
              <>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: C.mist, marginTop: 12, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.max(2, used * 100)}%`, height: 8, borderRadius: 4, backgroundColor: C.navy }} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                  <T v="caption">{Math.round(used * 100)}% of {compact(lim, s.hidden)} used</T>
                  {c.available !== undefined && <T v="caption">{compact(c.available, s.hidden)} available</T>}
                </View>
              </>
            )}
            {c.outstanding !== undefined && c.statementAt ? <T v="caption" style={{ marginTop: 6 }}>Last statement: {rs(c.outstanding)} on {fmtDay(c.statementAt.slice(0, 10))}</T> : null}
            {needsLimit(c) ? (
              <Pressable onPress={() => onEdit(c)} style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: C.mist }}>
                <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>Add the card's credit limit for an exact balance</Text>
                <T v="caption">SMS give the available limit ({rs(c.available ?? 0)}); limit minus that is what you owe.</T>
              </Pressable>
            ) : null}
            {c.minDue ? <T v="caption" style={{ marginTop: 6 }}>Minimum due {rs(c.minDue)}</T> : null}
            {c.availableAt ? <T v="caption" style={{ marginTop: 6 }}>Available limit from bank SMS, {fmtDay(c.availableAt.slice(0, 10))}</T> : null}
          </Card>
        );
      })() : null}

      {(() => {
        const mine = s.tx.filter((t) => t.card === c.id);
        const unpaid = unpaidCardTx(s.tx, c.id);
        return (
          <Pressable onPress={() => { tap(); onOpen(c); }} accessibilityRole="button" accessibilityLabel="Card transactions"
            style={({ pressed }) => ({ marginTop: 16, backgroundColor: C.surface, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Receipt size={18} color="#fff" strokeWidth={2.3} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>Card transactions</Text>
              <T v="caption" numberOfLines={1}>{mine.length ? `${mine.length} entries${c.kind === 'Credit' ? ` · ${unpaid.length ? `${rs(cardOwed(c, s.tx))} not paid yet` : 'all paid'}` : ''}` : 'None linked yet. Import card SMS or move spends here'}</T>
            </View>
            <ChevronRight size={18} color={C.ink3} />
          </Pressable>
        );
      })()}

      <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 16 }}>
        <DetailRow Icon={CreditCard} label="Card number" value={c.last4 ? `•••• •••• •••• ${c.last4}` : 'Not added'} muted={!c.last4} />
        <DetailRow Icon={CalendarDays} label="Valid till" value={c.expiry || 'Not added'} muted={!c.expiry} />
        <DetailRow Icon={Tag} label="Network and type" value={[c.network, c.kind].filter(Boolean).join(' · ')} />
        <DetailRow Icon={User} label="Card holder" value={c.holder || 'Not added'} muted={!c.holder} last />
      </Card>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button title="Edit card" Icon={Pencil} size="md" kind="tonal" style={{ flex: 1 }} onPress={() => onEdit(c)} />
        <Button title="Remove" Icon={Trash2} size="md" kind="danger" style={{ flex: 1 }} onPress={() => onRemove(c)} />
      </View>
      {n > 1 && <T v="caption" style={{ textAlign: 'center', marginTop: 12 }}>Swipe the card to see the next one</T>}
    </View>
  );
}

function IdRow({ p, onEdit }: { p: PayId; onEdit: () => void }) {
  const s = useStore();
  const [copied, setCopied] = useState(false);
  const acc = s.accounts.find((a) => a.id === p.account)?.name;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
      {acc ? <BankMark name={acc} size={38} /> : <IconCircle Icon={QrCode} size={38} square />}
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
  const [viewSheet, setViewSheet] = useState(false);
  const [idEdit, setIdEdit] = useState<PayId | null>(null);
  const [idNew, setIdNew] = useState(false);
  const [accSheet, setAccSheet] = useState(false);
  const { undoable, node: undoBar } = useUndo();
  useEffect(() => { if (route.params?.tab) { setTab(route.params.tab); navigation.setParams({ tab: undefined }); } }, [route.params?.tab]);
  useEffect(() => { if (route.params?.add) { setTab('accounts'); setAccSheet(true); navigation.setParams({ add: undefined }); } }, [route.params?.add]);
  const removeCard = (c: BankCard) => undoable(`Removed ${c.bank} card`, () => s.removeCard(c.id));
  const edit = (c: BankCard) => navigation.navigate('AddCard', { id: c.id });
  const accounts = s.accounts.filter((a) => !a.archived).map((a) => accountMonth(s, a, s.month));
  const groups = (Object.keys(ID_KINDS) as IdKind[]).map((k) => ({ k, items: s.ids.filter((x) => x.kind === k) })).filter((g) => g.items.length);

  const add = () => {
    if (tab === 'cards') navigation.navigate('AddCard');
    else if (tab === 'ids') { setIdNew(true); setIdEdit({ id: uid(), kind: 'upi', label: 'GPay', value: '', account: s.accounts[0]?.id }); }
    else setAccSheet(true);
  };

  return (
    <Screen overlay={undoBar}>
      <TitleBar title="Wallet" sub={`${s.cards.length} ${s.cards.length === 1 ? 'card' : 'cards'} · ${s.ids.length} ${s.ids.length === 1 ? 'ID' : 'IDs'} · ${accounts.length} ${accounts.length === 1 ? 'bank' : 'banks'}`} right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {tab === 'cards' && s.cards.length > 0 && <IconBtn Icon={view === 'stack' ? Layers : List} label="Card view" onPress={() => setViewSheet(true)} />}
          <IconBtn Icon={Plus} label="Add" onPress={add} />
        </View>} />
      <UnderlineTabs value={tab} onChange={setTab} style={{ marginBottom: 16 }}
        items={[['cards', 'Cards', s.cards.length], ['ids', 'UPI & IDs', s.ids.length], ['accounts', 'Banks', accounts.length]]} />

      {tab === 'cards' && (
        <>
          {s.cards.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
              <View style={{ width: 120, height: 76, borderRadius: 12, backgroundColor: C.navy, padding: 12, justifyContent: 'space-between', transform: [{ rotate: '-6deg' }] }}>
                <View style={{ width: 22, height: 16, borderRadius: 4, backgroundColor: '#E2CD93' }} />
                <View style={{ flexDirection: 'row', gap: 4 }}>{[0, 1, 2].map((i) => <View key={i} style={{ width: 18, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' }} />)}</View>
              </View>
              <T v="h2" style={{ marginTop: 18 }}>No cards saved</T>
              <T v="label" style={{ textAlign: 'center', marginTop: 4, maxWidth: 280 }}>Scan a card with the camera or type the last 4 digits. The full number is never kept.</T>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' }}>
                <Button title="Type it in" Icon={Keyboard} size="md" kind="tonal" style={{ flex: 1 }} onPress={() => navigation.navigate('AddCard')} />
                <Button title="Scan card" Icon={ScanLine} size="md" style={{ flex: 1 }} onPress={() => navigation.navigate('AddCard', { scan: true })} />
              </View>
            </Card>
          ) : view === 'stack' ? (
            <Wallet cards={s.cards} onEdit={edit} onRemove={removeCard} onOpen={(c) => navigation.navigate('CardActivity', { id: c.id })} />
          ) : (
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {s.cards.map((c, i) => (
                <View key={c.id}>
                  {i > 0 && <Divider inset={86} />}
                  <SwipeRow onDelete={() => removeCard(c)} label="Remove">
                    <Pressable onPress={() => { tap(); edit(c); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 16, opacity: pressed ? 0.6 : 1 })}>
                      <View style={{ width: 56, height: 36, borderRadius: 8, overflow: 'hidden' }}>
                        <CardFace c={c} height={36} compactView />
                        <View style={{ position: 'absolute', left: 6, top: 6 }}><BankMark name={c.bank} size={16} /></View>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T v="title" numberOfLines={1}>{c.bank}</T>
                        <T v="caption">{c.kind}{c.last4 ? ` · •••• ${c.last4}` : ''}{c.expiry ? ` · ${c.expiry}` : ''}</T>
                      </View>
                      <NetworkMark network={c.network} height={18} />
                    </Pressable>
                  </SwipeRow>
                </View>
              ))}
            </Card>
          )}
          {s.cards.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button title="Scan a card" Icon={ScanLine} size="md" kind="tonal" style={{ flex: 1 }} onPress={() => navigation.navigate('AddCard', { scan: true })} />
              <Button title="Type it in" Icon={Keyboard} size="md" kind="tonal" style={{ flex: 1 }} onPress={() => navigation.navigate('AddCard')} />
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, padding: 12, borderRadius: 10, backgroundColor: C.mist }}>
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
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {g.items.map((p, i) => (
                <View key={p.id}>
                  {i > 0 && <Divider inset={66} />}
                  <SwipeRow onDelete={() => undoable(`Deleted ${p.value}`, () => s.removeId(p.id))}>
                    <View style={{ paddingHorizontal: 16 }}><IdRow p={p} onEdit={() => { setIdNew(false); setIdEdit(p); }} /></View>
                  </SwipeRow>
                </View>
              ))}
            </Card>
          </View>
        ))
      )}

      {tab === 'accounts' && (
        <>
          {accounts.length === 0 ? (
            <Card><Empty Icon={CreditCard} title="No bank accounts yet" sub="Add the account your salary lands in, then any others. Balances work out from your entries." action="Add bank account" onAction={() => setAccSheet(true)} /></Card>
          ) : <T v="caption" style={{ marginBottom: 10 }}>{monthLabel(s.month)} · opening balance, money in and out, closing balance</T>}
          <View style={{ gap: 10 }}>
            {accounts.map((a) => (
              <Pressable key={a.acc.id} onPress={() => { tap(); navigation.navigate('Account', { id: a.acc.id }); }}
                style={({ pressed }) => [{ backgroundColor: C.surface, borderRadius: 14, padding: 16, transform: [{ scale: pressed ? 0.98 : 1 }] }, shadow]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <BankMark name={a.acc.name} size={42} />
                  <View style={{ flex: 1 }}>
                    <T v="title">{a.acc.name}</T>
                    <T v="caption">{a.acc.type}{a.acc.last4 ? ` ·· ${a.acc.last4}` : ''}{a.acc.role && a.acc.role.toLowerCase() !== a.acc.type.toLowerCase() ? ` · ${a.acc.role}` : ''}</T>
                  </View>
                  <ChevronRight size={17} color={C.ink3} />
                </View>
                <View style={{ flexDirection: 'row', marginTop: 14, backgroundColor: C.bg, borderRadius: 10, paddingVertical: 10 }}>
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
          {accounts.length > 0 && <Button title="Add bank account" kind="tonal" size="md" Icon={Plus} style={{ marginTop: 14 }} onPress={() => setAccSheet(true)} />}
        </>
      )}

      <Sheet visible={viewSheet} onClose={() => setViewSheet(false)} title="Show cards as">
        {([['stack', 'Card deck', 'Swipe through your cards one by one', Layers], ['list', 'List', 'Every card in one compact list', List]] as const).map(([k, t, sub, I], i) => (
          <View key={k}>
            {i > 0 && <Divider inset={48} />}
            <Pressable accessibilityRole="button" accessibilityLabel={t} onPress={() => { tap(); setView(k); setViewSheet(false); }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
              <IconCircle Icon={I} size={36} square bg={view === k ? C.navy : C.mist} color={view === k ? '#fff' : C.navy} />
              <View style={{ flex: 1 }}><T v="title">{t}</T><T v="caption">{sub}</T></View>
              {view === k && <Check size={18} color={C.navy} strokeWidth={2.6} />}
            </Pressable>
          </View>
        ))}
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
