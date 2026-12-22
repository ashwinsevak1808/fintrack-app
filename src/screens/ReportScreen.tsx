import React, { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';
import { FileDown, Printer, ShieldCheck } from 'lucide-react-native';
import { C } from '../theme';
import { useStore } from '../store';
import { ReportSpan, buildReport, fyNow, spanInfo } from '../lib/report';
import { addMonths, fyLabel, monthLabel } from '../lib/format';
import { Button, Card, Chip, Header, Label, Screen, T, useRupees } from '../ui/kit';

type Pick = 'week' | 'month' | 'prev' | 'fy' | 'all';

export function ReportScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const [pick, setPick] = useState<Pick>('month');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const sp: ReportSpan = pick === 'week' ? { kind: 'week' } : pick === 'month' ? { kind: 'month', month: s.month } : pick === 'prev' ? { kind: 'month', month: addMonths(s.month, -1) } : pick === 'fy' ? { kind: 'fy', year: fyNow() } : { kind: 'all' };
  const info = spanInfo(s, sp);
  const tx = useMemo(() => s.tx.filter((t) => t.date >= info.from && t.date <= info.to), [s.tx, info.from, info.to]);
  const tin = tx.filter((t) => t.dir === 'in').reduce((x, t) => x + t.amount, 0);
  const tout = tx.filter((t) => t.dir === 'out').reduce((x, t) => x + t.amount, 0);

  const make = async (print?: boolean) => {
    setBusy(true); setMsg('');
    try {
      const html = buildReport(s, sp);
      if (print || Platform.OS === 'web') { await Print.printAsync({ html }); return; }
      const { uri } = await Print.printToFileAsync({ html });
      // Give the file a readable name before sharing.
      const name = `FinTrack ${info.short.replace(/[^\w –-]/g, '')}.pdf`.replace(/\s+/g, ' ');
      const src = new File(uri);
      const named = new File(src.parentDirectory, name);
      try { if (named.exists) named.delete(); src.move(named); } catch {}
      const out = named.exists ? named.uri : uri;
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(out, { mimeType: 'application/pdf', dialogTitle: 'Save or send the report', UTI: 'com.adobe.pdf' });
      else setMsg('PDF made, but sharing is not available on this device.');
    } catch (e: any) {
      setMsg(e?.message ?? 'Could not make the PDF.');
    } finally { setBusy(false); }
  };

  const opts: [Pick, string][] = [['week', 'Last 7 days'], ['month', monthLabel(s.month)], ['prev', monthLabel(addMonths(s.month, -1))], ['fy', fyLabel(fyNow())], ['all', 'All time']];
  return (
    <Screen>
      <Header title="Report" sub="A PDF of your money" onBack={() => navigation.goBack()} />
      <Label style={{ marginTop: 8 }}>Period</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opts.map(([k, l]) => <Chip key={k} label={l} on={pick === k} onPress={() => setPick(k)} />)}
      </View>

      <Card style={{ marginTop: 18 }}>
        <T v="caption">{info.label}</T>
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          {[['Money in', rs(tin)], ['Money out', rs(tout)], ['Entries', String(tx.length)]].map(([l, v]) => (
            <View key={l} style={{ flex: 1 }}><T v="caption">{l}</T><T v="title" style={{ marginTop: 2 }}>{v}</T></View>
          ))}
        </View>
        <T v="label" style={{ marginTop: 14 }}>
          Includes net worth, spending chart, allocations{pick === 'month' || pick === 'prev' ? ' with plan vs spent' : ''}, categories, the money tree, every bank with its entries, investments and card dues.
        </T>
      </Card>

      <Button title={busy ? 'Making PDF…' : 'Make PDF and share'} Icon={FileDown} style={{ marginTop: 16 }} disabled={busy} onPress={() => make()} />
      <Button title="Print" kind="tonal" size="md" Icon={Printer} style={{ marginTop: 10 }} disabled={busy} onPress={() => make(true)} />
      {msg ? <T v="label" style={{ marginTop: 10, color: C.down }}>{msg}</T> : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: C.mist }}>
        <ShieldCheck size={18} color={C.navy} strokeWidth={2.3} />
        <T v="caption" style={{ color: C.ink2, flex: 1 }}>The PDF is made on this phone. It only goes where you choose to send or save it.</T>
      </View>
    </Screen>
  );
}
