import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

// On-device reader for bank SMS and statement PDFs (modules/fin-reader). Missing on web and in Expo Go.
export interface RawSms { id: string; address: string; body: string; date: number }
export interface PdfLine { text: string; x: number; y: number; r: number; h: number }
export interface PdfPage { page: number; lines: PdfLine[] }

const Native = requireOptionalNativeModule<{
  hasSmsPermission(): boolean;
  readSms(since: number, limit: number): Promise<RawSms[]>;
  pdfLines(uri: string, maxPages: number): Promise<PdfPage[]>;
}>('FinReader');

export const canReadSms = Platform.OS === 'android' && !!Native;
export const canReadPdf = Platform.OS === 'android' && !!Native;

export async function askSmsPermission(): Promise<'granted' | 'denied' | 'blocked'> {
  if (!canReadSms) return 'denied';
  if (Native!.hasSmsPermission()) return 'granted';
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
    title: 'Read bank SMS',
    message: 'FinTrack reads debit and credit alerts from bank senders to fill in your entries. Messages never leave this phone.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return r === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied';
}

export const readSms = (since: number, limit = 3000) => Native!.readSms(since, limit);
export const pdfLines = (uri: string, maxPages = 40) => Native!.pdfLines(uri, maxPages);
