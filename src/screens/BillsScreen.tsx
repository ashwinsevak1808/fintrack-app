import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CalendarClock, Check, Plus, Repeat, Trash2 } from 'lucide-react-native';
import { Bill, CatId, Every, Tx } from '../types';
import { CATS, OUT_CATS } from '../data/seed';
import { C, F } from '../theme';
import { daysUntil, fmtDay, nextDue, todayISO, uid } from '../lib/format';
import { useStore } from '../store';
import { Amt, Button, Card, Choice, Divider, Empty, Field, Header, IconCircle, Screen, Section, Sheet, T, Toggle, UnderlineTabs, tap, thud, useRupees } from '../ui/kit';
import { DateSheet, SelectField, SelectSheet } from '../ui/ds';
import { CAT_ICON } from '../ui/parts';
import { cardLabel } from '../ui/txui';

const EVERY: [Every, string][] = [['week', 'Weekly'], ['month', 'Monthly'], ['quarter', 'Every 3 months'], ['year', 'Yearly']];
const EVERY_WORD: Record<Every, string> = { week: 'every week', month: 'every month', quarter: 'every 3 months', year: 'every year' };
// What one bill costs in an average month.
const perMonth = (b: Bill) => (b.every === 'week' ? (b.amount * 52) / 12 : b.every === 'quarter' ? b.amount / 3 : b.every === 'year' ? b.amount / 12 : b.amount);

export function dueText(iso: string) {
  const d = daysUntil(iso);
  return d < 0 ? `${-d} ${d === -1 ? 'day' : 'days'} late` : d === 0 ? 'Due today' : d === 1 ? 'Tomorrow' : d <= 7 ? `In ${d} days` : fmtDay(iso);
}

export function BillsScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const bills = s.bills ?? [];
  const [tab, setTab] = useState<'all' | 'bill' | 'sub'>('all');
  const [edit, setEdit] = useState<Bill | null>(null);
  const [pay, setPay] = useState<Bill | null>(null);

  const list = bills.filter((b) => tab === 'all' || b.kind === tab).sort((a, b) => Number(!!a.paused) - Number(!!b.paused) || a.next.localeCompare(b.next));
  const groups = useMemo(() => {
    const late = list.filter((b) => !b.paused && daysUntil(b.next) < 0);
    const week = list.filter((b) => !b.paused && daysUntil(b.next) >= 0 && daysUntil(b.next) <= 7);
    const later = list.filter((b) => !b.paused && daysUntil(b.next) > 7);
    const paused = list.filter((b) => b.paused);
    return ([['Overdue', late], ['Due in the next 7 days', week], ['Later', later], ['Paused', paused]] as [string, Bill[]][]).filter(([, l]) => l.length);
  }, [list]);
  const monthly = bills.filter((b) => !b.paused).reduce((x, b) => x + perMonth(b), 0);
  const subs = bills.filter((b) => !b.paused && b.kind === 'sub').reduce((x, b) => x + perMonth(b), 0);
  const soon = bills.filter((b) => !b.paused && daysUntil(b.next) <= 7).reduce((x, b) => x + b.amount, 0);

  const blank = (): Bill => ({ id: uid(), name: '', amount: 0, kind: tab === 'sub' ? 'sub' : 'bill', every: 'month', next: todayISO(), cat: tab === 'sub' ? 'subscriptions' : 'utility', account: s.accounts.find((a) => !a.archived)?.id });
  const from = (b: Bill) => (b.card ? cardLabel(s.cards.find((c) => c.id === b.card)) : s.accounts.find((a) => a.id === b.account)?.name ?? '');

  return (
    <Screen>
      <Header title="Bills & subscriptions" sub="Pay on time, see what repeats" onBack={() => navigation.goBack()} />

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        <Card style={{ flex: 1 }} pad={14}>
          <T v="caption">Every month</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 20, color: C.ink, marginTop: 4 }}>{rs(Math.round(monthly))}</Amt>
          <T v="caption" style={{ marginTop: 2 }}>{subs ? `${rs(Math.round(subs))} subscriptions` : 'on average'}</T>
        </Card>
        <Card style={{ flex: 1 }} pad={14}>
          <T v="caption">Next 7 days</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 20, color: C.ink, marginTop: 4 }}>{rs(soon)}</Amt>
          <T v="caption" style={{ marginTop: 2 }}>to keep in the bank</T>
        </Card>
      </View>

      <UnderlineTabs style={{ marginTop: 16 }} value={tab} onChange={setTab}
        items={[['all', 'All', bills.length], ['bill', 'Bills', bills.filter((b) => b.kind === 'bill').length], ['sub', 'Subscriptions', bills.filter((b) => b.kind === 'sub').length]]} />

      {list.length === 0 ? (
        <Card style={{ marginTop: 14 }}>
          <Empty Icon={tab === 'sub' ? Repeat : CalendarClock} title={tab === 'sub' ? 'No subscriptions yet' : 'No bills yet'}
            sub="Add rent, electricity, phone, Netflix, insurance… with the date they're due. You get a reminder, and paying one records the entry for you."
            action="Add one" onAction={() => setEdit(blank())} />
        </Card>
      ) : groups.map(([title, l]) => (
        <View key={title}>
          <Section title={title} />
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {l.map((b, i) => {
              const Icon = CAT_ICON[b.cat];
              const d = daysUntil(b.next);
              return (
                <View key={b.id}>
                  {i > 0 && <Divider inset={52} />}
                  <Pressable onPress={() => { tap(); setEdit(b); }} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: b.paused ? 0.55 : 1 }}>
                    <IconCircle Icon={Icon} size={40} square />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T v="title" numberOfLines={1}>{b.name}</T>
                      <T v="caption" numberOfLines={1}>{[EVERY_WORD[b.every], from(b), b.autopay ? 'Autopay' : ''].filter(Boolean).join(' · ')}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{rs(b.amount)}</Amt>
                      {b.paused ? <T v="caption">Paused</T> : (
                        <Pressable hitSlop={6} onPress={() => { tap(); setPay(b); }} accessibilityRole="button" accessibilityLabel={`Pay ${b.name}`}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 7, backgroundColor: d <= 0 ? C.navy : C.mist }}>
                          <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: d <= 0 ? '#fff' : C.navy }}>{dueText(b.next)} · Pay</Text>
                        </Pressable>
                      )}
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </View>
      ))}

      {list.length > 0 && <Button title="Add bill or subscription" kind="tonal" size="md" Icon={Plus} style={{ marginTop: 16 }} onPress={() => setEdit(blank())} />}

      <BillSheet bill={edit} onClose={() => setEdit(null)} />
      <PaySheet bill={pay} onClose={() => setPay(null)} />
    </Screen>
  );
}

