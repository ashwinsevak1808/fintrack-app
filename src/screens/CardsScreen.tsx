import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { ChevronRight, Landmark, Layers, List, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react-native';
import { BankCard } from '../types';
import { ACCOUNTS } from '../data/seed';
import { C, F, shadow } from '../theme';
import { inRange, summary } from '../lib/calc';
import { monthName } from '../lib/format';
import { useStore } from '../store';
import { Button, Card, Divider, IconBtn, IconCircle, Row, Screen, Section, Segmented, Sheet, T, TitleBar, tap, useRupees } from '../ui/kit';
import { CARD_H, CardFace, cardColors } from '../ui/parts';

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

export function CardsScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const [view, setView] = useState<'stack' | 'list'>('stack');
  const [remove, setRemove] = useState<BankCard | null>(null);
  const monthTx = useMemo(() => inRange(s.tx, { kind: 'month', month: s.month }), [s.tx, s.month]);
  const edit = (c: BankCard) => navigation.navigate('AddCard', { id: c.id });

  return (
    <Screen>
      <TitleBar title="Wallet" sub={`${s.cards.length} cards`} right={<IconBtn Icon={Plus} label="Add card" onPress={() => navigation.navigate('AddCard')} />} />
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
                <Pressable onPress={() => { tap(); edit(c); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ width: 58, height: 38, borderRadius: 8, overflow: 'hidden', borderWidth: a === '#FAFBFD' ? 1 : 0, borderColor: C.line }}>
                    <CardFace c={c} height={38} compactView />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T v="title">{c.bank}</T>
                    <T v="caption">{c.kind}{c.last4 ? ` · •••• ${c.last4}` : ''}{c.expiry ? ` · ${c.expiry}` : ''}</T>
                  </View>
                  <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.ink2 }}>{c.network}</Text>
                  <ChevronRight size={17} color={C.ink3} />
                </Pressable>
              </View>
            );
          })}
        </Card>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, padding: 14, borderRadius: 18, backgroundColor: C.mist }}>
        <ShieldCheck size={19} color={C.navy} strokeWidth={2.2} />
        <T v="caption" style={{ flex: 1, color: C.ink2 }}>Only the last 4 digits and expiry are kept. Full card numbers and CVV are never stored.</T>
      </View>

      <Section title={`Accounts · ${monthName(s.month)}`} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {ACCOUNTS.map((a, i) => {
          const acc = summary(monthTx.filter((t) => t.account === a.id));
          const tIn = monthTx.filter((t) => t.dir === 'transfer' && t.toAccount === a.id).reduce((x, t) => x + t.amount, 0);
          const tOut = monthTx.filter((t) => t.dir === 'transfer' && t.account === a.id).reduce((x, t) => x + t.amount, 0);
          const net = acc.left + tIn - tOut;
          return (
            <View key={a.id}>
              {i > 0 && <Divider inset={52} />}
              <Row left={<IconCircle Icon={Landmark} square />} title={a.name} sub={`In ${rs(acc.tin)} · out ${rs(acc.tout)}`}
                right={<Text style={{ fontFamily: F.bold, fontSize: 15, color: net < 0 ? C.down : C.ink }}>{rs(net)}</Text>} />
            </View>
          );
        })}
      </Card>
      <T v="caption" style={{ marginTop: 8 }}>Net movement this month from your entries, not the live bank balance.</T>

      <Sheet visible={!!remove} onClose={() => setRemove(null)}>
        <T v="h2">Remove {remove?.bank} card?</T>
        <T v="label" style={{ marginTop: 6 }}>Only the card details are removed. Entries stay as they are.</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Button title="Cancel" kind="outline" style={{ flex: 1 }} onPress={() => setRemove(null)} />
          <Button title="Remove" style={{ flex: 1 }} color={C.down} onPress={() => { s.removeCard(remove!.id); setRemove(null); }} />
        </View>
      </Sheet>
    </Screen>
  );
}
