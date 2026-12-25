import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { readWorkbook } from '../lib/backup';
import { rowsToCsv } from '../lib/xlsx';
import * as Clipboard from 'expo-clipboard';
import { ClipboardPaste, FileSpreadsheet, FileText, MessageSquareText, ShieldCheck } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F } from '../theme';
import { Button, Card, Chip, Field, Header, IconCircle, Pill, Screen, Sheet, T } from '../ui/kit';
import { DateSheet } from '../ui/ds';
import { useStore } from '../store';
import { askSmsPermission, canReadPdf, canReadSms, isAndroidApp, pdfLines, readSms } from '../lib/finReader';
import { parseAll, parsePasted } from '../lib/sms';
import { parseCsv, parseStatement } from '../lib/statement';
import { Candidate, fromRows, fromSms } from '../lib/importer';
import { addDays, fmtDay, fyStartYear, monthKey, todayISO } from '../lib/format';

type Span = 'month' | '30' | '90' | '180' | 'fy' | 'from';
const SPANS: [Span, string][] = [['month', 'This month'], ['30', 'Last 30 days'], ['90', '3 months'], ['180', '6 months'], ['fy', 'This FY']];
const startOf = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)).getTime();
const sinceOf = (s: Span, from: string) =>
  s === 'month' ? startOf(monthKey(todayISO()) + '-01') : s === 'fy' ? new Date(fyStartYear(todayISO()), 3, 1).getTime() : s === 'from' ? startOf(from) : Date.now() - Number(s) * 864e5;
const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Hdfc|Icici|Sbi|Idfc|Au|Rbl|Hsbc|Dbs)\b/g, (m) => m.toUpperCase());