function PaySheet({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const s = useStore();
  const rs = useRupees();
  const [amt, setAmt] = useState('');
  const [on, setOn] = useState(todayISO());
  const [dateOpen, setDateOpen] = useState(false);
  React.useEffect(() => { if (bill) { setAmt(String(bill.amount)); setOn(todayISO()); } }, [bill?.id]);
  if (!bill) return <Sheet visible={false} onClose={onClose}><View /></Sheet>;
  const card = s.cards.find((c) => c.id === bill.card);
  const account = bill.account ?? s.accounts.find((a) => !a.archived)?.id ?? '';
  const ok = Number(amt) > 0 && (!!account || !!card);
  const go = () => {
    const now = new Date();
    const t: Tx = {
      id: uid(), date: on, amount: Number(amt), dir: 'out', cat: bill.cat, title: bill.name, account, card: card?.id, alloc: bill.alloc, bill: bill.id,
      ...(on === todayISO() ? { time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` } : {}),
    };
    s.payBill(bill, t); thud(); onClose();
  };
  return (
    <Sheet visible onClose={onClose} title={`Pay ${bill.name}`} sub={`Due ${fmtDay(bill.next)} · next one ${fmtDay(nextDue(bill.next, bill.every))}`}
      footer={<Button title={ok ? `Mark ${rs(Number(amt))} paid` : 'Add a bank account first'} disabled={!ok} Icon={Check} onPress={go} />}>
      <View style={{ gap: 14 }}>
        <Field label="Amount paid" value={amt} onChangeText={(v) => setAmt(v.replace(/\D/g, '').slice(0, 8))} numeric prefix="₹" />
        <SelectField label="Paid on" value={on === todayISO() ? 'Today' : fmtDay(on)} onPress={() => setDateOpen(true)} />
        <T v="caption">Recorded as a {CATS[bill.cat].name} spend from {card ? cardLabel(card) : s.accounts.find((a) => a.id === account)?.name}. Change those on the bill if they're wrong.</T>
      </View>
      <DateSheet visible={dateOpen} onClose={() => setDateOpen(false)} value={on} title="Paid on" minYear={2015} maxDate={todayISO()} onSave={setOn} />
    </Sheet>
  );
}

function BillSheet({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const s = useStore();
  const [d, setD] = useState<Bill | null>(bill);
  const [amt, setAmt] = useState('');
  const [pick, setPick] = useState<'cat' | 'from' | 'alloc' | 'date' | null>(null);
  React.useEffect(() => { setD(bill); setAmt(bill?.amount ? String(bill.amount) : ''); }, [bill]);
  if (!bill || !d) return <Sheet visible={false} onClose={onClose}><View /></Sheet>;
  const exists = (s.bills ?? []).some((b) => b.id === d.id);
  const set = (p: Partial<Bill>) => setD({ ...d, ...p });
  const ok = d.name.trim() && Number(amt) > 0;
  const fromLabel = d.card ? cardLabel(s.cards.find((c) => c.id === d.card)) : s.accounts.find((a) => a.id === d.account)?.name;
  const accounts = s.accounts.filter((a) => !a.archived);
  return (
    <Sheet visible onClose={onClose} title={exists ? 'Edit' : d.kind === 'sub' ? 'New subscription' : 'New bill'}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {exists && <Button title="Delete" kind="danger" size="lg" Icon={Trash2} style={{ flex: 1 }} onPress={() => { s.removeBill(d.id); onClose(); }} />}
          <Button title="Save" disabled={!ok} style={{ flex: 2 }} onPress={() => { s.saveBill({ ...d, name: d.name.trim(), amount: Number(amt) }); thud(); onClose(); }} />
        </View>
      }>
      <View style={{ gap: 16 }}>
        <Choice items={[['bill', 'Bill'], ['sub', 'Subscription']]} value={d.kind} onChange={(k) => set({ kind: k, cat: k === 'sub' && d.cat === 'utility' ? 'subscriptions' : d.cat })} />
        <Field label="Name" value={d.name} onChangeText={(v) => set({ name: v })} placeholder={d.kind === 'sub' ? 'Netflix, Spotify, Gym…' : 'Rent, Electricity, Phone…'} maxLength={32} />
        <Field label="Amount" value={amt} onChangeText={(v) => setAmt(v.replace(/\D/g, '').slice(0, 8))} placeholder="0" numeric prefix="₹" />
        <View>
          <T v="caption" style={{ marginBottom: 8 }}>Repeats</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {EVERY.map(([k, label]) => (
              <Pressable key={k} onPress={() => { tap(); set({ every: k }); }} accessibilityState={{ selected: d.every === k }}
                style={{ height: 34, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center', backgroundColor: d.every === k ? C.navy : C.mist }}>
                <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: d.every === k ? '#fff' : C.navy }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <SelectField label="Next due on" value={fmtDay(d.next) + ' ' + d.next.slice(0, 4)} onPress={() => setPick('date')} />
        <SelectField label="Category" value={CATS[d.cat].name} onPress={() => setPick('cat')} />
        <SelectField label="Paid from" value={fromLabel} placeholder="Bank account or card" onPress={() => setPick('from')} />
        {s.allocs.length > 0 && <SelectField label="Allocation" value={s.allocs.find((a) => a.id === d.alloc)?.name ?? 'None'} onPress={() => setPick('alloc')} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T v="title">Autopay</T>
            <T v="caption">The bank or card takes it by itself. You still get a reminder to keep money in the account.</T>
          </View>
          <Toggle value={!!d.autopay} onChange={(v) => set({ autopay: v })} label="Autopay" />
        </View>
        {exists && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="title">Paused</T>
              <T v="caption">No reminders and left out of the monthly total.</T>
            </View>
            <Toggle value={!!d.paused} onChange={(v) => set({ paused: v })} label="Paused" />
          </View>
        )}
      </View>
      <SelectSheet visible={pick === 'cat'} onClose={() => setPick(null)} title="Category" value={d.cat}
        options={OUT_CATS.map((c) => ({ value: c, label: CATS[c].name, Icon: CAT_ICON[c] }))} onSelect={(v) => set({ cat: v as CatId })} />
      <SelectSheet visible={pick === 'from'} onClose={() => setPick(null)} title="Paid from" value={d.card ? 'card:' + d.card : 'acc:' + d.account}
        options={[...accounts.map((a) => ({ value: 'acc:' + a.id, label: a.name, sub: 'Bank account' })), ...s.cards.map((c) => ({ value: 'card:' + c.id, label: cardLabel(c), sub: `${c.kind} card` }))]}
        onSelect={(v) => (v.startsWith('card:') ? set({ card: v.slice(5), account: d.account ?? accounts[0]?.id }) : set({ account: v.slice(4), card: undefined }))} />
      <SelectSheet visible={pick === 'alloc'} onClose={() => setPick(null)} title="Allocation" value={d.alloc ?? ''}
        options={[{ value: '', label: 'None' }, ...s.allocs.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name }))]} onSelect={(v) => set({ alloc: v || undefined })} />
      <DateSheet visible={pick === 'date'} onClose={() => setPick(null)} value={d.next} title="Next due on" minYear={2015} maxDate={`${new Date().getFullYear() + 3}-12-31`} onSave={(v) => set({ next: v })} />
    </Sheet>
  );
}
