import AsyncStorage from '@react-native-async-storage/async-storage';

// Free market data. Only the stock symbol or fund code is sent; nothing about you or your holdings.
//  - Stocks and indices: Yahoo Finance public chart and search endpoints (NSE ".NS", BSE ".BO").
//  - Mutual funds: mfapi.in, which serves AMFI's daily NAVs for every Indian scheme.
// Responses are cached on the phone, so the last prices still show when you are offline.

export type Range = '1d' | '5d' | '1mo' | '6mo' | '1y' | '5y';
export const RANGES: [Range, string][] = [['1d', '1D'], ['5d', '1W'], ['1mo', '1M'], ['6mo', '6M'], ['1y', '1Y'], ['5y', '5Y']];
const INTERVAL: Record<Range, string> = { '1d': '5m', '5d': '30m', '1mo': '1d', '6mo': '1d', '1y': '1d', '5y': '1wk' };

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  prev: number;          // previous close, for the day's change
  change: number;
  pct: number;
  currency: string;
  dayHigh?: number; dayLow?: number;
  high52?: number; low52?: number;
  points: { t: number; v: number }[];
  at: number;            // when fetched
  stale?: boolean;       // served from cache because the network failed
}

export interface SearchHit { kind: 'stock' | 'index' | 'fund'; id: string; name: string; sub: string }

const YH = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
const MF = 'https://api.mfapi.in';
const CACHE = 'fintrack:mkt:';
const mem = new Map<string, any>();

async function getJson(url: string, ms = 9000): Promise<any> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (Linux; Android) FinTrack' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(timer); }
}

async function cached<T>(key: string, maxAgeMs: number, load: () => Promise<T>): Promise<T> {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.v;
  try {
    const v = await load();
    const rec = { at: Date.now(), v };
    mem.set(key, rec);
    AsyncStorage.setItem(CACHE + key, JSON.stringify(rec)).catch(() => {});
    return v;
  } catch (e) {
    const old = hit ?? JSON.parse((await AsyncStorage.getItem(CACHE + key)) || 'null');
    if (old) return { ...(old.v as any), stale: true };
    throw e;
  }
}