export function ImportScreen({ navigation }: any) {
  const s = useStore();
  const [span, setSpan] = useState<Span>('month');
  const [from, setFrom] = useState(addDays(todayISO(), -14));
  const [pickFrom, setPickFrom] = useState(false);
  const [busy, setBusy] = useState<'sms' | 'file' | null>(null);
  const [msg, setMsg] = useState<{ text: string; settings?: boolean } | null>(null);
  const smsDone = s.tx.filter((t) => t.id.startsWith('sms_')).length;
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState('');

  // Works in every build: copy bank SMS in your Messages app and paste them here.
  const goPaste = () => {
    const { items, cards } = fromSms(parsePasted(text));
    if (!items.length && !cards.length) {
      setMsg({ text: 'No bank debit or credit alerts found in the pasted text. Paste the whole message, with the amount and account or card digits.' });
      setPaste(false);
      return;
    }
    setPaste(false); setText('');
    // Everything found is shown; ones already in your entries are marked on the review screen.
    navigation.navigate('ImportReview', { source: 'sms', items, cards });
  };

  const goSms = async () => {
    setMsg(null);
    const perm = await askSmsPermission();
    if (perm !== 'granted') {
      setMsg(perm === 'blocked'
        ? { text: 'SMS access is turned off for FinTrack. Turn it on in Settings › Apps › FinTrack › Permissions › SMS.', settings: true }
        : { text: 'FinTrack needs SMS permission to read bank alerts. Only bank alerts are used, and nothing leaves the phone.' });
      return;
    }
    setBusy('sms');
    try {
      const raw = await readSms(sinceOf(span, from));
      const { items, cards } = fromSms(parseAll(raw));
      if (!items.length && !cards.length) {
        setMsg({ text: `Looked at ${raw.length} messages; none were bank debit or credit alerts.` });
      } else {
        navigation.navigate('ImportReview', { source: 'sms', items, cards, scanned: raw.length });
      }
    } catch (e: any) {
      setMsg({ text: e?.message ?? 'Could not read SMS.' });
    } finally { setBusy(null); }
  };

  const goFile = async () => {
    setMsg(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const f = res.assets[0];
    const isPdf = /\.pdf$/i.test(f.name) || f.mimeType === 'application/pdf';
    setBusy('file');
    try {
      let items: Candidate[] = [];
      if (isPdf) {
        if (!canReadPdf) { setMsg({ text: 'Reading PDFs works in the Android app.' }); return; }
        const pages = await pdfLines(f.uri, 40);
        const st = parseStatement(pages);
        items = fromRows(st.rows, 'pdf', st.bank ? titleCase(st.bank) : undefined, st.last4);
        if (!items.length) { setMsg({ text: `Read ${pages.length} page${pages.length === 1 ? '' : 's'} but found no transaction rows. Very faint scans or unusual layouts may not work yet.` }); return; }
      } else if (/\.xlsx?$/i.test(f.name) || /spreadsheetml|ms-excel/.test(f.mimeType ?? '')) {
        const bytes = Platform.OS === 'web' && f.file ? new Uint8Array(await f.file.arrayBuffer()) : await new File(f.uri).bytes();
        const wb = readWorkbook(bytes);
        if (!wb) { setMsg({ text: 'Old .xls files can\'t be read. Open it in Excel or Google Sheets and save as .xlsx or CSV, then pick that.' }); return; }
        if (wb.backup) { setMsg({ text: 'This is a FinTrack backup. Restore it from Profile › Backup & sync.' }); return; }
        // Take the sheet with the most transaction rows.
        const best = wb.sheets.map((sh) => parseCsv(rowsToCsv(sh.rows))).sort((a, b) => b.length - a.length)[0] ?? [];
        items = fromRows(best, 'csv');
        if (!items.length) { setMsg({ text: 'No rows found. A sheet needs a header row with Date, Description (or Title) and Amount (or Debit and Credit) columns.' }); return; }
      } else {
        const text = Platform.OS === 'web' && f.file ? await f.file.text() : await new File(f.uri).text();
        items = fromRows(parseCsv(text), 'csv');
        if (!items.length) { setMsg({ text: 'No rows found. The sheet needs a header row with Date, Description and Amount (or Debit and Credit) columns.' }); return; }
      }
      navigation.navigate('ImportReview', { source: isPdf ? 'pdf' : 'csv', items, cards: [], file: f.name });
    } catch (e: any) {
      setMsg({ text: e?.code === 'E_PASSWORD' ? 'This PDF has a password. Open it once, save or print it as a new PDF without the password, then pick that copy.' : e?.message ?? 'Could not read this file.' });
    } finally {
      setBusy(null);
      // Drop the app's cached copy of the statement right away.
      try { if (Platform.OS !== 'web') new File(f.uri).delete(); } catch {}
    }
  };

  const block = (Icon: LucideIcon, title: string, body: string, children: React.ReactNode, tag?: string) => (
    <Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <IconCircle Icon={Icon} square />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T v="title" style={{ flex: 1 }}>{title}</T>
            {tag ? <Pill text={tag} tone="mut" /> : null}
          </View>
          <T v="label" style={{ marginTop: 4 }}>{body}</T>
        </View>
      </View>
      <View style={{ marginTop: 14 }}>{children}</View>
    </Card>
  );

  return (
    <Screen>
      <Header title="Import" sub="Fill entries in from your bank" onBack={() => navigation.goBack()} />
      <View style={{ gap: 12, marginTop: 8 }}>
        {block(MessageSquareText, 'Bank SMS', 'Reads debit and credit alerts from bank senders: amount, bank, account or card, date and who it was paid to. OTPs and offers are skipped. Card alerts also update the card’s limit and dues.', (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {SPANS.map(([k, l]) => <Chip key={k} label={l} on={span === k} onPress={() => setSpan(k)} />)}
              <Chip label={span === 'from' ? `From ${fmtDay(from)} ${from.slice(0, 4)}` : 'From a date…'} on={span === 'from'} onPress={() => setPickFrom(true)} />
            </View>
            <DateSheet visible={pickFrom} onClose={() => setPickFrom(false)} title="Read SMS from" value={from} minYear={new Date().getFullYear() - 3}
              onSave={(d) => { setFrom(d); setSpan('from'); }} />
            {canReadSms
              ? <Button title={busy === 'sms' ? 'Reading…' : 'Read bank SMS'} disabled={!!busy} onPress={goSms} />
              : <T v="caption" style={{ marginBottom: 10 }}>{isAndroidApp
                ? 'Google Play Protect blocks apps from outside the Play Store that read SMS, so this version can’t read your inbox. Paste the messages instead: in Messages, long-press an alert, copy, and paste here. Several at once is fine.'
                : 'Reading the inbox works in the Android app. You can paste messages here.'}</T>}
            <Button title="Paste bank SMS" kind={canReadSms ? 'tonal' : 'primary'} Icon={ClipboardPaste} size={canReadSms ? 'md' : 'lg'} style={canReadSms ? { marginTop: 10 } : undefined}
              onPress={async () => { setMsg(null); try { const c = await Clipboard.getStringAsync(); if (c && /(rs\.?|inr|₹)\s*\d/i.test(c)) setText(c); } catch {} setPaste(true); }} />
          </>
        ), smsDone ? `${smsDone} imported` : undefined)}

        {block(FileText, 'Statement PDF, CSV or Excel', 'Pick a statement your bank emailed or you downloaded. Every row is shown for review first, and rows you already added by hand are spotted.', (
          <Button title={busy === 'file' ? 'Reading file…' : 'Pick a file'} kind="tonal" Icon={FileSpreadsheet} disabled={!!busy} onPress={goFile} />
        ))}

        {busy && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
            <ActivityIndicator color={C.navy} />
            <T v="label" style={{ flex: 1 }}>{busy === 'sms' ? 'Reading messages on this phone…' : 'Reading pages on this phone. Long PDFs take a few seconds.'}</T>
          </View>
        )}
        {msg && (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: C.mist }}>
            <T v="label" style={{ color: C.ink, fontFamily: F.semi }}>{msg.text}</T>
            {msg.settings && <Button title="Open settings" size="sm" kind="tonal" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => Linking.openSettings()} />}
          </View>
        )}
      </View>
      <Sheet visible={paste} onClose={() => setPaste(false)} title="Paste bank SMS" sub="One or more messages, a blank line between each"
        footer={<Button title="Read messages" size="md" disabled={text.trim().length < 20} onPress={goPaste} />}>
        <Field label="Messages" value={text} onChangeText={setText} multiline placeholder="Rs.450.00 debited from A/c XX4321 on 05-03-25 to SWIGGY…" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Button title="Paste from clipboard" kind="tonal" size="sm" Icon={ClipboardPaste} onPress={async () => { const c = await Clipboard.getStringAsync(); if (c) setText((t) => (t.trim() ? `${t.trim()}\n\n${c}` : c)); }} />
          {text ? <Button title="Clear" kind="ghost" size="sm" onPress={() => setText('')} /> : null}
        </View>
      </Sheet>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: C.mist }}>
        <ShieldCheck size={18} color={C.navy} strokeWidth={2.3} />
        <T v="caption" style={{ color: C.ink2, flex: 1 }}>Messages and files are read on this phone only. Nothing is uploaded, and a picked file is removed from the app’s cache once read.</T>
      </View>
    </Screen>
  );
}
