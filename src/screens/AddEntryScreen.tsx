import React, { useState } from 'react';
import { budgetAlert } from '../lib/notify';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { AccountId, CatId, EntryType } from '../types';
import { CATS, IN_CATS, OUT_CATS } from '../data/seed';
import { C, F, card } from '../theme';
import { allocRow, isActive, monthPlan } from '../lib/calc';
import { iconOf } from '../lib/icons';
import { addDays, inr, monthKey, relDay, todayISO, uid } from '../lib/format';
import { useStore } from '../store';
import { Button, Chip, Field, Header, IconBtn, Label, Sheet, T, UnderlineTabs, inputStyle, useRupees } from '../ui/kit';
import { CAT_ICON } from '../ui/parts';

const MAX = 99999999;

export function AddEntryScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const editing = s.tx.find((t) => t.id === route.params?.id);
  const accounts = s.accounts.filter((a) => !a.archived || a.id === editing?.account);
  const firstSpend = s.allocs.find((a) => a.kind === 'spend' && isActive(a, s.month))?.id ?? s.allocs[0]?.id ?? '';
  const [type, setType] = useState<EntryType>(editing ? (editing.dir as EntryType) : route.params?.type ?? 'out');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [account, setAccount] = useState<AccountId>(editing?.account ?? route.params?.account ?? accounts[0]?.id ?? '');
  const [toAccount, setToAccount] = useState<AccountId>(editing?.toAccount ?? accounts.find((a) => a.id !== account)?.id ?? '');
  const [alloc, setAlloc] = useState<string>(editing?.alloc ?? route.params?.alloc ?? firstSpend);
  const [cat, setCat] = useState<CatId>(editing?.cat ?? (type === 'in' ? 'salary' : 'other'));
  const [date, setDate] = useState(editing?.date ?? (s.month < monthKey(todayISO()) ? `${s.month}-${String(new Date(+s.month.slice(0, 4), +s.month.slice(5, 7), 0).getDate()).padStart(2, '0')}` : todayISO()));
  const [title, setTitle] = useState(editing?.title ?? '');
  const [person, setPerson] = useState(editing?.person ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [done, setDone] = useState<string | null>(null);

  const value = Number(amount || 0);
  const isOut = type === 'out' || type === 'lent';
  const plan = monthPlan(s, monthKey(date));
  const row = plan.rows.find((r) => r.a.id === alloc);
  const budget = row?.avail ?? 0;
  const leftAfter = (row?.left ?? 0) - value + (editing && editing.alloc === alloc && editing.dir === 'out' ? editing.amount : 0);
  const choices = s.allocs.filter((a) => isActive(a, monthKey(date)) || a.id === alloc);
  const toAcc: AccountId = toAccount && toAccount !== account ? toAccount : accounts.find((a) => a.id !== account)?.id ?? '';

  const switchType = (t: EntryType) => {
    setType(t);
    setCat(t === 'in' ? 'salary' : t === 'transfer' ? 'transfer' : 'other');
  };

  // Typed on the phone's own keyboard. Keeps digits and one decimal point (2 places), shown with Indian commas.
  const onAmount = (t: string) => {
    let raw = t.replace(/[^0-9.]/g, '');
    const dot = raw.indexOf('.');
    if (dot >= 0) raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    raw = raw.replace(/^0+(?=\d)/, '');
    if (Number(raw || 0) > MAX) return;
    setAmount(raw);
  };
  const shown = amount ? inr(Math.floor(Number(amount.split('.')[0] || 0))) + (amount.includes('.') ? '.' + amount.split('.')[1] : '') : '';
  const [focus, setFocus] = useState(false);

  const needsPerson = type === 'lent';
  const ready = value > 0 && !!account && (!needsPerson || person.trim().length > 0) && (type !== 'transfer' || !!toAcc);

  const save = () => {
    if (!ready) return;
    const p = person.trim() || undefined;
    const base = { id: editing?.id ?? uid(), date, amount: value, account, note: note.trim() || undefined };
    const before = isOut && alloc ? allocRow(s, s.allocs.find((a) => a.id === alloc)!, monthKey(date)) : null;
    let t;
    if (type === 'transfer') {
      t = { ...base, dir: 'transfer' as const, cat: 'transfer' as CatId, title: title.trim() || `Transfer to ${s.accounts.find((a) => a.id === toAcc)?.name ?? ''}`, toAccount: toAcc };
    } else if (type === 'lent') {
      t = { ...base, dir: 'out' as const, cat: 'other' as CatId, alloc, person: p, title: `Lent to ${p}` };
      if (!editing) s.addLoan({ id: uid(), person: p!, amount: value, date, dir: 'lent', returned: 0, note: base.note });
    } else {
      t = { ...base, dir: type, cat, alloc: type === 'out' ? alloc : undefined, person: p, title: title.trim() || p || CATS[cat].name };
    }
    if (editing) s.updateTx(t); else s.addTx(t);
    if (before && s.notif.budget && before.avail > 0) {
      const spentAfter = before.spent + value - (editing && editing.alloc === alloc ? editing.amount : 0);
      budgetAlert(before.a.name, before.pct, (spentAfter / before.avail) * 100, before.avail - spentAfter - before.swept);
    }
    if (monthKey(date) !== s.month) s.setMonth(monthKey(date));
    setDone(`${editing ? 'Updated' : type === 'in' ? 'Added' : type === 'transfer' ? 'Moved' : type === 'lent' ? 'Lent' : 'Spent'} ${rs(value)}`);
  };

  const reset = () => { if (editing) { navigation.goBack(); return; } setAmount(''); setTitle(''); setPerson(''); setNote(''); setDone(null); };

  const saveLabel = !value ? 'Enter an amount' : needsPerson && !person.trim() ? 'Add who you lent to'
    : editing ? 'Save changes' : type === 'in' ? 'Save income' : type === 'transfer' ? 'Save transfer' : type === 'lent' ? 'Save loan' : 'Save expense';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ paddingHorizontal: 20 }}>
          <Header title={editing ? 'Edit entry' : 'New entry'} onBack={() => navigation.goBack()} close />
          <UnderlineTabs items={[['out', 'Expense'], ['in', 'Income'], ['transfer', 'Transfer'], ['lent', 'Lent']]} value={type} onChange={switchType} style={{ marginTop: 2 }} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={[card, { padding: 16 }]}>
            <Label style={{ marginBottom: 2, color: focus ? C.navy : C.ink3 }}>Amount</Label>
            <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: focus ? C.navy : C.line, paddingBottom: 4 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 38, color: value ? C.ink : C.ink3, letterSpacing: -1, marginRight: 4 }}>₹</Text>
              <TextInput value={shown} onChangeText={onAmount} placeholder="0" placeholderTextColor="#C2C8D6" keyboardType="decimal-pad" autoFocus={!editing}
                onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} accessibilityLabel="Amount" returnKeyType="done"
                style={[inputStyle, { flex: 1, minWidth: 0, fontFamily: F.bold, fontSize: 38, color: C.ink, letterSpacing: -1, paddingVertical: 2, fontVariant: ['tabular-nums'] }]} />
            </View>
            {isOut && value > 0 && budget > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
                {leftAfter < 0 ? <AlertTriangle size={14} color={C.down} /> : <CheckCircle2 size={14} color={C.up} />}
                <T v="caption" style={{ color: leftAfter < 0 ? C.down : C.up, flex: 1 }}>
                  {leftAfter < 0 ? `Goes ${rs(-leftAfter)} over ${row?.a.name}` : `${rs(leftAfter)} left in ${row?.a.name} after this`}
                </T>
              </View>
            ) : null}
          </View>

          <View>
            <Label>{type === 'transfer' ? 'From' : type === 'in' ? 'Into' : 'Paid from'}</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {accounts.map((a) => <Chip key={a.id} label={a.name} sub={a.type} on={a.id === account} onPress={() => setAccount(a.id)} />)}
            </View>
            {type === 'transfer' && (
              <>
                <Label style={{ marginTop: 14 }}>To</Label>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {accounts.filter((a) => a.id !== account).map((a) => <Chip key={a.id} label={a.name} sub={a.type} on={a.id === toAcc} onPress={() => setToAccount(a.id)} />)}
                </View>
              </>
            )}
          </View>

          {isOut && (
            <View>
              <Label>Allocation</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {choices.map((a) => <Chip key={a.id} label={a.name} Icon={iconOf(a.icon)} on={a.id === alloc} onPress={() => setAlloc(a.id)} />)}
              </View>
            </View>
          )}

          {(type === 'out' || type === 'in') && (
            <View>
              <Label>Category</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(type === 'in' ? IN_CATS : OUT_CATS).map((c) => <Chip key={c} label={CATS[c].name} Icon={CAT_ICON[c]} on={c === cat} onPress={() => setCat(c)} />)}
              </View>
            </View>
          )}

          <View style={{ gap: 18 }}>
            {type !== 'lent' && <Field label={type === 'in' ? 'Source' : 'What was it for?'} value={title} onChangeText={setTitle} placeholder={type === 'in' ? 'e.g. April salary' : 'e.g. Groceries'} caps="sentences" />}
            {(type === 'lent' || (type === 'out' && cat === 'family')) && (
              <Field label={type === 'lent' ? 'Lent to' : 'Family member (optional)'} value={person} onChangeText={setPerson} placeholder="Name" />
            )}
            <Field label="Note (optional)" value={note} onChangeText={setNote} caps="sentences" />
          </View>

          <View>
            <Label>Date</Label>
            <View style={[card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, paddingHorizontal: 6, height: 52 }]}>
              <IconBtn Icon={ChevronLeft} label="Previous day" tone="ghost" size={36} onPress={() => setDate(addDays(date, -1))} />
              <T v="title">{relDay(date)}</T>
              <IconBtn Icon={ChevronRight} label="Next day" tone="ghost" size={36} onPress={() => date < todayISO() && setDate(addDays(date, 1))} />
            </View>
          </View>
        </ScrollView>

        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border }}>
          <Button title={saveLabel} Icon={ready ? CheckCircle2 : undefined} disabled={!ready} onPress={save} />
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Sheet visible={!!done} onClose={() => navigation.goBack()}>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.upBg, alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={28} color={C.up} strokeWidth={1.8} />
          </View>
          <T v="h1" style={{ marginTop: 14 }}>{done}</T>
          <T v="label" style={{ marginTop: 4 }}>{relDay(date)} · saved on this phone</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' }}>
            <Button title={editing ? 'Close' : 'Add another'} kind="outline" style={{ flex: 1 }} onPress={reset} />
            <Button title="Done" style={{ flex: 1 }} onPress={() => { setDone(null); navigation.goBack(); }} />
          </View>
        </View>
      </Sheet>
    </View>
  );
}
