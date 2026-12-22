import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Search, Star, TrendingDown, TrendingUp, WifiOff, X } from 'lucide-react-native';
import { C, F } from '../theme';
import { useStore } from '../store';
import { Investment, WatchItem } from '../types';
import { compact, inr, monthKey, todayISO, uid } from '../lib/format';
import { INDICES, POPULAR, Quote, RANGES, Range, SearchHit, cagr, fund, fundSlice, quote, searchFunds, searchStocks, Fund } from '../lib/market';
import { Amt, Button, Card, Chip, Empty, Field, Header, IconBtn, Pill, Screen, Section, Sheet, T, UnderlineTabs, tap, thud, useRupees } from '../ui/kit';
import { LineChart, Spark } from '../ui/charts';

const up = (n: number) => n >= 0;
const signPct = (p: number) => `${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(2)}%`;
const money = (n: number) => '₹' + (n >= 1000 ? Math.round(n).toLocaleString('en-IN') : n.toFixed(2));

function useQuotes(symbols: string[], range: Range = '1d') {
  const [map, setMap] = useState<Record<string, Quote>>({});
  const [err, setErr] = useState(false);
  const key = symbols.join(',');
  useEffect(() => {
    let live = true;
    setErr(false);
    Promise.allSettled(symbols.map((s) => quote(s, range))).then((rs) => {
      if (!live) return;
      const m: Record<string, Quote> = {};
      rs.forEach((r, i) => { if (r.status === 'fulfilled') m[symbols[i]] = r.value; });
      setMap(m);
      if (symbols.length && !Object.keys(m).length) setErr(true);
    });
    return () => { live = false; };
  }, [key, range]);
  return { map, err };
}

function Change({ pct, small }: { pct: number; small?: boolean }) {
  const Icon = up(pct) ? TrendingUp : TrendingDown;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Icon size={small ? 11 : 13} color={up(pct) ? C.up : C.down} strokeWidth={2.6} />
      <Text style={{ fontFamily: F.bold, fontSize: small ? 11.5 : 12.5, color: up(pct) ? C.up : C.down }}>{signPct(pct)}</Text>
    </View>
  );
}

function Row({ title, sub, right, onPress, first }: { title: string; sub?: string; right?: React.ReactNode; onPress: () => void; first?: boolean }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="title" numberOfLines={1}>{title}</T>
        {sub ? <T v="caption" numberOfLines={1} style={{ marginTop: 2 }}>{sub}</T> : null}
      </View>
      {right}
    </Pressable>
  );
}

