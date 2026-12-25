import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Archive, Pencil, Receipt, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { AccountType, BankAccount } from '../types';
import { C, F } from '../theme';
import { accountMonth, byDateDesc } from '../lib/calc';
import { inr, monthKey, monthLabel, monthName, monthShort, todayISO, uid } from '../lib/format';
import { useStore } from '../store';
import { Amt, BigMoney, Button, Card, Chip, Divider, Empty, Field, Header, IconBtn, Label, Screen, Section, Sheet, T, thud, useRupees } from '../ui/kit';
import { TxRow } from '../ui/parts';
import { BankMark } from '../ui/brand';
import { SelectField, SelectSheet, SwipeRow, useUndo } from '../ui/ds';
import { LineChart } from '../ui/charts';

const TYPES: AccountType[] = ['Salary', 'Savings', 'Current', 'Cash', 'Wallet'];
export const BANK_NAMES = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Yes Bank', 'Bank of Baroda', 'Punjab National Bank', 'IDFC First Bank',
  'IndusInd Bank', 'Canara Bank', 'Union Bank of India', 'Paytm Payments Bank', 'Airtel Payments Bank', 'Cash in hand'];
const OTHER = '__other';

export function AccountSheet({ visible, onClose, account, onDeleted, draft, onSaved }: { visible: boolean; onClose: () => void; account?: BankAccount; onDeleted?: () => void; draft?: { name?: string; last4?: string }; onSaved?: (a: BankAccount) => void }) {
  const s = useStore();
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('Savings');
  const [last4, setLast4] = useState('');
  const [role, setRole] = useState('');
  const [opening, setOpening] = useState('');
  const [archive, setArchive] = useState<'archive' | 'delete' | null>(null);
  const [pick, setPick] = useState(false);
  const [custom, setCustom] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const nm = account?.name ?? draft?.name ?? '';
    setName(nm); setType(account?.type ?? 'Savings'); setLast4(account?.last4 ?? draft?.last4 ?? ''); setRole(account?.role ?? '');
    setOpening(account ? String(account.opening) : ''); setArchive(null); setCustom(!!nm && !BANK_NAMES.includes(nm));
  }, [visible]);
  const entries = account ? s.tx.filter((t) => t.account === account.id || t.toAccount === account.id).length : 0;
  const since = account?.since ?? s.month;
  const save = () => {
    const a = { id: account?.id ?? uid(), name: name.trim(), type, last4, role: role.trim() || type, opening: Number(opening || 0), since };
    s.saveAccount(a);
    thud(); onClose(); onSaved?.(a);
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={account ? 'Edit account' : 'Add bank account'} sub={account ? undefined : `Starts in ${monthLabel(since)}`}
      footer={archive ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Keep" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setArchive(null)} />
          {archive === 'archive'
            ? <Button title="Archive" size="md" color={C.down} style={{ flex: 1 }} onPress={() => { s.archiveAccount(account!.id); onClose(); }} />
            : <Button title="Delete" Icon={Trash2} size="md" color={C.down} style={{ flex: 1 }} onPress={() => { s.removeAccount(account!.id); onClose(); onDeleted?.(); }} />}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {account && <Button title="Archive" kind="tonal" size="md" Icon={Archive} style={{ flex: 1 }} onPress={() => setArchive('archive')} />}
          {account && <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }} onPress={() => setArchive('delete')} />}
          <Button title="Save" size="md" style={{ flex: account ? 1.2 : 1 }} disabled={!name.trim()} onPress={save} />
        </View>
      )}>
      {archive === 'archive' ? <T v="label">Archived accounts stop counting in your balances. Their entries stay.</T>
        : archive === 'delete' ? <T v="label">Delete {account?.name}{entries ? ` and its ${entries} ${entries === 1 ? 'entry' : 'entries'}` : ''}? Balances update straight away. This can't be undone.</T> : (
        <View style={{ gap: 18 }}>
          <SelectField label="Bank" value={custom ? 'Other bank' : name} placeholder="Choose your bank" left={name && !custom ? <BankMark name={name} size={30} /> : undefined} onPress={() => setPick(true)} />
          {custom && <Field label="Bank or account name" value={name} placeholder="e.g. Saraswat Bank" onChangeText={setName} autoFocus={!account} />}
          <View>
            <Label>Type</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TYPES.map((t) => <Chip key={t} label={t} on={type === t} onPress={() => setType(t)} />)}</View>
          </View>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 1 }}><Field label="Last 4 digits" value={last4} keyboard="number-pad" maxLength={4} placeholder="Optional" onChangeText={(v) => setLast4(v.replace(/\D/g, ''))} /></View>
            <View style={{ flex: 1.3 }}><Field label={`Balance at start of ${monthShort(since)}`} prefix="₹" value={opening} keyboard="number-pad" onChangeText={(v) => setOpening(v.replace(/\D/g, ''))} /></View>
          </View>
          <Field label="Note" value={role} placeholder="e.g. Rent and bills go from here" caps="sentences" onChangeText={setRole} />
        </View>
      )}
      <SelectSheet visible={pick} onClose={() => setPick(false)} title="Choose bank" value={custom ? OTHER : name}
        options={[...BANK_NAMES.map((b) => ({ value: b, label: b, mark: <BankMark name={b} size={40} /> })), { value: OTHER, label: 'Other bank', sub: 'Type its name' }]}
        onSelect={(v) => {
          if (v === OTHER) { setCustom(true); if (BANK_NAMES.includes(name)) setName(''); return; }
          setCustom(false); setName(v); if (/cash/i.test(v)) setType('Cash'); else if (/paytm|airtel/i.test(v)) setType('Wallet');
        }} />
    </Sheet>
  );
}

