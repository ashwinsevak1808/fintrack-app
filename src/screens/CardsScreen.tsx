import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Landmark, Lock, Pencil, ShieldCheck, Wifi } from 'lucide-react-native';
import { BankCard } from '../types';
import { ACCOUNTS } from '../data/seed';
import { C, F } from '../theme';
import { inRange, summary } from '../lib/calc';
import { monthName } from '../lib/format';
import { useStore } from '../store';
import { Button, Card, Chip, Divider, Field, IconCircle, Row, Screen, Section, Sheet, T, TitleBar, tap, useRupees } from '../ui/kit';

const NETWORKS = ['RuPay', 'Visa', 'Mastercard'];

function CardFace({ c, onPress }: { c: BankCard; onPress: () => void }) {
  const silver = c.tone === 'silver';
  const fg = silver ? C.ink : '#fff';
  const dim = silver ? C.ink2 : 'rgba(255,255,255,0.62)';
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={`Edit ${c.bank} card`}>
      <LinearGradient colors={silver ? ['#FBFCFE', '#DCE2EE'] : ['#3A4E93', '#18224D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ height: 196, borderRadius: 24, padding: 20, justifyContent: 'space-between', overflow: 'hidden', borderWidth: silver ? 1 : 0, borderColor: '#E1E6F0' }}>
        <View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, right: -90, bottom: -150, backgroundColor: silver ? 'rgba(35,51,107,0.05)' : 'rgba(255,255,255,0.06)' }} />
        <View style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, right: -40, bottom: -110, backgroundColor: silver ? 'rgba(35,51,107,0.05)' : 'rgba(255,255,255,0.06)' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontFamily: F.semi, fontSize: 17, color: fg, letterSpacing: -0.2 }}>{c.short}</Text>
            <Text style={{ fontFamily: F.reg, fontSize: 11.5, color: dim, marginTop: 2 }}>{c.role}</Text>
          </View>
          <Wifi size={20} color={dim} strokeWidth={1.6} style={{ transform: [{ rotate: '90deg' }] }} />
        </View>
        <View style={{ width: 40, height: 30, borderRadius: 7, backgroundColor: silver ? '#D6C08C' : '#C9B47F', opacity: 0.9 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <Text style={{ fontFamily: F.reg, fontSize: 17, color: fg, letterSpacing: 2, fontVariant: ['tabular-nums'] }}>••••  ••••  ••••  {c.last4 || '····'}</Text>
            <Text style={{ fontFamily: F.reg, fontSize: 11, color: dim, marginTop: 6 }}>{c.expiry ? `Valid thru ${c.expiry}` : 'Tap to add last 4 digits and expiry'}</Text>
          </View>
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: fg, fontStyle: 'italic' }}>{c.network}</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export function CardsScreen() {
  const s = useStore();
  const rs = useRupees();
  const [edit, setEdit] = useState<BankCard | null>(null);
  const [last4, setLast4] = useState('');
  const [expiry, setExpiry] = useState('');
  const [network, setNetwork] = useState('');

  const open = (c: BankCard) => { setEdit(c); setLast4(c.last4); setExpiry(c.expiry); setNetwork(c.network); };
  const fmtExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };
  const valid = /^\d{4}$/.test(last4) || last4 === '';
  const save = () => {
    if (!edit || !valid) return;
    s.updateCard(edit.id, { last4, expiry, network });
    setEdit(null);
  };

  const monthTx = inRange(s.tx, { kind: 'month', month: s.month });

  return (
    <Screen>
      <TitleBar title="Cards & banks" />
      <View style={{ gap: 14 }}>
        {s.cards.map((c) => <CardFace key={c.id} c={c} onPress={() => open(c)} />)}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, padding: 12, borderRadius: 14, backgroundColor: C.mist }}>
        <ShieldCheck size={18} color={C.navy} strokeWidth={1.7} />
        <T v="caption" style={{ flex: 1, color: C.ink2 }}>Only the last 4 digits and expiry are kept. Full card numbers and CVV are never stored.</T>
      </View>

      <Section title={`Accounts · ${monthName(s.month)}`} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {ACCOUNTS.map((a, i) => {
          const acc = summary(monthTx.filter((t) => t.account === a.id));
          const inTransfers = monthTx.filter((t) => t.dir === 'transfer' && t.toAccount === a.id).reduce((x, t) => x + t.amount, 0);
          const outTransfers = monthTx.filter((t) => t.dir === 'transfer' && t.account === a.id).reduce((x, t) => x + t.amount, 0);
          const net = acc.left + inTransfers - outTransfers;
          return (
            <View key={a.id}>
              {i > 0 && <Divider inset={52} />}
              <Row left={<IconCircle Icon={Landmark} />} title={a.name} sub={`In ${rs(acc.tin)} · out ${rs(acc.tout)}`}
                right={<T v="num" style={{ color: net < 0 ? C.down : C.ink }}>{rs(net)}</T>} />
            </View>
          );
        })}
      </Card>
      <T v="caption" style={{ marginTop: 8 }}>Net movement this month from your entries, not the live bank balance.</T>

      <Sheet visible={!!edit} onClose={() => setEdit(null)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <IconCircle Icon={Pencil} size={36} />
          <View>
            <T v="h2">{edit?.bank}</T>
            <T v="caption">{edit?.role}</T>
          </View>
        </View>
        <View style={{ gap: 10, marginTop: 18 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Last 4 digits" value={last4} onChangeText={(v) => setLast4(v.replace(/\D/g, '').slice(0, 4))} placeholder="1234" numeric /></View>
            <View style={{ flex: 1 }}><Field label="Expiry" value={expiry} onChangeText={(v) => setExpiry(fmtExpiry(v))} placeholder="MM/YY" numeric /></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {NETWORKS.map((n) => <Chip key={n} label={n} on={network === n} onPress={() => setNetwork(network === n ? '' : n)} />)}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <Lock size={13} color={C.ink3} />
            <T v="caption">No CVV or PIN fields, on purpose.</T>
          </View>
        </View>
        <Button title="Save card" style={{ marginTop: 18 }} onPress={save} disabled={!valid} />
      </Sheet>
    </Screen>
  );
}