/* ---------- Stocks & indices ---------- */
export async function quote(symbol: string, range: Range = '1d'): Promise<Quote> {
  return cached(`q:${symbol}:${range}`, range === '1d' ? 60_000 : 30 * 60_000, async () => {
    let lastErr: any;
    for (const host of YH) {
      try {
        const j = await getJson(`${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${INTERVAL[range]}&includePrePost=false`);
        const r = j?.chart?.result?.[0];
        if (!r) throw new Error(j?.chart?.error?.description ?? 'No data');
        const m = r.meta ?? {};
        const ts: number[] = r.timestamp ?? [];
        const close: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
        const points = ts.map((t, i) => ({ t: t * 1000, v: close[i] as number })).filter((p) => typeof p.v === 'number' && isFinite(p.v));
        const price = m.regularMarketPrice ?? points[points.length - 1]?.v ?? 0;
        const prev = range === '1d' ? (m.chartPreviousClose ?? m.previousClose ?? points[0]?.v ?? price) : (points[0]?.v ?? m.chartPreviousClose ?? price);
        return {
          symbol, name: m.longName ?? m.shortName ?? symbol.replace(/\.(NS|BO)$/, ''), price, prev, change: price - prev, pct: prev ? ((price - prev) / prev) * 100 : 0,
          currency: m.currency ?? 'INR', dayHigh: m.regularMarketDayHigh, dayLow: m.regularMarketDayLow, high52: m.fiftyTwoWeekHigh, low52: m.fiftyTwoWeekLow,
          points, at: Date.now(),
        } as Quote;
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  });
}

export async function searchStocks(q: string): Promise<SearchHit[]> {
  if (q.trim().length < 2) return [];
  return cached(`s:${q.toLowerCase()}`, 10 * 60_000, async () => {
    const j = await getJson(`${YH[0]}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0&listsCount=0&region=IN&lang=en-IN`);
    const quotes: any[] = j?.quotes ?? [];
    // Indian listings first: NSE (.NS) then BSE (.BO), then indices.
    return quotes
      .filter((x) => x.symbol && (/\.(NS|BO)$/.test(x.symbol) || (x.quoteType === 'INDEX' && /^\^/.test(x.symbol))))
      .sort((a, b) => Number(/\.BO$/.test(a.symbol)) - Number(/\.BO$/.test(b.symbol)))
      .map((x) => ({ kind: x.quoteType === 'INDEX' ? 'index' : 'stock', id: x.symbol, name: x.longname ?? x.shortname ?? x.symbol, sub: `${x.symbol.replace(/\.(NS|BO)$/, '')} · ${/\.BO$/.test(x.symbol) ? 'BSE' : x.quoteType === 'INDEX' ? 'Index' : 'NSE'}` } as SearchHit));
  });
}

export const INDICES: { symbol: string; name: string }[] = [
  { symbol: '^NSEI', name: 'Nifty 50' },
  { symbol: '^BSESN', name: 'Sensex' },
  { symbol: '^NSEBANK', name: 'Nifty Bank' },
];
// Large, liquid Nifty names used for "top movers" (there is no free movers API).
export const POPULAR = ['RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'SBIN', 'BHARTIARTL', 'ITC', 'LT', 'HINDUNILVR', 'KOTAKBANK', 'AXISBANK', 'BAJFINANCE', 'MARUTI', 'SUNPHARMA', 'TATAMOTORS', 'TITAN', 'WIPRO']
  .map((s) => `${s}.NS`);

/* ---------- Mutual funds ---------- */
export interface Fund { code: string; name: string; house?: string; category?: string; nav: number; navDate: string; navs: { t: number; v: number }[]; stale?: boolean }

export async function searchFunds(q: string): Promise<SearchHit[]> {
  if (q.trim().length < 3) return [];
  return cached(`fs:${q.toLowerCase()}`, 60 * 60_000, async () => {
    const j: { schemeCode: number; schemeName: string }[] = await getJson(`${MF}/mf/search?q=${encodeURIComponent(q)}`);
    // Direct growth plans first; IDCW and regular plans after.
    const score = (n: string) => (/direct/i.test(n) ? 0 : 2) + (/growth/i.test(n) ? 0 : 1);
    return j.slice(0, 60).sort((a, b) => score(a.schemeName) - score(b.schemeName)).slice(0, 25)
      .map((x) => ({ kind: 'fund', id: String(x.schemeCode), name: x.schemeName, sub: `${/direct/i.test(x.schemeName) ? 'Direct' : 'Regular'} · ${/growth/i.test(x.schemeName) ? 'Growth' : /idcw|dividend/i.test(x.schemeName) ? 'IDCW' : 'Plan'}` } as SearchHit));
  });
}

const dmy = (s: string) => { const [d, m, y] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

export async function fund(code: string): Promise<Fund> {
  return cached(`f:${code}`, 6 * 60 * 60_000, async () => {
    const j = await getJson(`${MF}/mf/${encodeURIComponent(code)}`, 15000);
    const navs = ((j?.data ?? []) as { date: string; nav: string }[]).map((x) => ({ t: dmy(x.date), v: Number(x.nav) })).filter((x) => isFinite(x.v)).reverse();
    if (!navs.length) throw new Error('No NAV data');
    const last = navs[navs.length - 1];
    return { code, name: j.meta?.scheme_name ?? code, house: j.meta?.fund_house, category: j.meta?.scheme_category, nav: last.v, navDate: j.data[0].date, navs };
  });
}

const SPAN_MS: Record<Range, number> = { '1d': 864e5 * 4, '5d': 864e5 * 7, '1mo': 864e5 * 31, '6mo': 864e5 * 183, '1y': 864e5 * 366, '5y': 864e5 * 1827 };
export function fundSlice(f: Fund, r: Range) {
  const from = f.navs[f.navs.length - 1].t - SPAN_MS[r];
  const pts = f.navs.filter((p) => p.t >= from);
  const step = Math.max(1, Math.floor(pts.length / 120));
  const thin = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  const first = thin[0]?.v ?? f.nav;
  return { points: thin, change: f.nav - first, pct: first ? ((f.nav - first) / first) * 100 : 0 };
}

// Yearly return over n years (CAGR), if the fund is that old.
export function cagr(f: Fund, years: number): number | null {
  const target = f.navs[f.navs.length - 1].t - years * 365.25 * 864e5;
  const start = f.navs.find((p) => p.t >= target);
  if (!start || start.t - target > 20 * 864e5 || f.navs[0].t > target) return null;
  return (Math.pow(f.nav / start.v, 1 / years) - 1) * 100;
}

// Latest unit price for a holding that is linked to a symbol or scheme.
export async function latestPrice(link: { symbol?: string; code?: string }): Promise<{ price: number; at: string } | null> {
  try {
    if (link.symbol) { const q = await quote(link.symbol, '1d'); return { price: q.price, at: new Date(q.at).toISOString().slice(0, 10) }; }
    if (link.code) { const f = await fund(link.code); const [d, m, y] = f.navDate.split('-'); return { price: f.nav, at: `${y}-${m}-${d}` }; }
  } catch {}
  return null;
}