export function AccountScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const acc = s.accounts.find((a) => a.id === route.params?.id);
  const [editing, setEditing] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [fix, setFix] = useState('');
  const { undoable, node: undoBar } = useUndo();
  if (!acc) return null;
  const m = accountMonth(s, acc, s.month);
  const months = s.months.filter((x) => x >= acc.since && x <= monthKey(todayISO())).slice(-12);
  const series = months.map((x) => accountMonth(s, acc, x).closing);
  const tx = s.tx.filter((t) => (t.account === acc.id || t.toAccount === acc.id) && t.date.startsWith(s.month)).sort(byDateDesc);
  const override = s.openings[s.month]?.[acc.id];

  return (
    <Screen overlay={undoBar}>
      <Header title={acc.name} onBack={() => navigation.goBack()} right={<IconBtn Icon={Pencil} label="Edit account" onPress={() => setEditing(true)} />} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BankMark name={acc.name} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="title" numberOfLines={1}>{acc.name}</T>
            <T v="caption">{acc.type}{acc.last4 ? ` · ••${acc.last4}` : ''} · closing, {monthLabel(s.month)}</T>
          </View>
        </View>
        <BigMoney value={m.closing} size={30} style={{ marginTop: 14 }} />
        <View style={{ flexDirection: 'row', marginTop: 14, backgroundColor: C.bg, borderRadius: 10, paddingVertical: 10 }}>
          {[['Opening', m.opening, C.ink], ['Money in', m.tin, C.up], ['Money out', m.tout, C.ink]].map(([l, v, c], i) => (
            <View key={l as string} style={{ flex: 1, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.line }}>
              <T v="caption">{l as string}</T>
              <Amt style={{ fontFamily: F.bold, fontSize: 14, color: c as string, marginTop: 2 }}>{rs(v as number)}</Amt>
            </View>
          ))}
        </View>
        <Button title={override !== undefined ? 'Opening set by hand · change' : 'Correct opening balance'} kind="tonal" size="sm" Icon={SlidersHorizontal}
          style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => { setFix(String(Math.round(m.opening))); setFixing(true); }} />
      </Card>

      {series.length > 1 && (
        <>
          <Section title="Closing balance by month" />
          <Card>
            <LineChart height={130} series={[{ name: 'Closing', values: series, color: C.navy, area: true }]} labels={months.map(monthShort)} tipLabel={(i) => monthLabel(months[i])} />
          </Card>
        </>
      )}

      <Section title={`Entries · ${monthName(s.month)}`} action="All entries" onAction={() => navigation.navigate('Entries', { scope: { title: acc.name, sub: 'Every entry in this account', account: acc.id } })} />
      <Card pad={0} style={{ overflow: 'hidden' }}>
        {tx.length ? tx.map((t, i) => (
          <View key={t.id}>
            {i > 0 && <Divider inset={68} />}
            <SwipeRow onDelete={() => undoable(`Deleted “${t.title}”`, () => s.removeTx(t.id))}>
              <View style={{ paddingHorizontal: 16 }}><TxRow t={t} onPress={() => navigation.navigate('Activity', { focus: t.id })} /></View>
            </SwipeRow>
          </View>
        )) : <Empty Icon={Receipt} title={`No entries for ${acc.name} in ${monthName(s.month)}`} />}
      </Card>

      <AccountSheet visible={editing} onClose={() => setEditing(false)} account={acc} onDeleted={() => navigation.goBack()} />
      <Sheet visible={fixing} onClose={() => setFixing(false)} title={`Opening for ${monthLabel(s.month)}`}
        sub={`Worked out from earlier months: ₹${inr(override !== undefined ? accountMonth({ ...s, openings: { ...s.openings, [s.month]: {} } }, acc, s.month).opening : m.opening)}`}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {override !== undefined && <Button title="Use worked out" kind="outline" size="md" style={{ flex: 1 }} onPress={() => { s.setOpening(s.month, acc.id, null); setFixing(false); }} />}
            <Button title="Save" size="md" style={{ flex: 1 }} onPress={() => { s.setOpening(s.month, acc.id, Number(fix || 0)); thud(); setFixing(false); }} />
          </View>
        }>
        <Field label="What the bank showed on the 1st" prefix="₹" value={fix} keyboard="number-pad" autoFocus onChangeText={(v) => setFix(v.replace(/\D/g, ''))} />
        <T v="caption" style={{ marginTop: 10 }}>Later months carry forward from this number.</T>
      </Sheet>
    </Screen>
  );
}
