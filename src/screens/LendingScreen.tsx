import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, HandCoins, Lightbulb, Plus } from 'lucide-react-native';
import { Loan } from '../types';
import { C, F } from '../theme';
import { fmtDay, todayISO, uid } from '../lib/format';
import { useStore } from '../store';
import { Avatar, BigMoney, Button, Card, Divider, Field, Header, IconCircle, Pill, Row, Screen, Section, Choice, Sheet, Bar, T, useRupees } from '../ui/kit';

const SUGGEST_ID = 'seed-12';

export function LendingScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const [open, setOpen] = useState<Loan | null>(null);
  const [pay, setPay] = useState('');
  const [borrow, setBorrow] = useState(false);
  const [bName, setBName] = useState('');
  const [bAmt, setBAmt] = useState('');
  const [bDir, setBDir] = useState<'borrowed' | 'lent'>('borrowed');

  const pending = (l: Loan) => l.amount - l.returned;
  const owed = s.loans.filter((l) => l.dir === 'lent').reduce((x, l) => x + pending(l), 0);
  const owe = s.loans.filter((l) => l.dir === 'borrowed').reduce((x, l) => x + pending(l), 0);
  const suggestion = s.tx.find((t) => t.id === SUGGEST_ID);
  const showSuggestion = suggestion && !s.dismissed.includes(SUGGEST_ID) && !s.loans.some((l) => l.note === `from:${SUGGEST_ID}`);

  const active = s.loans.filter((l) => pending(l) > 0).sort((a, b) => b.date.localeCompare(a.date));
  const settled = s.loans.filter((l) => pending(l) <= 0);

  // Money moves through your first bank account; change it on the entry if it was another one.
  const acc = s.accounts.find((a) => !a.archived)?.id ?? '';

  const recordPayment = (l: Loan, amt: number) => {
    const a = Math.min(amt, pending(l));
    if (a <= 0) return;
    s.updateLoan(l.id, { returned: l.returned + a });
    if (l.dir === 'lent') s.addTx({ id: uid(), date: todayISO(), amount: a, dir: 'in', cat: 'refund', title: `${l.person} repaid`, person: l.person, account: acc });
    else s.addTx({ id: uid(), date: todayISO(), amount: a, dir: 'out', cat: 'other', title: `Repaid ${l.person}`, person: l.person, account: acc });
    setOpen(null);
    setPay('');
  };

  const addRecord = () => {
    const amt = Number(bAmt);
    const name = bName.trim();
    if (!name || !(amt > 0)) return;
    s.addLoan({ id: uid(), person: name, amount: amt, date: todayISO(), dir: bDir, returned: 0 });
    if (bDir === 'borrowed') s.addTx({ id: uid(), date: todayISO(), amount: amt, dir: 'in', cat: 'other', title: `Borrowed from ${name}`, person: name, account: acc });
    else s.addTx({ id: uid(), date: todayISO(), amount: amt, dir: 'out', cat: 'other', title: `Lent to ${name}`, person: name, account: acc });
    setBorrow(false); setBName(''); setBAmt('');
  };

  const LoanRow = ({ l }: { l: Loan }) => {
    const p = (l.returned / l.amount) * 100;
    return (
      <View style={{ paddingVertical: 12 }}>
        <Row left={<Avatar name={l.person} />} title={l.person} sub={`${l.dir === 'lent' ? 'You gave · they return' : 'You took · you return'} · ${fmtDay(l.date)}`}
          right={<View style={{ alignItems: 'flex-end' }}>
            <T v="num" style={{ color: l.dir === 'lent' ? C.up : C.ink }}>{rs(pending(l))}</T>
            <T v="caption">of {rs(l.amount)}</T>
          </View>} onPress={() => setOpen(l)} />
        <Bar pct={p} color={l.dir === 'lent' ? C.up : C.steel} height={6} />
      </View>
    );
  };

  return (
    <Screen>
      <Header title="Money lent & borrowed" sub="Who has to pay back whom" onBack={() => navigation.goBack()} />

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        <Card style={{ flex: 1 }} pad={14}>
          <IconCircle Icon={ArrowDownLeft} size={30} bg={C.upBg} color={C.up} />
          <T v="caption" style={{ marginTop: 10 }}>People owe you</T>
          <BigMoney value={owed} size={22} decimals={false} />
        </Card>
        <Card style={{ flex: 1 }} pad={14}>
          <IconCircle Icon={ArrowUpRight} size={30} bg={C.mist} color={C.navy} />
          <T v="caption" style={{ marginTop: 10 }}>You owe people</T>
          <BigMoney value={owe} size={22} decimals={false} />
        </Card>
      </View>

      {showSuggestion && suggestion && (
        <Card style={{ marginTop: 14, backgroundColor: '#F7F8FC' }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Lightbulb size={18} color={C.warn} strokeWidth={1.8} />
            <View style={{ flex: 1 }}>
              <T v="title">Is {suggestion.person}'s {rs(suggestion.amount)} a loan?</T>
              <T v="label" style={{ marginTop: 3 }}>Your sheet says "{suggestion.note}". If it's coming back, track it here.</T>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <Button title="Track as loan" size="md" style={{ flex: 1 }}
              onPress={() => s.addLoan({ id: uid(), person: suggestion.person!, amount: suggestion.amount, date: suggestion.date, dir: 'lent', returned: 0, note: `from:${SUGGEST_ID}` })} />
            <Button title="Not a loan" size="md" kind="outline" style={{ flex: 1 }} onPress={() => s.dismiss(SUGGEST_ID)} />
          </View>
        </Card>
      )}

      <Card style={{ marginTop: 14, gap: 8 }} pad={14}>
        <T v="label"><Text style={{ fontFamily: F.bold, color: C.ink }}>Lent</Text>: you gave someone money and they will give it back.</T>
        <T v="label"><Text style={{ fontFamily: F.bold, color: C.ink }}>Borrowed</Text>: someone gave you money and you have to give it back.</T>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button title="I gave money" size="md" kind="tonal" Icon={ArrowUpRight} style={{ flex: 1 }} onPress={() => { setBDir('lent'); setBorrow(true); }} />
        <Button title="I took money" size="md" kind="tonal" Icon={ArrowDownLeft} style={{ flex: 1 }} onPress={() => { setBDir('borrowed'); setBorrow(true); }} />
      </View>

      <Section title="Still to be paid back" />
      {active.length === 0 ? (
        <Card><T v="label">Nobody owes anything. When you give or take money that has to come back, add it here.</T></Card>
      ) : (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          {active.map((l, i) => <View key={l.id}>{i > 0 && <Divider />}<LoanRow l={l} /></View>)}
        </Card>
      )}

      {settled.length > 0 && (
        <>
          <Section title="Paid back" />
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {settled.map((l, i) => (
              <View key={l.id}>{i > 0 && <Divider inset={52} />}
                <Row left={<Avatar name={l.person} />} title={l.person} sub={`${l.dir === 'lent' ? 'You gave' : 'You took'} ${fmtDay(l.date)}`} right={<Pill text="Paid back" tone="up" />} />
              </View>
            ))}
          </Card>
        </>
      )}

      <Sheet visible={!!open} onClose={() => { setOpen(null); setPay(''); }}>
        {open && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={open.person} size={44} />
              <View style={{ flex: 1 }}>
                <T v="h2">{open.person}</T>
                <T v="caption">{open.dir === 'lent' ? 'Owes you' : 'You owe'} {rs(pending(open))} of {rs(open.amount)}</T>
              </View>
            </View>
            <View style={{ marginTop: 16 }}>
              <Field label={open.dir === 'lent' ? 'Amount they returned' : 'Amount you paid back'} value={pay} onChangeText={(v) => setPay(v.replace(/[^\d]/g, ''))} placeholder="0" numeric />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button title="Record" kind="outline" style={{ flex: 1 }} disabled={!(Number(pay) > 0)} onPress={() => recordPayment(open, Number(pay))} />
              <Button title="Settle in full" style={{ flex: 1 }} onPress={() => recordPayment(open, pending(open))} />
            </View>
            <Button title="Delete record" kind="danger" size="md" style={{ marginTop: 10 }} onPress={() => { s.removeLoan(open.id); setOpen(null); }} />
          </>
        )}
      </Sheet>

      <Sheet visible={borrow} onClose={() => setBorrow(false)}>
        <T v="h2">{bDir === 'lent' ? 'You gave money' : 'You took money'}</T>
        <Choice items={[['lent', 'I gave (lent)'], ['borrowed', 'I took (borrowed)']]} value={bDir} onChange={setBDir} style={{ marginTop: 14 }} />
        <View style={{ gap: 10, marginTop: 12 }}>
          <Field label={bDir === 'borrowed' ? 'Who gave it to you' : 'Who you gave it to'} value={bName} onChangeText={setBName} placeholder="Name" />
          <Field label="Amount" value={bAmt} onChangeText={(v) => setBAmt(v.replace(/[^\d]/g, ''))} placeholder="0" numeric />
        </View>
        <Button title="Save" style={{ marginTop: 16 }} disabled={!bName.trim() || !(Number(bAmt) > 0)} onPress={addRecord} />
      </Sheet>
    </Screen>
  );
}
