import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CandlestickChart, LineChart as LineIcon, Plus, RefreshCw, Trash2, TrendingUp } from 'lucide-react-native';
import { latestPrice } from '../lib/market';
import { Investment, InvestKind } from '../types';
import { INVEST_KINDS } from '../data/seed';
import { C, F } from '../theme';
import { investTotals } from '../lib/calc';
import { compact, fmtDay, monthKey, todayISO, uid } from '../lib/format';
import { useStore } from '../store';
import { Amt, BigMoney, Button, Card, Chip, Divider, Empty, Field, Header, IconBtn, Label, Pill, Screen, Section, Sheet, T, tap, thud, useRupees } from '../ui/kit';
import { Donut } from '../ui/charts';

// One accent, in shades, so the chart stays calm.
const SHADES = ['#1F2D66', '#7E90CC', '#C5CFEC', '#3A4E93', '#A3B1DE', '#545C78', '#5B6FB4', '#DDE3F3'];

export function InvestmentsScreen({ navigation }: any) {
  const s = useStore();
  const rs = useRupees();
  const t = investTotals(s.investments);
  const [edit, setEdit] = useState<Investment | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<InvestKind>('mf');
  const [invested, setInvested] = useState('');
  const [current, setCurrent] = useState('');
  const [monthly, setMonthly] = useState('');
  const [del, setDel] = useState(false);
  const [units, setUnits] = useState('');
  const [sipDay, setSipDay] = useState('');
  const [sync, setSync] = useState<'idle' | 'busy' | 'done' | 'fail'>('idle');

  // Holdings linked to a symbol or fund: value them at today's price.
  const refresh = async () => {
    const linked = s.investments.filter((x) => (x.symbol || x.code) && x.units);
    if (!linked.length) return;
    setSync('busy');
    const res = await Promise.all(linked.map(async (x) => [x, await latestPrice(x)] as const));
    let ok = 0;
    for (const [x, p] of res) {
      if (!p) continue;
      ok++;
      s.saveInvest({ ...x, price: p.price, current: Math.round((x.units ?? 0) * p.price), updated: p.at });
    }
    setSync(ok ? 'done' : 'fail');
  };
  useEffect(() => { refresh(); }, []);

  const byKind = (Object.keys(INVEST_KINDS) as InvestKind[])
    .map((k, i) => ({ k, value: s.investments.filter((x) => x.kind === k).reduce((a, x) => a + x.current, 0), color: SHADES[i] }))
    .filter((x) => x.value > 0);

  const openSheet = (i?: Investment) => {
    const x = i ?? { id: uid(), name: '', kind: 'mf' as InvestKind, invested: 0, current: 0, updated: todayISO() };
    setIsNew(!i); setEdit(x); setDel(false);
    setName(x.name); setKind(x.kind); setInvested(x.invested ? String(x.invested) : ''); setCurrent(x.current ? String(x.current) : ''); setMonthly(x.monthly ? String(x.monthly) : '');
    setUnits(x.units ? String(x.units) : ''); setSipDay(x.sipDay ? String(x.sipDay) : '');
  };
  const save = () => {
    if (!edit || !name.trim()) return;
    const inv = Number(invested || 0);
    const u = Number(units) || undefined;
    const live = (edit.symbol || edit.code) && u && edit.price ? Math.round(u * edit.price) : undefined;
    s.saveInvest({ ...edit, name: name.trim(), kind, invested: inv, current: live ?? (current ? Number(current) : inv), monthly: monthly ? Number(monthly) : undefined,
      units: u, sipDay: Math.min(28, Number(sipDay) || 0) || undefined, start: edit.start ?? monthKey(todayISO()), updated: todayISO() });
    thud(); setEdit(null);
  };
  const num = (v: string) => v.replace(/[^\d]/g, '');

  return (
    <Screen>
      <Header title="Investments" onBack={() => navigation.goBack()} right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn Icon={CandlestickChart} label="Markets" onPress={() => navigation.navigate('Markets')} />
          <IconBtn Icon={Plus} label="Add investment" onPress={() => openSheet()} />
        </View>
      } />
      <Pressable onPress={() => { tap(); navigation.navigate('Markets'); }} accessibilityRole="button"
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.navy, marginBottom: 12, opacity: pressed ? 0.9 : 1 })}>
        <LineIcon size={18} color="#fff" strokeWidth={2.3} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: '#fff' }}>Stocks and mutual funds</Text>
          <Text style={{ fontFamily: F.semi, fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>Live prices, charts, top movers. Add a holding to track it live.</Text>
        </View>
      </Pressable>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <T v="caption">Current value</T>
            <BigMoney value={t.current} size={28} style={{ marginTop: 2 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <Pill text={`${t.gain >= 0 ? '+' : '−'}${compact(Math.abs(t.gain), s.hidden)} · ${Math.round(Math.abs(t.pct) * 10) / 10}%`} tone={t.gain >= 0 ? 'up' : 'down'} dir={t.gain >= 0 ? 'up' : 'down'} />
            </View>
            <T v="caption" style={{ marginTop: 8 }}>Put in {rs(t.invested)}</T>
          </View>
          <Donut parts={byKind} size={104} stroke={13}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{s.investments.length}</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: C.ink3 }}>holdings</Text>
          </Donut>
        </View>
        {byKind.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
            {byKind.map((x) => (
              <View key={x.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: x.color }} />
                <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink2 }}>{INVEST_KINDS[x.k]} {Math.round((x.value / Math.max(1, t.current)) * 100)}%</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Section title="Holdings" action="Add" onAction={() => openSheet()} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {s.investments.length === 0 ? (
          <Empty Icon={TrendingUp} title="No investments yet" sub="Add SIPs, stocks, FDs, PPF or EPF to see them in your net worth." action="Add investment" onAction={() => openSheet()} />
        ) : s.investments.map((x, i) => {
          const g = x.current - x.invested;
          const pct = x.invested ? (g / x.invested) * 100 : 0;
          return (
            <View key={x.id}>
              {i > 0 && <Divider />}
              <Pressable onPress={() => { tap(); openSheet(x); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="title" numberOfLines={1}>{x.name}</T>
                  <T v="caption" numberOfLines={1} style={{ marginTop: 2 }}>{(x.symbol || x.code) && x.units ? `${x.units} ${x.kind === 'mf' ? 'units' : 'shares'} · live` : INVEST_KINDS[x.kind]}{x.monthly ? ` · ${compact(x.monthly, s.hidden)} a month${x.sipDay ? ` on the ${x.sipDay}${['th', 'st', 'nd', 'rd'][x.sipDay % 10 > 3 || [11, 12, 13].includes(x.sipDay) ? 0 : x.sipDay % 10]}` : ''}` : ''}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, fontVariant: ['tabular-nums'] }}>{rs(x.current)}</Amt>
                  <Text style={{ fontFamily: F.bold, fontSize: 11.5, color: g >= 0 ? C.up : C.down, marginTop: 1 }}>{g >= 0 ? '+' : '−'}{Math.round(Math.abs(pct) * 10) / 10}%</Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <T v="caption" style={{ flex: 1 }}>{sync === 'busy' ? 'Updating live prices…' : sync === 'done' ? 'Linked holdings are at today’s prices. Others show the value you entered.' : sync === 'fail' ? 'Could not reach market data; showing the last saved values.' : 'Values are what you enter. Add a stock or fund from Markets to track it live.'}</T>
        {s.investments.some((x) => x.symbol || x.code) && <IconBtn Icon={RefreshCw} label="Refresh prices" size={34} tone="ghost" onPress={refresh} />}
      </View>

      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={isNew ? 'Add investment' : 'Update investment'}
        footer={del ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Keep" kind="outline" size="md" style={{ flex: 1 }} onPress={() => setDel(false)} />
            <Button title="Delete" size="md" color={C.down} style={{ flex: 1 }} onPress={() => { s.removeInvest(edit!.id); setEdit(null); }} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!isNew && <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }} onPress={() => setDel(true)} />}
            <Button title="Save" size="md" style={{ flex: 2 }} disabled={!name.trim()} onPress={save} />
          </View>
        )}>
        <View style={{ gap: 18 }}>
          <Field label="Name" value={name} placeholder="e.g. Parag Parikh Flexi Cap" onChangeText={setName} />
          <View>
            <Label>Type</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(INVEST_KINDS) as InvestKind[]).map((k) => <Chip key={k} label={INVEST_KINDS[k]} on={kind === k} onPress={() => setKind(k)} />)}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 1 }}><Field label="Put in so far" prefix="₹" value={invested} keyboard="number-pad" onChangeText={(v) => setInvested(num(v))} /></View>
            <View style={{ flex: 1 }}><Field label="Worth now" prefix="₹" value={current} keyboard="number-pad" placeholder={invested || '0'} onChangeText={(v) => setCurrent(num(v))} /></View>
          </View>
          {(edit?.symbol || edit?.code) && <Field label={kind === 'mf' ? 'Units held' : 'Shares held'} value={units} keyboard="decimal-pad" onChangeText={(v) => setUnits(v.replace(/[^\d.]/g, ''))} hint={edit?.price ? `Now ₹${edit.price} each` : undefined} />}
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 3 }}><Field label="Monthly SIP (optional)" prefix="₹" value={monthly} keyboard="number-pad" onChangeText={(v) => setMonthly(num(v))} /></View>
            <View style={{ flex: 2 }}><Field label="On day" value={sipDay} keyboard="number-pad" placeholder="1–28" onChangeText={(v) => setSipDay(num(v).slice(0, 2))} /></View>
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}
