import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { EyeOff, Fingerprint, KeyRound, Lock, LogOut, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react-native';
import { VaultItem } from '../types';
import { C, F } from '../theme';
import { uid } from '../lib/format';
import { PIN_KEY, biometricCheck, biometricReady, secureDel, secureGet, vaultKey } from '../lib/secure';
import { useLock } from '../lock';
import { useStore } from '../store';
import { Button, Card, Chip, Divider, Field, IconCircle, Row, Screen, Section, Sheet, T, Header, Toggle } from '../ui/kit';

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
  const [confirm, setConfirm] = useState<'reset' | 'pin' | null>(null);

  useEffect(() => { biometricReady().then(setBioOk); }, []);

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
    <Screen>
      <Header title="Profile" onBack={() => navigation.goBack()} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.med, fontSize: 17, color: '#fff' }}>AS</Text>
        </View>
        <View style={{ flex: 1 }}>
          <T v="h2">Ashwin Sevak</T>
          <T v="caption">{s.tx.length} entries · stored only on this phone</T>
        </View>
      </Card>

      <Section title="Vault" action="Add" onAction={() => setAdding(true)} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {s.vault.length === 0 ? (
          <Row left={<IconCircle Icon={KeyRound} />} title="Keep logins safe" sub="EPFO, net banking, demat. Locked behind your fingerprint." right={<Plus size={18} color={C.navy} />} onPress={() => setAdding(true)} />
        ) : s.vault.map((v, i) => (
          <View key={v.id}>
            {i > 0 && <Divider inset={52} />}
            <Row left={<IconCircle Icon={KeyRound} />} title={v.label} sub={`${v.kind}${v.username ? ' · ' + v.username : ''}`} right={<Lock size={15} color={C.ink3} />} onPress={() => openItem(v)} />
          </View>
        ))}
      </Card>

      <Section title="Security" />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row left={<IconCircle Icon={Fingerprint} />} title="Unlock with fingerprint" sub={bioOk ? 'Asks every time the app opens' : 'No fingerprint set up on this phone'}
          right={<Toggle label="Unlock with fingerprint" value={s.bio && bioOk} onChange={s.setBio} />} />
        <Divider inset={52} />
        <Row left={<IconCircle Icon={EyeOff} />} title="Hide amounts" sub="Masks every ₹ figure on screen" right={<Toggle label="Hide amounts" value={s.hidden} onChange={() => s.toggleHidden()} />} />
        <Divider inset={52} />
        <Row left={<IconCircle Icon={ShieldCheck} />} title="Change PIN" chevron onPress={() => setConfirm('pin')} />
        <Divider inset={52} />
        <Row left={<IconCircle Icon={LogOut} />} title="Lock now" chevron onPress={lock} />
      </Card>

      <Section title="Data" />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row left={<IconCircle Icon={RotateCcw} bg={C.downBg} color={C.down} />} title="Reset to April sheet" sub="Removes entries and loans you added" chevron onPress={() => setConfirm('reset')} />
      </Card>
      <T v="caption" style={{ textAlign: 'center', marginTop: 20 }}>FinTrack 1.0 · local only</T>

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
              <View style={{ marginTop: 16, padding: 16, borderRadius: 14, backgroundColor: C.mist }}>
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

      <Sheet visible={!!confirm} onClose={() => setConfirm(null)}>
        <T v="h2">{confirm === 'reset' ? 'Reset to the April sheet?' : 'Set a new PIN?'}</T>
        <T v="label" style={{ marginTop: 6 }}>
          {confirm === 'reset' ? 'Entries and loans you added will be removed. Cards and vault stay.' : 'The app locks and asks you to create a new 4-digit PIN.'}
        </T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Button title="Cancel" kind="outline" style={{ flex: 1 }} onPress={() => setConfirm(null)} />
          <Button title={confirm === 'reset' ? 'Reset' : 'Continue'} style={{ flex: 1 }} onPress={async () => {
            const c = confirm;
            setConfirm(null);
            if (c === 'reset') s.resetToSheet();
            else { await secureDel(PIN_KEY); lock(); }
          }} />
        </View>
      </Sheet>
    </Screen>
  );
}
