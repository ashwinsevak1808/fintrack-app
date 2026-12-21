import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TextStyle, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { AccountId, CatId, EntryType } from '../types';
import { ACCOUNTS, CATS, IN_CATS, OUT_CATS } from '../data/seed';
import { C, F, PALETTE } from '../theme';
import { isActive, monthPlan } from '../lib/calc';
import { iconOf } from '../lib/icons';
import { addDays, inr, monthKey, relDay, todayISO, uid } from '../lib/format';
import { useStore } from '../store';
import { Button, Chip, Header, IconBtn, Keypad, Segmented, Sheet, SwipeToConfirm, T, useRupees } from '../ui/kit';
import { CAT_ICON } from '../ui/parts';

const MAX = 99999999;

export function AddEntryScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const [type, setType] = useState<EntryType>(route.params?.type ?? 'out');
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState<AccountId>('icici');
  const [alloc, setAlloc] = useState<string>(route.params?.alloc ?? 'personal');
  const [cat, setCat] = useState<CatId>(type === 'in' ? 'salary' : 'other');
  const [date, setDate] = useState(todayISO());
  const [title, setTitle] = useState('');
  const [person, setPerson] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const value = Number(amount || 0);
  const isOut = type === 'out' || type === 'lent';
  const plan = monthPlan(s, monthKey(date));
  const row = plan.rows.find((r) => r.a.id === alloc);
  const budget = row?.planned ?? 0;
  const leftAfter = (row?.left ?? 0) - value;
  const choices = s.allocs.filter((a) => isActive(a, monthKey(date)) || a.id === alloc);
  const toAcc: AccountId = account === 'icici' ? 'sbi' : 'icici';

  const switchType = (t: EntryType) => {
    setType(t);
    setCat(t === 'in' ? 'salary' : t === 'transfer' ? 'transfer' : 'other');
  };

  const onKey = (k: string) => {
    if (k === 'del') return setAmount((a) => a.slice(0, -1));
    if (k === '.' && (amount.includes('.') || !amount)) return;
    if (amount.includes('.') && amount.split('.')[1].length >= 2) return;
    const next = amount === '0' && k !== '.' ? k : amount + k;
    if (Number(next) > MAX) return;
    setAmount(next);
  };

  const needsPerson = type === 'lent';
  const ready = value > 0 && (!needsPerson || person.trim().length > 0);

  const save = () => {
    if (!ready) return;
    const p = person.trim() || undefined;
    const base = { id: uid(), date, amount: value, account, note: note.trim() || undefined };
    if (type === 'transfer') {
      s.addTx({ ...base, dir: 'transfer', cat: 'transfer', title: title.trim() || `Transfer to ${ACCOUNTS.find((a) => a.id === toAcc)!.name}`, toAccount: toAcc });
    } else if (type === 'lent') {
      s.addTx({ ...base, dir: 'out', cat: 'other', alloc, person: p, title: `Lent to ${p}` });
      s.addLoan({ id: uid(), person: p!, amount: value, date, dir: 'lent', returned: 0, note: base.note });
    } else {
      s.addTx({ ...base, dir: type, cat, alloc: type === 'out' ? alloc : undefined, person: p, title: title.trim() || p || CATS[cat].name });
    }
    if (monthKey(date) !== s.month) s.setMonth(monthKey(date));
    setDone(`${type === 'in' ? 'Added' : type === 'transfer' ? 'Moved' : type === 'lent' ? 'Lent' : 'Spent'} ${rs(value)}`);
  };

  const reset = () => { setAmount(''); setTitle(''); setPerson(''); setNote(''); setDone(null); };

  const inputStyle: TextStyle = { fontFamily: F.reg, fontSize: 14, color: C.ink, height: 44, paddingHorizontal: 14, backgroundColor: C.surface, borderRadius: 13, borderWidth: 1, borderColor: C.line, outlineStyle: 'none' } as unknown as TextStyle;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 20 }}>
          <Header title="New entry" onBack={() => navigation.goBack()} close />
          <Segmented items={[['out', 'Expense'], ['in', 'Income'], ['transfer', 'Transfer'], ['lent', 'Lent']]} value={type} onChange={switchType} style={{ marginTop: 4 }} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View>
            <T v="caption" style={{ marginBottom: 8 }}>{type === 'transfer' ? 'From' : type === 'in' ? 'Into' : 'Paid from'}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ACCOUNTS.map((a) => <Chip key={a.id} label={a.name} sub={type === 'transfer' && a.id !== account ? 'to' : a.role} on={a.id === account} onPress={() => setAccount(a.id)} />)}
            </View>
          </View>

          {isOut && (
            <View>
              <T v="caption" style={{ marginBottom: 8 }}>Allocation</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {choices.map((a) => <Chip key={a.id} label={a.name} Icon={iconOf(a.icon)} color={PALETTE[a.color].solid} on={a.id === alloc} onPress={() => setAlloc(a.id)} />)}
              </View>
              {value > 0 && budget > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
                  {leftAfter < 0 ? <AlertTriangle size={14} color={C.down} /> : <CheckCircle2 size={14} color={C.up} />}
                  <T v="caption" style={{ color: leftAfter < 0 ? C.down : C.up }}>
                    {leftAfter < 0 ? `Goes ${rs(-leftAfter)} over ${row?.a.name}` : `${rs(leftAfter)} left in ${row?.a.name} after this`}
                  </T>
                </View>
              )}
            </View>
          )}

          {(type === 'out' || type === 'in') && (
            <View>
              <T v="caption" style={{ marginBottom: 8 }}>Category</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(type === 'in' ? IN_CATS : OUT_CATS).map((c) => <Chip key={c} label={CATS[c].name} Icon={CAT_ICON[c]} on={c === cat} onPress={() => setCat(c)} />)}
              </View>
            </View>
          )}

          <View style={{ gap: 8 }}>
            {type !== 'lent' && <TextInput value={title} onChangeText={setTitle} placeholder={type === 'in' ? 'Source, e.g. April salary' : 'What was it for?'} placeholderTextColor={C.ink3} style={inputStyle} />}
            {(type === 'lent' || (type === 'out' && cat === 'family')) && (
              <TextInput value={person} onChangeText={setPerson} placeholder={type === 'lent' ? 'Lent to (name)' : 'Family member (optional)'} placeholderTextColor={C.ink3} style={inputStyle} />
            )}
            <TextInput value={note} onChangeText={setNote} placeholder="Note (optional)" placeholderTextColor={C.ink3} style={inputStyle} />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 6, height: 52 }}>
            <IconBtn Icon={ChevronLeft} label="Previous day" tone="ghost" size={36} onPress={() => setDate(addDays(date, -1))} />
            <View style={{ alignItems: 'center' }}>
              <T v="caption">Date</T>
              <T v="title">{relDay(date)}</T>
            </View>
            <IconBtn Icon={ChevronRight} label="Next day" tone="ghost" size={36} onPress={() => date < todayISO() && setDate(addDays(date, 1))} />
          </View>
        </ScrollView>

        <LinearGradient colors={['#2E4282', '#18224D']} style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 16 }}>
          <SafeAreaView edges={['bottom']}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', minHeight: 54 }}>
              <Text style={{ fontFamily: F.reg, fontSize: 22, color: 'rgba(255,255,255,0.55)', marginTop: 8, marginRight: 4 }}>₹</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 44, lineHeight: 52, color: value ? '#fff' : 'rgba(255,255,255,0.35)', letterSpacing: -1.2, fontVariant: ['tabular-nums'] }}>
                {amount ? inr(Math.floor(value)) + (amount.includes('.') ? '.' + amount.split('.')[1] : '') : '0'}
              </Text>
            </View>
            <View style={{ marginTop: 4 }}><Keypad onKey={onKey} dark decimal /></View>
            <View style={{ marginTop: 8, marginBottom: 12 }}>
              <SwipeToConfirm label={!value ? 'Enter an amount' : needsPerson && !person.trim() ? 'Add who you lent to' : 'Swipe to save'} onConfirm={save} disabled={!ready} />
            </View>
          </SafeAreaView>
        </LinearGradient>
      </SafeAreaView>

      <Sheet visible={!!done} onClose={() => navigation.goBack()}>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.upBg, alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={28} color={C.up} strokeWidth={1.8} />
          </View>
          <T v="h1" style={{ marginTop: 14 }}>{done}</T>
          <T v="label" style={{ marginTop: 4 }}>{relDay(date)} · saved on this phone</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' }}>
            <Button title="Add another" kind="outline" style={{ flex: 1 }} onPress={reset} />
            <Button title="Done" style={{ flex: 1 }} onPress={() => { setDone(null); navigation.goBack(); }} />
          </View>
        </View>
      </Sheet>
    </View>
  );
}
