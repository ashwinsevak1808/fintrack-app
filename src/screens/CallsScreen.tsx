import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ban, Check, Grip, PhoneCall, ShieldCheck } from 'lucide-react-native';
import { C, F } from '../theme';
import { askPhoneApp, blockNumber, blockedNumbers, isSample, openDefaultApps, openFullScreenSettings, phoneAppOffered, phoneAppState, unblockNumber } from '../lib/contacts';
import { BackButton, Button, Card, Choice, Divider, Field, IconCircle, T, thud } from '../ui/kit';
import { CallPreview, PreviewState } from '../ui/calls';

export function CallsScreen({ navigation }: any) {
  const [state, setState] = useState(phoneAppState());
  const [view, setView] = useState<PreviewState>('incoming');
  const [blocked, setBlocked] = useState<string[]>([]);
  const [add, setAdd] = useState('');
  const offered = phoneAppOffered || isSample;
  const on = state.isDefault;

  const refresh = useCallback(() => {
    setState(phoneAppState());
    if (phoneAppState().isDefault || isSample) blockedNumbers().then(setBlocked);
  }, []);
  useFocusEffect(refresh);
  useEffect(() => { const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh()); return () => sub.remove(); }, []);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20, height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>Call screen</Text>
          <T v="caption">{on ? 'FinTrack answers your calls' : 'See who is calling, with your FinTrack details'}</T>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 14, paddingBottom: 40 }}>
        <Choice items={[['incoming', 'Incoming'], ['calling', 'Calling'], ['active', 'On call'], ['ended', 'Ended']]} value={view} onChange={setView} />
        <CallPreview state={view} height={600} />

        {!offered ? (
          <Card style={{ gap: 10 }}>
            <IconCircle Icon={ShieldCheck} square />
            <T v="title">Needs the full build</T>
            <T v="label">The call screen comes with FinTrack-…-sms.apk, the build that reads bank SMS and call history. Install it over this app; your data stays.</T>
          </Card>
        ) : on ? (
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconCircle Icon={Check} square bg={C.navy} color="#fff" />
              <View style={{ flex: 1 }}>
                <T v="title">FinTrack is your Phone app</T>
                <T v="caption">Every call opens this screen, also on the lock screen.</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Dial pad" kind="tonal" size="md" Icon={Grip} style={{ flex: 1 }} onPress={() => navigation.navigate('Dialer')} />
              <Button title="Switch back" kind="tonal" size="md" style={{ flex: 1 }} onPress={openDefaultApps} />
            </View>
            <T v="caption">To go back to your old Phone app: Settings → Apps → Default apps → Phone app.</T>
          </Card>
        ) : (
          <Card style={{ gap: 12 }}>
            <T v="title">Use FinTrack for calls</T>
            <T v="label">Android will ask to make FinTrack your Phone app. Calls then show this screen with the person's relation, designation and folder. You can switch back anytime.</T>
            <Button title="Turn on call screen" Icon={PhoneCall} onPress={async () => { if (!isSample) await askPhoneApp(); setTimeout(refresh, 600); }} />
          </Card>
        )}
        {on && (state.fullScreen === false || state.notifications === false) ? (
          <Card style={{ gap: 10 }}>
            <T v="title">Calls only show a banner</T>
            <T v="label">{state.notifications === false
              ? 'Notifications are off for FinTrack, so a call on the lock screen can be missed. Turn them on, and keep “Incoming calls” on.'
              : 'Android has “Full-screen notifications” turned off for FinTrack, so on the lock screen a call may show only a banner. Turn it on to always get the full call screen.'}</T>
            <Button title={state.notifications === false ? 'Turn on notifications' : 'Allow full-screen calls'} onPress={openFullScreenSettings} />
          </Card>
        ) : null}

        <Card style={{ gap: 4 }}>
          <T v="title" style={{ marginBottom: 6 }}>What it does</T>
          {[
            'Full-screen call with relation, designation and folder colours',
            'Tap Last call or This month to see a chart of your calls together',
            'Decline with a quick SMS, or write your own',
            'Mute, speaker, Bluetooth, keypad, hold, swap and merge calls',
            'After the call: type a quick note, call back, message or WhatsApp',
            'Asks which SIM when you have two',
          ].map((x) => (
            <View key={x} style={{ flexDirection: 'row', gap: 10, paddingVertical: 5 }}>
              <Check size={15} color={C.navy} strokeWidth={3} style={{ marginTop: 2 }} />
              <T v="label" style={{ flex: 1 }}>{x}</T>
            </View>
          ))}
          <T v="caption" style={{ marginTop: 6 }}>Set relation and designation on each contact's page.</T>
          <T v="caption" style={{ marginTop: 6 }}>No spam lookup and no call recording: spam lists need an online database of numbers, and Android blocks recording for all apps. Emergency calls always go through Android.</T>
        </Card>

        {(on || isSample) && (
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconCircle Icon={Ban} size={36} square />
              <View style={{ flex: 1 }}><T v="title">Blocked numbers</T><T v="caption">Android rejects these before they ring</T></View>
            </View>
            {blocked.map((n, i) => (
              <View key={n}>
                {i > 0 && <Divider />}
                <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
                  <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>{n}</Text>
                  <Button title="Unblock" size="sm" kind="tonal" onPress={() => { unblockNumber(n); thud(); refresh(); }} />
                </View>
              </View>
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <View style={{ flex: 1 }}><Field label="Block a number" value={add} onChangeText={setAdd} keyboard="phone-pad" placeholder="+91…" /></View>
              <Button title="Block" size="md" disabled={add.replace(/\D/g, '').length < 5} onPress={() => { blockNumber(add.trim()); setAdd(''); thud(); refresh(); }} />
            </View>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
