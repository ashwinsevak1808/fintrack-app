import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { BellRing, CalendarCheck, CalendarPlus, CreditCard, Gauge, HandCoins, Landmark, NotebookPen, PiggyBank, PieChart, Receipt } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { NotifSettings } from '../types';
import { C, F } from '../theme';
import { SCHEDULE_TEXT, ensurePermission, sendTest } from '../lib/notify';
import { useStore } from '../store';
import { Button, Card, Chip, Divider, Header, IconCircle, Screen, Section, T, Toggle } from '../ui/kit';

const TIMES = ['08:00', '13:00', '19:00', '21:00', '22:30'];
const fmtTime = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

export function NotificationsScreen({ navigation }: any) {
  const s = useStore();
  const n = s.notif;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tested, setTested] = useState('');
  useEffect(() => { ensurePermission(false).then(setAllowed); }, []);

  const set = async (patch: Partial<NotifSettings>) => {
    if (Object.values(patch).some((v) => v === true) && !allowed) setAllowed(await ensurePermission(true));
    s.setNotif({ ...n, ...patch });
  };

  const rows: [keyof Omit<NotifSettings, 'dailyAt'>, string, LucideIcon][] = [
    ['daily', 'Daily log', NotebookPen],
    ['monthStart', 'Month start', CalendarPlus],
    ['monthEnd', 'Month end', CalendarCheck],
    ['salary', 'Salary day', Landmark],
    ['budget', 'Allocation alerts', Gauge],
    ['lending', 'Money lent & borrowed', HandCoins],
    ['cards', 'Card expiry', CreditCard],
    ['invest', 'SIP and card bills', PiggyBank],
    ['digest', 'Weekly money summary', PieChart],
    ['bills', 'Bills and subscriptions', Receipt],
  ];

  return (
    <Screen>
      <Header title="Reminders" onBack={() => navigation.goBack()} />
      {allowed === false && Platform.OS !== 'web' && (
        <Card style={{ backgroundColor: C.warnBg, marginBottom: 12 }}>
          <T v="title" style={{ color: C.warn }}>Notifications are off for FinTrack</T>
          <T v="label" style={{ marginTop: 4, color: C.warn }}>Allow them so the reminders below can reach you. Nothing is sent from your phone.</T>
          <Button title="Allow notifications" size="md" color={C.warn} style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={async () => setAllowed(await ensurePermission(true))} />
        </Card>
      )}
      <T v="label">All reminders are scheduled on this phone. Pick which ones you want; the times below are the defaults.</T>

      <Section title="What and when" />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {rows.map(([k, title, Icon], i) => (
          <View key={k}>
            {i > 0 && <Divider inset={48} />}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
              <IconCircle Icon={Icon} size={36} square />
              <View style={{ flex: 1 }}>
                <T v="title">{title}</T>
                <T v="caption" style={{ marginTop: 2 }}>
                  {k === 'daily' ? `Every day at ${fmtTime(n.dailyAt)}, to log what you spent` : k === 'salary' && !s.profile.salaryDay ? 'Set your salary day in your profile first' : k === 'salary' ? `Day ${s.profile.salaryDay} of every month at 10 AM` : SCHEDULE_TEXT[k]}
                </T>
                {k === 'daily' && n.daily && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {TIMES.map((t) => <Chip key={t} label={fmtTime(t)} on={n.dailyAt === t} onPress={() => set({ dailyAt: t })} />)}
                  </View>
                )}
              </View>
              <Toggle label={title} value={n[k]} onChange={(v) => set({ [k]: v })} />
            </View>
          </View>
        ))}
      </Card>

      <Button title="Send a test reminder" kind="tonal" size="md" Icon={BellRing} style={{ marginTop: 16 }}
        onPress={async () => setTested((await sendTest()) ? 'Sent. It should appear in a couple of seconds.' : 'Notifications are not allowed yet, or this is not a phone.')} />
      {tested ? <Text style={{ fontFamily: F.med, fontSize: 12, color: C.ink2, marginTop: 8, textAlign: 'center' }}>{tested}</Text> : null}
    </Screen>
  );
}