export function MarketsScreen({ navigation }: any) {
  const s = useStore();
  const [tab, setTab] = useState<'stocks' | 'funds'>('stocks');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [movers, setMovers] = useState<'gain' | 'loss'>('gain');
  const timer = useRef<any>(null);
  const watch = s.watch ?? [];
  const watchStocks = watch.filter((w) => w.kind !== 'fund');
  const { map: idx, err } = useQuotes(INDICES.map((i) => i.symbol), '1d');
  const { map: wq } = useQuotes(watchStocks.map((w) => w.id), '1d');
  const { map: pop, err: popErr } = useQuotes(tab === 'stocks' ? POPULAR : [], '1d');

  useEffect(() => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) { setHits(null); return; }
    setBusy(true);
    timer.current = setTimeout(() => {
      (tab === 'stocks' ? searchStocks(q) : searchFunds(q)).then(setHits).catch(() => setHits([])).finally(() => setBusy(false));
    }, 350);
  }, [q, tab]);

  const open = (h: { kind: string; id: string; name: string }) => navigation.navigate('Quote', { kind: h.kind, id: h.id, name: h.name });
  const ranked = useMemo(() => Object.values(pop).sort((a, b) => (movers === 'gain' ? b.pct - a.pct : a.pct - b.pct)).slice(0, 6), [pop, movers]);

  return (
    <Screen>
      <Header title="Markets" sub="NSE, BSE and mutual funds" onBack={() => navigation.goBack()} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.surface, marginTop: 4 }}>
        <Search size={18} color={C.ink3} strokeWidth={2.3} />
        <TextInput underlineColorAndroid="transparent" value={q} onChangeText={setQ} placeholder={tab === 'stocks' ? 'Search a stock, e.g. Tata Motors' : 'Search a fund, e.g. Parag Parikh'} placeholderTextColor="#A6ADBF"
          style={{ flex: 1, fontFamily: F.semi, fontSize: 15, color: C.ink, paddingVertical: 0 }} autoCorrect={false} accessibilityLabel="Search markets" />
        {busy ? <ActivityIndicator size="small" color={C.navy} /> : q ? <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel="Clear search"><X size={17} color={C.ink3} /></Pressable> : null}
      </View>
      <UnderlineTabs value={tab} onChange={(v) => { setTab(v); setHits(null); }} style={{ marginTop: 12 }} items={[['stocks', 'Stocks'], ['funds', 'Mutual funds']]} />

      {hits ? (
        <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 14 }}>
          {hits.length === 0
            ? <Empty Icon={Search} title="Nothing found" sub={tab === 'stocks' ? 'Try the company name or its NSE symbol.' : 'Try the fund house or scheme name.'} />
            : hits.map((h, i) => <Row key={h.id} first={i === 0} title={h.name} sub={h.sub} onPress={() => open(h)} />)}
        </Card>
      ) : tab === 'stocks' ? (
        <>
          {err && (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: C.warnBg }}>
              <WifiOff size={16} color={C.warn} /><T v="label" style={{ flex: 1 }}>Could not reach market data. Check the internet and try again.</T>
            </View>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
            {INDICES.map((i) => {
              const x = idx[i.symbol];
              return (
                <Pressable key={i.symbol} onPress={() => open({ kind: 'index', id: i.symbol, name: i.name })} style={{ width: 168, padding: 14, borderRadius: 14, backgroundColor: C.surface }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.ink3 }}>{i.name}</Text>
                  <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink, marginTop: 3, letterSpacing: -0.3 }}>{x ? Math.round(x.price).toLocaleString('en-IN') : '—'}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6 }}>
                    {x ? <Change pct={x.pct} small /> : <View />}
                    {x && x.points.length > 2 ? <Spark values={x.points.map((p) => p.v)} color={up(x.pct) ? C.up : C.down} width={60} height={24} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <Section title="Your watchlist" />
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {watchStocks.length === 0
              ? <Empty Icon={Star} title="Follow a few stocks" sub="Search above and tap the star to keep them here." />
              : watchStocks.map((w, i) => {
                const x = wq[w.id];
                return <Row key={w.id} first={i === 0} title={w.name} sub={w.id.replace(/\.(NS|BO)$/, '')} onPress={() => open(w)}
                  right={x ? <View style={{ alignItems: 'flex-end' }}><Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{money(x.price)}</Amt><Change pct={x.pct} small /></View> : err ? <T v="caption">—</T> : <ActivityIndicator size="small" color={C.ink3} />} />;
              })}
          </Card>

          <Section title="Top movers today" />
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <Chip label="Gaining" Icon={TrendingUp} on={movers === 'gain'} onPress={() => setMovers('gain')} />
            <Chip label="Falling" Icon={TrendingDown} on={movers === 'loss'} onPress={() => setMovers('loss')} />
          </View>
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {ranked.length === 0 ? <View style={{ padding: 20, alignItems: 'center' }}>{popErr ? <T v="caption">Prices will show once you are online.</T> : <ActivityIndicator color={C.navy} />}</View> : ranked.map((x, i) => (
              <Row key={x.symbol} first={i === 0} title={x.name} sub={x.symbol.replace('.NS', '')} onPress={() => open({ kind: 'stock', id: x.symbol, name: x.name })}
                right={<View style={{ alignItems: 'flex-end' }}><Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: C.ink }}>{money(x.price)}</Amt><Change pct={x.pct} small /></View>} />
            ))}
          </Card>
          <T v="caption" style={{ marginTop: 10 }}>Movers are from 18 large Nifty stocks. Prices can be a few minutes late.</T>
        </>
      ) : (
        <>
          <Section title="Your funds" />
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {watch.filter((w) => w.kind === 'fund').length === 0
              ? <Empty Icon={Star} title="No funds followed" sub="Search a scheme and tap the star, or link one to a holding." />
              : watch.filter((w) => w.kind === 'fund').map((w, i) => <Row key={w.id} first={i === 0} title={w.name} onPress={() => open(w)} />)}
          </Card>
          <Section title="Look up by type" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {['Nifty 50 Index', 'Flexi Cap', 'Small Cap', 'Mid Cap', 'ELSS Tax Saver', 'Liquid', 'Gold', 'Large Cap'].map((k) => <Chip key={k} label={k} onPress={() => setQ(k)} />)}
          </View>
          <T v="caption" style={{ marginTop: 12 }}>NAVs come from AMFI through mfapi.in and update once a day.</T>
        </>
      )}
    </Screen>
  );
}

