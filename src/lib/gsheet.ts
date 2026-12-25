import { DeviceEventEmitter } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { Data } from '../store';
import { secureDel, secureGet, secureSet } from './secure';
import { backupJson, chunks, tables } from './backup';

// Sync to a Google Sheet in your own Drive. A short Apps Script inside that sheet receives the data;
// it only answers requests that carry the secret key this phone made. The link and key live in the
// phone's secure store. Nothing goes anywhere else.

export interface SheetLink { url: string; key: string; auto: boolean; last?: string; name?: string; error?: string }
const K = 'fintrack_gsheet';
export const SYNC_EVENT = 'fintrack:gsheet';

export async function getLink(): Promise<SheetLink | null> {
  try { const v = await secureGet(K); return v ? JSON.parse(v) : null; } catch { return null; }
}
export async function setLink(l: SheetLink | null) {
  if (l) await secureSet(K, JSON.stringify(l)); else await secureDel(K);
  DeviceEventEmitter.emit(SYNC_EVENT, l);
}

export function newKey(): string {
  const b = Crypto.getRandomBytes(18);
  return Array.from(b, (x) => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 56]).join('');
}

export const validUrl = (u: string) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u.trim());

async function call(link: Pick<SheetLink, 'url' | 'key'>, body: object): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch(link.url.trim(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: link.key, ...body }), signal: ctrl.signal });
    const text = await res.text();
    let j: any;
    try { j = JSON.parse(text); } catch {
      throw new Error(/<html/i.test(text) ? 'Google returned a sign-in page. In the deployment, set "Who has access" to "Anyone" and deploy again.' : `Unexpected reply (${res.status}).`);
    }
    if (!j.ok) throw new Error(j.error === 'Wrong key' ? 'The key in the sheet\'s script does not match this phone. Copy the script again and redeploy.' : j.error || 'The sheet refused the request.');
    return j;
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The sheet took too long to answer. Try again.');
    if (/Network request failed|Failed to fetch/i.test(e?.message ?? '')) throw new Error('No internet connection, or Google could not be reached.');
    throw e;
  } finally { clearTimeout(timer); }
}

export const ping = (l: Pick<SheetLink, 'url' | 'key'>) => call(l, { action: 'ping' }) as Promise<{ ok: true; name: string }>;

export async function push(l: SheetLink, d: Data) {
  const tabs = tables(d).map((t) => ({ name: t.name, header: t.header, rows: t.rows.map((r) => r.map((c) => (c === undefined || c === null ? '' : c))) }));
  await call(l, { action: 'push', tabs, backup: chunks(backupJson(d)) });
}

export async function pull(l: SheetLink): Promise<string> {
  const j = await call(l, { action: 'pull' });
  return j.backup as string;
}

// The script to paste into the sheet (Extensions › Apps Script). The key is baked in.
export function scriptFor(key: string) {
  return `// FinTrack sync for this Google Sheet. Only the FinTrack app on your phone knows this key.
const KEY = '${key}';

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'Bad request' }); }
  if (req.key !== KEY) return out({ ok: false, error: 'Wrong key' });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (req.action === 'ping') return out({ ok: true, name: ss.getName() });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (req.action === 'push') {
      req.tabs.forEach(function (t) { writeTab(ss, t.name, [t.header].concat(t.rows), false); });
      writeTab(ss, 'Backup', [['FinTrack backup. Do not edit: the app restores from this tab.']].concat(req.backup.map(function (c) { return ['~' + c]; })), true);
      const first = ss.getSheets()[0];
      if (first.getName() !== 'Entries' && ss.getSheetByName('Entries')) { ss.setActiveSheet(ss.getSheetByName('Entries')); ss.moveActiveSheet(1); }
      return out({ ok: true, at: new Date().toISOString() });
    }
    if (req.action === 'pull') {
      const sh = ss.getSheetByName('Backup');
      if (!sh || sh.getLastRow() < 2) return out({ ok: false, error: 'This sheet has no FinTrack backup yet.' });
      const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
      return out({ ok: true, backup: vals.map(function (r) { return String(r[0]).replace(/^~/, ''); }).join('') });
    }
    return out({ ok: false, error: 'Unknown action' });
  } finally { lock.releaseLock(); }
}

function writeTab(ss, name, rows, hidden) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  const w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
  const grid = rows.map(function (r) {
    const x = r.map(function (v) { return typeof v === 'string' && /^[=+\\-@]/.test(v) ? "'" + v : v; });
    while (x.length < w) x.push('');
    return x;
  });
  if (hidden) sh.getRange(1, 1, grid.length, w).setNumberFormat('@');
  sh.getRange(1, 1, grid.length, w).setValues(grid);
  if (hidden) { sh.hideSheet(); return; }
  sh.getRange(1, 1, 1, w).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
`;
}
