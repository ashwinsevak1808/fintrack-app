import React, { useEffect, useState } from 'react';
import { DeviceEventEmitter, Linking, Platform, Pressable, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Check, CloudUpload, Copy, DownloadCloud, FileSpreadsheet, Link2, RefreshCw, Sheet as SheetIcon, Unlink } from 'lucide-react-native';
import { C, F } from '../theme';
import { todayISO } from '../lib/format';
import { buildWorkbook, fromBackup, readWorkbook } from '../lib/backup';
import { SYNC_EVENT, SheetLink, getLink, newKey, ping, pull, push, scriptFor, setLink, validUrl } from '../lib/gsheet';
import { secureGet, secureSet } from '../lib/secure';
import { useStore } from '../store';
import { Button, Card, Dialog, Divider, Field, Header, IconCircle, Screen, Section, T, Toggle, tap, thud } from '../ui/kit';

const PENDING = 'fintrack_gsheet_pending';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const ago = (iso?: string) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export function BackupScreen({ navigation }: any) {
  const s = useStore();
  const [link, setL] = useState<SheetLink | null>(null);
  const [key, setKey] = useState('');
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; sub: string; text: string } | null>(null);

  useEffect(() => {
    getLink().then(setL);
    secureGet(PENDING).then(async (k) => { if (k) setKey(k); else { const n = newKey(); await secureSet(PENDING, n); setKey(n); } });
    const sub = DeviceEventEmitter.addListener(SYNC_EVENT, (l) => setL(l));
    return () => sub.remove();
  }, []);

  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what); setMsg(null);
    try { await fn(); } catch (e: any) { setMsg({ text: e?.message ?? 'Something went wrong.' }); } finally { setBusy(null); }
  };

  const copyScript = async () => { await Clipboard.setStringAsync(scriptFor(key)); thud(); setCopied(true); setTimeout(() => setCopied(false), 2500); };

  const connect = () => run('connect', async () => {
    const l = { url: url.trim(), key, auto: true };
    const r = await ping(l);
    await push(l, s.snapshot());
    const saved: SheetLink = { ...l, name: r.name, last: new Date().toISOString() };
    await setLink(saved); setL(saved); thud();
    setMsg({ text: `Connected to “${r.name}”. Everything is in the sheet now.`, ok: true });
  });

  const syncNow = () => link && run('sync', async () => {
    await push(link, s.snapshot());
    const next = { ...link, last: new Date().toISOString(), error: undefined };
    await setLink(next); setL(next); thud();
    setMsg({ text: 'Sheet updated.', ok: true });
  });

  const restoreSheet = () => link && run('pull', async () => {
    const text = await pull(link);
    const d = fromBackup(text, s.snapshot());
    if (!d) throw new Error('The backup in the sheet could not be read.');
    let at = ''; try { at = JSON.parse(text).at; } catch {}
    setConfirm({ title: 'Replace data on this phone?', sub: `The sheet's backup${at ? ` from ${new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''} has ${d.tx.length} entries. This phone has ${s.tx.length}. Everything here is replaced by the sheet's copy.`, text });
  });

  const exportXlsx = () => run('export', async () => {
    const bytes = buildWorkbook(s.snapshot());
    const name = `FinTrack ${todayISO()}.xlsx`;
    if (Platform.OS === 'web') {
      const blob = new Blob([bytes as any], { type: XLSX_MIME });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      return;
    }
    const f = new File(Paths.cache, name);
    if (f.exists) f.delete();
    f.create(); f.write(bytes);
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: XLSX_MIME, dialogTitle: 'Save the Excel file to Drive, Files or anywhere' });
    else setMsg({ text: 'File made, but sharing is not available on this device.' });
  });

  const importXlsx = () => run('import', async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: [XLSX_MIME, 'application/octet-stream', '*/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const bytes = Platform.OS === 'web' && a.file ? new Uint8Array(await a.file.arrayBuffer()) : await new File(a.uri).bytes();
    const wb = readWorkbook(bytes);
    if (!wb) throw new Error('That is not an .xlsx file. In Excel or Google Sheets, save it as .xlsx first.');
    if (!wb.backup) throw new Error('This workbook is not a FinTrack backup. To bring in entries from your own sheet, use Import statements › Pick a file.');
    const d = fromBackup(wb.backup, s.snapshot());
    if (!d) throw new Error('The backup in this file could not be read.');
    setConfirm({ title: 'Replace data on this phone?', sub: `${a.name} has ${d.tx.length} entries. This phone has ${s.tx.length}. Everything here is replaced by the file's copy.`, text: wb.backup });
  });

  const step = (n: number, title: string, body: React.ReactNode) => (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 12, color: '#fff' }}>{n}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <T v="title">{title}</T>
        {body}
      </View>
    </View>
  );

  return (
    <Screen>
      <Header title="Backup & sync" sub="Your Google Sheet and Excel" onBack={() => navigation.goBack()} />

      {msg && (
        <View style={{ marginTop: 8, padding: 12, borderRadius: 10, backgroundColor: msg.ok ? C.upBg : C.mist }}>
          <T v="label" style={{ color: msg.ok ? C.up : C.ink, fontFamily: F.semi }}>{msg.text}</T>
        </View>
      )}

      <Section title="Google Sheet" />
      {link ? (
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconCircle Icon={SheetIcon} square bg={C.upBg} color={C.up} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="title" numberOfLines={1}>{link.name ?? 'Your sheet'}</T>
              <T v="caption">{link.error ? `Last try failed: ${link.error}` : `Synced ${ago(link.last)}`}</T>
            </View>
          </View>
          <Divider />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="title">Sync by itself</T>
              <T v="caption">A few seconds after any change, when there's internet</T>
            </View>
            <Toggle value={link.auto} label="Sync by itself" onChange={async (v) => { const n = { ...link, auto: v }; await setLink(n); setL(n); }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={busy === 'sync' ? 'Syncing…' : 'Sync now'} size="md" Icon={RefreshCw} style={{ flex: 1 }} disabled={!!busy} onPress={syncNow} />
            <Button title={busy === 'pull' ? 'Reading…' : 'Restore'} size="md" kind="tonal" Icon={DownloadCloud} style={{ flex: 1 }} disabled={!!busy} onPress={restoreSheet} />
          </View>
          <Pressable onPress={async () => { await setLink(null); setL(null); setMsg({ text: 'Disconnected. The sheet keeps what was synced.' }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
            <Unlink size={15} color={C.ink3} strokeWidth={2.4} />
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.ink3 }}>Disconnect this sheet</Text>
          </Pressable>
        </Card>
      ) : (
        <Card style={{ gap: 18 }}>
          <T v="label">Every entry, bank, card, allocation, bill and loan is copied into a sheet in your own Google Drive, one tab each. The sheet stays private to your Google account; only this phone has the key to write to it.</T>
          {step(1, 'Make a blank sheet', <>
            <T v="caption">Open Google Sheets with the account you want, make a blank sheet and name it, e.g. FinTrack.</T>
            <Button title="Open Google Sheets" size="sm" kind="tonal" style={{ alignSelf: 'flex-start', marginTop: 4 }} onPress={() => Linking.openURL('https://sheets.new')} />
          </>)}
          {step(2, 'Add the FinTrack script', <>
            <T v="caption">In the sheet: Extensions › Apps Script. Delete what is there, paste this script, and press Save.</T>
            <Button title={copied ? 'Copied' : 'Copy script'} size="sm" kind="tonal" Icon={copied ? Check : Copy} style={{ alignSelf: 'flex-start', marginTop: 4 }} onPress={copyScript} />
          </>)}
          {step(3, 'Deploy it as a web app', (
            <T v="caption">Deploy › New deployment › gear icon › Web app. Set “Execute as” to Me and “Who has access” to Anyone, then Deploy. Allow access when Google asks (Advanced › Go to project). Copy the Web app URL.</T>
          ))}
          {step(4, 'Paste the link here', (
            <View style={{ gap: 10, marginTop: 2 }}>
              <Field label="Web app URL" value={url} onChangeText={setUrl} placeholder="https://script.google.com/macros/s/…/exec" caps="none"
                error={url && !validUrl(url) ? 'It should start with https://script.google.com/macros/s/ and end with /exec' : ''} />
              <Button title={busy === 'connect' ? 'Connecting…' : 'Connect and sync'} size="md" Icon={Link2} disabled={!validUrl(url) || !!busy} onPress={connect} />
            </View>
          ))}
        </Card>
      )}

      <Section title="Excel file" />
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <IconCircle Icon={FileSpreadsheet} square />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="title">Export everything to Excel</T>
            <T v="caption">One .xlsx with a tab each for entries, banks, cards, allocations, bills, loans and investments. Save it to Drive, Files or send it. It can be restored here later.</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title={busy === 'export' ? 'Making…' : 'Export .xlsx'} size="md" Icon={CloudUpload} style={{ flex: 1 }} disabled={!!busy} onPress={exportXlsx} />
          <Button title={busy === 'import' ? 'Reading…' : 'Restore file'} size="md" kind="tonal" Icon={DownloadCloud} style={{ flex: 1 }} disabled={!!busy} onPress={importXlsx} />
        </View>
      </Card>
      <T v="caption" style={{ marginTop: 12 }}>Card numbers, CVV, PIN and saved passwords are never put in the sheet or the file. Changes you make in the sheet are not read back; the app is the main copy and Restore replaces it with the sheet's last backup.</T>

      <Dialog visible={!!confirm} onClose={() => setConfirm(null)}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Cancel" kind="tonal" size="md" style={{ flex: 1 }} onPress={() => setConfirm(null)} />
            <Button title="Replace" size="md" style={{ flex: 1 }} onPress={() => {
              const d = confirm && fromBackup(confirm.text, s.snapshot());
              if (d) { s.restore(d); thud(); setMsg({ text: `Restored ${d.tx.length} entries.`, ok: true }); }
              setConfirm(null);
            }} />
          </View>
        }>
        <T v="h2">{confirm?.title}</T>
        <T v="label" style={{ marginTop: 6 }}>{confirm?.sub}</T>
      </Dialog>
    </Screen>
  );
}

// Pushes to the linked sheet a little while after data changes, when auto sync is on.
export function SheetAutoSync() {
  const s = useStore();
  const { tx, accounts, cards, allocs, plans, loans, investments, bills, months, sweeps, closed, ready } = s;
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(async () => {
      const l = await getLink();
      if (!l?.auto) return;
      try { await push(l, s.snapshot()); await setLink({ ...l, last: new Date().toISOString(), error: undefined }); }
      catch (e: any) { await setLink({ ...l, error: e?.message ?? 'failed' }); }
    }, 8000);
    return () => clearTimeout(t);
  }, [ready, tx, accounts, cards, allocs, plans, loans, investments, bills, months, sweeps, closed]);
  return null;
}