/* ---------- One stock, index or fund ---------- */
export function QuoteScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const { kind, id, name } = route.params as WatchItem;
  const isFund = kind === 'fund';
  const [range, setRange] = useState<Range>(isFund ? '1y' : '1d');
  const [q, setQ] = useState<Quote | null>(null);
  const [f, setF] = useState<Fund | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [add, setAdd] = useState(false);
  const watching = (s.watch ?? []).some((w) => w.id === id);
  const holding = s.investments.find((x) => (isFund ? x.code === id : x.symbol === id));

  useEffect(() => {
    let live = true;
    setErr(null);
    if (isFund) fund(id).then((v) => live && setF(v)).catch((e) => live && setErr(e.message));
    else quote(id, range).then((v) => live && setQ(v)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [id, isFund ? 0 : range]);

  const slice = f ? fundSlice(f, range) : null;
  const pts = isFund ? slice?.points ?? [] : q?.points ?? [];
  const price = isFund ? f?.nav : q?.price;
  const pct = isFund ? slice?.pct ?? 0 : q?.pct ?? 0;
  const chg = isFund ? slice?.change ?? 0 : q?.change ?? 0;
  const label = (t: number) => {
    const d = new Date(t);
    if (range === '1d') return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (range === '5y') return `${d.toLocaleString('en-IN', { month: 'short' })} ’${String(d.getFullYear()).slice(2)}`;
    return `${d.getDate()} ${d.toLocaleString('en-IN', { month: 'short' })}`;
  };
  const rangeName = RANGES.find(([k]) => k === range)![1];
  const title = (f?.name ?? q?.name ?? name) || id;

  return (
    <Screen>
      <Header title={isFund ? 'Mutual fund' : kind === 'index' ? 'Index' : 'Stock'} onBack={() => navigation.goBack()}
        right={<IconBtn Icon={Star} label={watching ? 'Unfollow' : 'Follow'} active={watching} onPress={() => { thud(); s.toggleWatch({ kind, id, name: title }); }} />} />
      <T v="h2" numberOfLines={2} style={{ marginTop: 4 }}>{title}</T>
      <T v="caption" style={{ marginTop: 3 }}>{isFund ? [f?.house, f?.category].filter(Boolean).join(' · ') || `Scheme ${id}` : `${id.replace(/\.(NS|BO)$/, '')} · ${/\.BO$/.test(id) ? 'BSE' : kind === 'index' ? 'Index' : 'NSE'}`}</T>

      {err && !price ? (
        <Card style={{ marginTop: 16 }}><Empty Icon={WifiOff} title="Couldn't load prices" sub="Check the internet and try again." /></Card>
      ) : !price ? (
        <View style={{ height: 260, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.navy} /></View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 32, color: C.ink, letterSpacing: -1 }}>{kind === 'index' ? price.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : `₹${price.toLocaleString('en-IN', { maximumFractionDigits: isFund ? 4 : 2 })}`}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: up(chg) ? C.up : C.down }}>{up(chg) ? '+' : '−'}{Math.abs(chg).toFixed(2)} ({signPct(pct)})</Text>
            <T v="caption">{range === '1d' && !isFund ? 'today' : `in ${rangeName}`}{isFund && f ? ` · NAV of ${f.navDate}` : ''}{q?.stale || (f as any)?.stale ? ' · offline, last saved' : ''}</T>
          </View>

          <Card style={{ marginTop: 14, paddingHorizontal: 8 }}>
            {pts.length > 1
              ? <LineChart height={210} series={[{ name: isFund ? 'NAV' : 'Price', values: pts.map((p) => p.v), color: up(pct) ? C.up : C.down, area: true }]}
                  labels={pts.map((p) => label(p.t))} tipLabel={(i) => new Date(pts[i].t).toLocaleString('en-IN', range === '1d' ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' })} />
              : <View style={{ height: 210, alignItems: 'center', justifyContent: 'center' }}><T v="caption">No trades in this range yet</T></View>}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 6 }}>
              {RANGES.filter(([k]) => !isFund || k !== '1d').map(([k, l]) => (
                <Pressable key={k} onPress={() => { tap(); setRange(k); }} accessibilityRole="button" accessibilityLabel={l}
                  style={{ height: 32, minWidth: 42, paddingHorizontal: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: range === k ? C.navy : 'transparent' }}>
                  <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: range === k ? '#fff' : C.ink3 }}>{l}</Text>
                </Pressable>
              ))}
            </View>
          </Card>

          <Card style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
              {(isFund && f
                ? [['1Y return', cagr(f, 1)], ['3Y a year', cagr(f, 3)], ['5Y a year', cagr(f, 5)], ['Since start', ((f.nav / f.navs[0].v - 1) * 100)]].map(([l, v]) => [l as string, v === null ? '—' : signPct(v as number)])
                : [['Day high', q?.dayHigh], ['Day low', q?.dayLow], ['52W high', q?.high52], ['52W low', q?.low52]].map(([l, v]) => [l as string, v ? (v as number).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—'])
              ).map(([l, v]) => (
                <View key={l} style={{ width: '50%' }}>
                  <T v="caption">{l}</T>
                  <Text style={{ fontFamily: F.bold, fontSize: 15, color: typeof v === 'string' && v.startsWith('−') ? C.down : C.ink, marginTop: 2 }}>{v}</Text>
                </View>
              ))}
            </View>
          </Card>

          {holding ? (
            <Card style={{ marginTop: 12 }}>
              <T v="caption">Your holding</T>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 }}>
                <Amt style={{ fontFamily: F.bold, fontSize: 20, color: C.ink }}>{rs((holding.units ?? 0) * price)}</Amt>
                <Pill text={`${holding.units ?? 0} ${isFund ? 'units' : 'shares'}`} />
              </View>
              {holding.invested > 0 && (() => { const g = (holding.units ?? 0) * price - holding.invested; return <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: up(g) ? C.up : C.down, marginTop: 4 }}>{up(g) ? '+' : '−'}{compact(Math.abs(g), s.hidden)} on {compact(holding.invested, s.hidden)} put in</Text>; })()}
            </Card>
          ) : kind !== 'index' ? (
            <Button title="Add to my investments" style={{ marginTop: 14 }} onPress={() => setAdd(true)} />
          ) : null}
          <T v="caption" style={{ marginTop: 12 }}>{isFund ? 'NAV from AMFI via mfapi.in.' : 'Prices from Yahoo Finance, may be a few minutes late.'} Only the {isFund ? 'scheme code' : 'symbol'} is sent to look it up.</T>
        </>
      )}
      {price ? <HoldingSheet visible={add} onClose={() => setAdd(false)} kind={isFund ? 'mf' : 'stock'} link={isFund ? { code: id } : { symbol: id }} name={title} price={price} /> : null}
    </Screen>
  );
}

