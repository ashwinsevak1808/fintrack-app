import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { setStatusBarStyle } from 'expo-status-bar';
import { Modal, Pressable, Text, View } from 'react-native';
import { ArrowLeft, Bell, EyeOff, Phone, Mail, Briefcase, CalendarDays, FileUp, Fingerprint, HandCoins, KeyRound, Lock, LogOut, Pencil, Plus, ShieldCheck, Trash2, TrendingUp, Wallet, FileDown, CandlestickChart, Receipt, FileSpreadsheet, Contact, PhoneCall } from 'lucide-react-native';
import { VaultItem } from '../types';
import { C, F } from '../theme';
import { ageFrom, fmtDay, initials, uid } from '../lib/format';
import { LockScreen } from './LockScreen';
import { PIN_KEY, biometricCheck, biometricReady, secureGet, vaultKey } from '../lib/secure';
import { useLock } from '../lock';
import { useStore } from '../store';
import { Amt, Button, Card, Chip, Divider, Field, IconCircle, Row, Section, Sheet, Spring, T, Toggle, tap, useRupees } from '../ui/kit';
import { SliverScreen } from '../ui/ds';
import { netWorth } from '../lib/calc';

const KINDS = ['Govt', 'Bank', 'Investments', 'Other'];

export function ProfileScreen({ navigation }: any) {
  const s = useStore();
  const { lock } = useLock();
  const [bioOk, setBioOk] = useState(false);
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState('Govt');
  const [user, setUser] = useState('');
  const [secret, setSecret] = useState('');
  const [view, setView] = useState<VaultItem | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [confirm, setConfirm] = useState<'reset' | null>(null);
  const [changing, setChanging] = useState(false);
  const [typed, setTyped] = useState('');

  useEffect(() => { biometricReady().then(setBioOk); }, []);
  useFocusEffect(useCallback(() => { setStatusBarStyle('light'); return () => setStatusBarStyle('dark'); }, []));
  const rs = useRupees();
  const nw = netWorth(s, s.month);
  const age = ageFrom(s.profile.dob);

  const openItem = async (v: VaultItem) => {
    setView(v); setRevealed(null); setPin(''); setPinErr('');
    if (bioOk && (await biometricCheck(`Show ${v.label}`))) setRevealed(await secureGet(vaultKey(v.id)));
  };
  const unlockWithPin = async () => {
    if (!view) return;
    if (pin === (await secureGet(PIN_KEY))) setRevealed(await secureGet(vaultKey(view.id)));
    else { setPinErr('Wrong PIN'); setPin(''); }
  };
  const addItem = async () => {
    if (!label.trim() || !secret) return;
    await s.addVault({ id: uid(), label: label.trim(), kind, username: user.trim() }, secret);
    setAdding(false); setLabel(''); setUser(''); setSecret('');
  };

  return (
    <SliverScreen
      left={<Spring onPress={() => { tap(); navigation.goBack(); }} accessibilityRole="button" accessibilityLabel="Back" scaleTo={0.9}
        style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
        <ArrowLeft size={19} color="#fff" strokeWidth={2.4} />
      </Spring>}
      expanded={<Text style={{ fontFamily: F.bold, fontSize: 18, color: '#fff' }}>Profile</Text>}
      collapsed={<Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 17, color: '#fff' }}>{s.profile.name || 'Profile'}</Text>}
      right={<Pressable accessibilityLabel="Edit profile" onPress={() => navigation.navigate('EditProfile')}
        style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 5, opacity: pressed ? 0.85 : 1 })}>
        <Pencil size={13} color={C.navy} strokeWidth={2.4} />
        <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>Edit</Text>
      </Pressable>}
      hero={
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 }}>
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.bold, fontSize: 21, color: '#fff' }}>{s.profile.name ? initials(s.profile.name) : 'Me'}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 22, color: '#fff', letterSpacing: -0.4 }} numberOfLines={1}>{s.profile.name || 'Your name'}</Text>
              <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.68)', marginTop: 2 }} numberOfLines={1}>
                {[age !== null ? `${age} yrs` : '', s.profile.occupation, s.profile.city].filter(Boolean).join(' · ') || 'Add your details'}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', marginTop: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingVertical: 11 }}>
            {([['Net worth', rs(nw.total)], ['Entries', String(s.tx.length)], ['Since', s.months[0] ? fmtDay(s.months[0] + '-01').split(' ')[1] + ' ' + s.months[0].slice(0, 4) : '—']] as [string, string][]).map(([l, v], i) => (
              <View key={l} style={{ flex: i === 0 ? 1.4 : 1, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.1)' }}>
                <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{l}</Text>
                <Amt style={{ fontFamily: F.bold, fontSize: 15, color: '#fff', marginTop: 2 }}>{v}</Amt>
              </View>
            ))}
          </View>
        </View>
      }>
    <View style={{ paddingHorizontal: 20 }}>
      {(s.profile.phone || s.profile.email || s.profile.employer || s.profile.dob) ? (
        <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 4 }}>
          {([[Phone, 'Phone', s.profile.phone], [Mail, 'Email', s.profile.email], [Briefcase, 'Works at', s.profile.employer], [CalendarDays, 'Born', s.profile.dob ? `${fmtDay(s.profile.dob)} ${s.profile.dob.slice(0, 4)}` : '']] as [any, string, string][])
            .filter(([, , v]) => v).map(([I, l, v], i) => (
              <View key={l}>{i > 0 && <Divider inset={48} />}<Row left={<IconCircle Icon={I} size={36} square />} title={v} sub={l} /></View>
            ))}
        </Card>
      ) : null}
      <Section title="Money" />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row left={<IconCircle Icon={TrendingUp} size={36} square />} title="Investments" sub="Funds, stocks, FDs, PPF, EPF" chevron onPress={() => navigation.navigate('Investments')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={Contact} size={36} square />} title="Contacts" sub="Call, folders, recent calls, fix names in bulk" chevron onPress={() => navigation.navigate('Contacts')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={PhoneCall} size={36} square />} title="Call screen" sub="Your own incoming and outgoing call screen" chevron onPress={() => navigation.navigate('Calls')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={Receipt} size={36} square />} title="Bills & subscriptions" sub={`${(s.bills ?? []).length} saved · pay them, get reminded`} chevron onPress={() => navigation.navigate('Bills')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={HandCoins} size={36} square />} title="Money lent & borrowed" sub="Who has to pay back whom" chevron onPress={() => navigation.navigate('Lending')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={Wallet} size={36} square />} title="Banks, cards & UPI" sub={`${s.accounts.filter((a) => !a.archived).length} accounts · ${s.cards.length} cards · ${s.ids.length} IDs`} chevron onPress={() => navigation.navigate('Wallet')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={Bell} size={36} square />} title="Reminders" sub="SIPs, card bills, weekly summary and more" chevron onPress={() => navigation.navigate('Notifications')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={FileSpreadsheet} size={36} square />} title="Backup & sync" sub="Google Sheet in your Drive, Excel file" chevron onPress={() => navigation.navigate('Backup')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={FileUp} size={36} square />} title="Import statements" sub="Bank SMS, statement PDF or CSV" chevron onPress={() => navigation.navigate('Import')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={FileDown} size={36} square />} title="PDF report" sub="Week, month, FY or all time, with every bank" chevron onPress={() => navigation.navigate('Report')} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={CandlestickChart} size={36} square />} title="Markets" sub="Stocks and mutual funds, live" chevron onPress={() => navigation.navigate('Markets')} />
      </Card>

      <Section title="Vault" action="Add" onAction={() => setAdding(true)} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {s.vault.length === 0 ? (
          <Row left={<IconCircle Icon={KeyRound} size={36} square />} title="Keep logins safe" sub="EPFO, net banking and demat logins" right={<Plus size={18} color={C.navy} />} onPress={() => setAdding(true)} />
        ) : s.vault.map((v, i) => (
          <View key={v.id}>
            {i > 0 && <Divider inset={48} />}
            <Row left={<IconCircle Icon={KeyRound} size={36} square />} title={v.label} sub={`${v.kind}${v.username ? ' · ' + v.username : ''}`} right={<Lock size={15} color={C.ink3} />} onPress={() => openItem(v)} />
          </View>
        ))}
      </Card>

      <Section title="Security" />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row left={<IconCircle Icon={Fingerprint} size={36} square />} title="Unlock with fingerprint" sub={bioOk ? 'Asks every time the app opens' : 'Not set up on this phone'}
          right={<Toggle label="Unlock with fingerprint" value={s.bio && bioOk} onChange={s.setBio} />} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={EyeOff} size={36} square />} title="Hide amounts" sub="Masks every ₹ figure on screen" right={<Toggle label="Hide amounts" value={s.hidden} onChange={() => s.toggleHidden()} />} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={ShieldCheck} size={36} square />} title="Change PIN" chevron onPress={() => setChanging(true)} />
        <Divider inset={48} />
        <Row left={<IconCircle Icon={LogOut} size={36} square />} title="Lock now" chevron onPress={lock} />
      </Card>

      <Section title="Data" />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row left={<IconCircle Icon={Trash2} size={36} square bg={C.downBg} color={C.down} />} title="Clear all data" sub="Start fresh: every entry, account, card and allocation" chevron onPress={() => { setTyped(''); setConfirm('reset'); }} />
      </Card>
      <T v="caption" style={{ textAlign: 'center', marginTop: 20 }}>FinTrack 1.1 · everything stays on this phone</T>

      <Sheet visible={adding} onClose={() => setAdding(false)}>
        <T v="h2">Add to vault</T>
        <View style={{ gap: 10, marginTop: 14 }}>
          <Field label="Name" value={label} onChangeText={setLabel} placeholder="EPFO portal" />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {KINDS.map((k) => <Chip key={k} label={k} on={k === kind} onPress={() => setKind(k)} />)}
          </View>
          <Field label="Username or UAN (optional)" value={user} onChangeText={setUser} />
          <Field label="Password" value={secret} onChangeText={setSecret} secure />
        </View>
        <T v="caption" style={{ marginTop: 10 }}>The password goes into Android's encrypted Keystore, never into the app's normal storage.</T>
        <Button title="Save" style={{ marginTop: 14 }} disabled={!label.trim() || !secret} onPress={addItem} />
      </Sheet>

      <Sheet visible={!!view} onClose={() => { setView(null); setRevealed(null); }}>
        {view && (
          <>
            <T v="h2">{view.label}</T>
            <T v="caption">{view.kind}{view.username ? ' · ' + view.username : ''}</T>
            {revealed !== null ? (
              <View style={{ marginTop: 16, padding: 16, borderRadius: 10, backgroundColor: C.mist }}>
                <T v="caption">Password</T>
                <Text selectable style={{ fontFamily: F.med, fontSize: 18, color: C.ink, marginTop: 4, letterSpacing: 0.5 }}>{revealed}</Text>
              </View>
            ) : (
              <View style={{ marginTop: 16, gap: 10 }}>
                {bioOk && <Button title="Show with fingerprint" Icon={Fingerprint} onPress={() => openItem(view)} />}
                <Field label="Or enter your PIN" value={pin} onChangeText={(v) => { setPinErr(''); setPin(v.replace(/\D/g, '').slice(0, 4)); }} secure numeric />
                {pinErr ? <T v="caption" style={{ color: C.down }}>{pinErr}</T> : null}
                <Button title="Show password" kind="outline" disabled={pin.length < 4} onPress={unlockWithPin} />
              </View>
            )}
            <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ marginTop: 12 }} onPress={async () => { await s.removeVault(view.id); setView(null); }} />
          </>
        )}
      </Sheet>

      <Sheet visible={!!confirm} onClose={() => setConfirm(null)} title="Clear all data?"
        sub="Removes every entry, month, allocation, bank account, card, UPI ID, loan, investment and vault login on this phone. Your profile, PIN and reminders stay. This can't be undone.">
        <Field label='Type DELETE to confirm' value={typed} onChangeText={(v) => setTyped(v.toUpperCase())} caps="none" autoFocus />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Button title="Cancel" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setConfirm(null)} />
          <Button title="Clear everything" Icon={Trash2} size="md" color={C.down} style={{ flex: 1.4 }} disabled={typed.trim() !== 'DELETE'}
            onPress={async () => { setConfirm(null); await s.clearAll(); navigation.navigate('Tabs', { screen: 'Home' }); }} />
        </View>
      </Sheet>

      <Modal visible={changing} animationType="slide" onRequestClose={() => setChanging(false)}>
        <LockScreen change onUnlock={() => setChanging(false)} onCancel={() => setChanging(false)} />
      </Modal>
    </View>
    </SliverScreen>
  );
}