function HoldingSheet({ visible, onClose, kind, link, name, price }: { visible: boolean; onClose: () => void; kind: 'mf' | 'stock'; link: { symbol?: string; code?: string }; name: string; price: number }) {
  const s = useStore();
  const [units, setUnits] = useState('');
  const [avg, setAvg] = useState('');
  const [sip, setSip] = useState('');
  const [day, setDay] = useState('');
  const u = Number(units) || 0, a = Number(avg) || price;
  const save = () => {
    const inv: Investment = {
      id: uid(), name: name.replace(/ - (Direct|Regular) Plan.*$/i, '').slice(0, 60), kind, invested: Math.round(u * a), current: Math.round(u * price), ...link, units: u, price,
      monthly: Number(sip) || undefined, sipDay: Math.min(28, Number(day) || 0) || undefined, start: monthKey(todayISO()), updated: todayISO(),
    };
    s.saveInvest(inv);
    if (!(s.watch ?? []).some((w) => w.id === (link.symbol ?? link.code))) s.toggleWatch({ kind: kind === 'mf' ? 'fund' : 'stock', id: (link.symbol ?? link.code)!, name });
    thud(); onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Add to investments" sub={`Now ${inr(price)} per ${kind === 'mf' ? 'unit' : 'share'}`}
      footer={<Button title={u ? `Save · worth ${compact(u * price)}` : 'Save'} size="md" disabled={!u} onPress={save} />}>
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1 }}><Field label={kind === 'mf' ? 'Units' : 'Shares'} value={units} keyboard="decimal-pad" placeholder="0" onChangeText={(v) => setUnits(v.replace(/[^\d.]/g, ''))} /></View>
          <View style={{ flex: 1 }}><Field label="Average buy price" prefix="₹" value={avg} keyboard="decimal-pad" placeholder={price.toFixed(2)} onChangeText={(v) => setAvg(v.replace(/[^\d.]/g, ''))} /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1 }}><Field label="Monthly SIP (optional)" prefix="₹" value={sip} keyboard="number-pad" onChangeText={(v) => setSip(v.replace(/\D/g, ''))} /></View>
          <View style={{ flex: 1 }}><Field label="SIP day of month" value={day} keyboard="number-pad" placeholder="e.g. 5" onChangeText={(v) => setDay(v.replace(/\D/g, '').slice(0, 2))} /></View>
        </View>
        <T v="caption">The value updates from live prices each time you open Investments. With a SIP day set, you get a reminder the day before.</T>
      </View>
    </Sheet>
  );
}
