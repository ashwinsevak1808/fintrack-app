import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, Check, CheckCheck, CreditCard, Landmark, Plus } from 'lucide-react-native';
import { BankCard, CatId, Tx } from '../types';
import { CATS, IN_CATS, OUT_CATS } from '../data/seed';
import { C, F } from '../theme';
import { useStore } from '../store';
import { compact, fmtDay, fmtTime, uid } from '../lib/format';
import { CardUpdate, Candidate, applyCardUpdates, groupKey, guessAccount, looksAdded, matchCard } from '../lib/importer';
import { Amt, Button, Chip, Field, Header, Label, Sheet, T, UnderlineTabs, useRupees } from '../ui/kit';
import { SelectField, SelectSheet } from '../ui/ds';
import { BankMark, Glow } from '../ui/brand';
import { CAT_ICON } from '../ui/parts';
import { AccountSheet } from './AccountScreen';
import { cardLabel } from '../ui/txui';

type Tab = 'all' | 'out' | 'in' | 'card';

export function ImportReviewScreen({ navigation, route }: any) {
  const s = useStore();
  const rs = useRupees();
  const { source, cards: cardUps = [], file } = route.params as { source: 'sms' | 'pdf' | 'csv'; items: Candidate[]; cards: CardUpdate[]; file?: string };
  // Already in your entries (imported before and not deleted): shown, marked, and never imported twice.
  const added = useMemo(() => { const ids = new Set(s.tx.map((t) => t.id)); return new Set((route.params.items as Candidate[]).filter((c) => ids.has(c.key)).map((c) => c.key)); }, []);
  // Reviewed before but left unticked, or deleted after importing: shown again, unticked.
  const before = useMemo(() => new Set((s.seen ?? []).filter((k) => !added.has(k))), []);
  const [items, setItems] = useState<Candidate[]>(() => [...(route.params.items as Candidate[])].sort((a, b) => (added.has(a.key) ? 1 : 0) - (added.has(b.key) ? 1 : 0) || b.date.localeCompare(a.date)));
  const dupes = useMemo(() => new Set(items.filter((c) => !added.has(c.key) && looksAdded(c, s.tx)).map((c) => c.key)), []);
  const [on, setOn] = useState<Set<string>>(() => new Set(items.filter((c) => !added.has(c.key) && !before.has(c.key) && !c.billpay && !dupes.has(c.key)).map((c) => c.key)));
  const [hideAdded, setHideAdded] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
  const live = s.accounts.filter((a) => !a.archived);

  // Where each source (bank + account / card) goes in your books.
  const groups = useMemo(() => {
    const m = new Map<string, { key: string; bank?: string; card: boolean; last4?: string; n: number; first: Candidate }>();
    for (const c of items) {
      const k = groupKey(c);
      const g = m.get(k);
      if (g) g.n++; else m.set(k, { key: k, bank: c.bank, card: c.via === 'card', last4: c.last4, n: 1, first: c });
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [items]);
  const [map, setMap] = useState<Record<string, string | undefined>>(() => Object.fromEntries(groups.map((g) => [g.key, guessAccount(g.first, s.accounts)])));
  // Card groups: which saved card the spends belong to ('' = treat as a plain bank spend).
  const [cardMap, setCardMap] = useState<Record<string, string>>(() => Object.fromEntries(groups.filter((g) => g.card).map((g) => [g.key, matchCard(s.cards, g.bank, g.last4)?.id ?? ''])));
  const [cardPick, setCardPick] = useState<string | null>(null);
  // Per-entry changes made in the edit sheet.
  const [rowAcc, setRowAcc] = useState<Record<string, string>>({});
  const [rowAlloc, setRowAlloc] = useState<Record<string, string>>({});
  const [rowPick, setRowPick] = useState<'acc' | 'alloc' | null>(null);
  const [addAcc, setAddAcc] = useState<{ group?: string; name?: string; last4?: string } | null>(null);
  const [alloc, setAlloc] = useState<string>('');
  const [pick, setPick] = useState<string | null>(null);       // group whose account is being chosen
  const [pickAlloc, setPickAlloc] = useState(false);
  const [edit, setEdit] = useState<Candidate | null>(null);

  const list = items.filter((c) => (!hideAdded || !added.has(c.key)) && (tab === 'all' || (tab === 'card' ? c.via === 'card' : c.dir === tab)));
  const pickable = list.filter((c) => !added.has(c.key));
  const nNew = items.length - added.size;
  const nCard = items.filter((c) => c.via === 'card').length;
  const chosen = items.filter((c) => on.has(c.key));
  const tin = chosen.filter((c) => c.dir === 'in').reduce((x, c) => x + c.amount, 0);
  const tout = chosen.filter((c) => c.dir === 'out').reduce((x, c) => x + c.amount, 0);
  const allOn = pickable.length > 0 && pickable.every((c) => on.has(c.key));
  const missing = groups.filter((g) => !map[g.key] && items.some((c) => groupKey(c) === g.key && on.has(c.key)));
  const changedCards = applyCardUpdates(s.cards, cardUps);

  const toggle = (k: string) => !added.has(k) && setOn((cur) => { const n = new Set(cur); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const accName = (id?: string) => s.accounts.find((a) => a.id === id)?.name;
  const srcLabel = (g: { bank?: string; card: boolean; last4?: string }) => `${g.bank ?? (source === 'csv' ? 'Sheet' : 'Statement')}${g.card ? ' card' : ''}${g.last4 ? ` ••${g.last4}` : ''}`;

  const save = () => {
    const txs: Tx[] = chosen.map((c) => {
      const card = c.via === 'card' && c.dir === 'out' ? cardMap[groupKey(c)] || undefined : undefined;
      const a = rowAlloc[c.key] ?? alloc;
      const t: Tx = {
        id: c.key, date: c.date, amount: Math.round(c.amount * 100) / 100, dir: c.dir, cat: c.cat, title: c.title,
        note: c.source === 'sms' ? undefined : c.note, account: rowAcc[c.key] ?? map[groupKey(c)]!,
      };
      if (c.time) t.time = c.time;
      if (card) t.card = card;
      if (c.dir === 'out' && a) t.alloc = a;
      return t;
    });
    // Everything reviewed is remembered, so unticked rows are not offered again next time.
    s.importTxs(txs, items.map((c) => c.key));
    changedCards.forEach((c) => s.saveCard(c));
    navigation.navigate('Tabs', { screen: 'Activity' });
  };

  const header = (
    <View>
      <Header title="Review" sub={source === 'sms' ? 'From bank SMS' : file ?? 'From statement'} onBack={() => navigation.goBack()} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <View style={{ flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 14, padding: 12 }}>
          <T v="caption">Received</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 15.5, color: C.up, marginTop: 2 }}>+{rs(tin)}</Amt>
        </View>
        <View style={{ flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 14, padding: 12 }}>
          <T v="caption">Spent</T>
          <Amt style={{ fontFamily: F.bold, fontSize: 15.5, color: C.ink, marginTop: 2 }}>−{rs(tout)}</Amt>
        </View>
      </View>
      {added.size > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: C.upBg }}>
          <Check size={16} color={C.up} strokeWidth={2.8} />
          <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: C.ink2 }}>
            {nNew ? `${nNew} new · ` : 'Nothing new · '}{added.size} already added, shown at the bottom and left out.
          </Text>
          <Pressable hitSlop={8} onPress={() => setHideAdded((h) => !h)}><Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>{hideAdded ? 'Show' : 'Hide'}</Text></Pressable>
        </View>
      )}

      {groups.length > 0 && (
        <View style={{ marginTop: 16, backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.ink, marginTop: 8 }}>Which account is this?</Text>
          {groups.map((g) => (
            <Pressable key={g.key} onPress={() => setPick(g.key)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
              {g.bank ? <BankMark name={g.bank} size={34} /> : <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Landmark size={16} color={C.navy} /></View>}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: C.ink }} numberOfLines={1}>{srcLabel(g)} · {g.n}</Text>
                <Text style={{ fontFamily: F.semi, fontSize: 12, color: map[g.key] ? C.ink3 : C.navy }} numberOfLines={1}>
                  {map[g.key] ? `${g.card ? 'Spends paid from' : 'Goes into'} ${accName(map[g.key])}` : live.length ? 'Pick an account' : 'Add a bank account first'}
                </Text>
              </View>
              <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>Change</Text>
            </Pressable>
          ))}
          {groups.filter((g) => g.card).map((g) => {
            const cd = s.cards.find((c) => c.id === cardMap[g.key]);
            return (
              <Pressable key={'c' + g.key} onPress={() => setCardPick(g.key)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
                <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: cd ? C.navy : C.mist, alignItems: 'center', justifyContent: 'center' }}><CreditCard size={16} color={cd ? '#fff' : C.navy} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: C.ink }} numberOfLines={1}>Card for {srcLabel(g)}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 12, color: cd ? C.ink3 : C.warn }} numberOfLines={2}>
                    {cd ? `${cardLabel(cd)} · kept as unpaid until you mark the bill paid` : 'Not linked to a card: counts as paid from the bank right away'}
                  </Text>
                </View>
                <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>{cd ? 'Change' : 'Link'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {s.allocs.length > 0 && tout > 0 && (
        <View style={{ marginTop: 12, backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 }}>
          <SelectField label="Put spends in allocation" value={s.allocs.find((a) => a.id === alloc)?.name ?? 'None, sort later'} onPress={() => setPickAlloc(true)} />
        </View>
      )}

      {changedCards.length > 0 && (
        <View style={{ marginTop: 12, backgroundColor: C.surface, borderRadius: 14, padding: 14, gap: 8 }}>
          {changedCards.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <CreditCard size={16} color={C.navy} strokeWidth={2.3} />
              <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: C.ink2 }}>
                {c.bank} ••{c.last4}: {c.available !== undefined ? `${compact(c.available)} available` : ''}{c.outstanding ? ` · ${compact(c.outstanding)} due` : ''}{c.dueDate ? ` by ${fmtDay(c.dueDate)}` : ''}
              </Text>
            </View>
          ))}
          <T v="caption">Card limits and dues update when you import.</T>
        </View>
      )}
      {cardUps.length > 0 && changedCards.length === 0 && !groups.some((g) => g.card) && (
        <T v="caption" style={{ marginTop: 10 }}>Card alerts were found, but no matching credit card is saved. Add the card in Wallet to track its limit and dues.</T>
      )}

      <UnderlineTabs value={tab} onChange={setTab} style={{ marginTop: 16 }}
        items={[['all', 'All', items.length], ['out', 'Spent', items.filter((c) => c.dir === 'out').length], ['in', 'Received', items.filter((c) => c.dir === 'in').length], ...(nCard ? [['card', 'Cards', nCard] as [Tab, string, number]] : [])]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 8 }}>
        <T v="caption" style={{ flex: 1 }}>{chosen.length} of {nNew} new picked · tap the amount to edit</T>
        <Chip label={allOn ? 'Clear' : 'Select all'} Icon={CheckCheck} on={allOn}
          onPress={() => setOn((cur) => { const n = new Set(cur); pickable.forEach((c) => (allOn ? n.delete(c.key) : n.add(c.key))); return n; })} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Glow />
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <FlatList
          data={list}
          keyExtractor={(c) => c.key}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          renderItem={({ item: c, index }) => {
            const sel = on.has(c.key);
            const Icon = CAT_ICON[c.cat];
            const done = added.has(c.key);
            const flag = done ? null : c.billpay ? 'Card bill: card spends already count' : dupes.has(c.key) ? 'Looks already added by hand' : before.has(c.key) ? 'Left out or deleted last time' : null;
            return (
              <Pressable onPress={() => toggle(c.key)} onLongPress={done ? undefined : () => setEdit(c)} delayLongPress={300} accessibilityState={{ checked: sel, disabled: done }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, backgroundColor: C.surface,
                  borderTopLeftRadius: index === 0 ? 14 : 0, borderTopRightRadius: index === 0 ? 14 : 0,
                  borderBottomLeftRadius: index === list.length - 1 ? 14 : 0, borderBottomRightRadius: index === list.length - 1 ? 14 : 0,
                  borderTopWidth: index ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ width: 22, height: 22, borderRadius: done ? 11 : 6, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.upBg : sel ? C.navy : 'transparent', borderWidth: sel || done ? 0 : 2, borderColor: '#B5BDD0' }}>
                  {done ? <Check size={13} color={C.up} strokeWidth={3} /> : sel && <Check size={14} color="#fff" strokeWidth={3} />}
                </View>
                <View style={{ flex: 1, minWidth: 0, opacity: sel ? 1 : 0.55 }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 14.5, color: C.ink }} numberOfLines={1}>{c.title}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}>
                    <Icon size={12} color={C.ink3} strokeWidth={2.3} />
                    <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.ink3, flexShrink: 1 }} numberOfLines={1}>{[fmtDay(c.date), c.time ? fmtTime(c.time) : '', CATS[c.cat].name, rowAcc[c.key] ? `→ ${accName(rowAcc[c.key])}` : c.via === 'card' ? `${c.bank ?? ''} card${c.last4 ? ` ••${c.last4}` : ''}` : c.bank ?? '', (rowAlloc[c.key] ?? alloc) && c.dir === 'out' ? s.allocs.find((a) => a.id === (rowAlloc[c.key] ?? alloc))?.name ?? '' : ''].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {done && <Text style={{ fontFamily: F.bold, fontSize: 11, color: C.up, marginTop: 3 }}>Already added</Text>}
                  {flag && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
                      <AlertTriangle size={11} color={C.warn} strokeWidth={2.5} />
                      <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.warn }}>{flag}</Text>
                    </View>
                  )}
                </View>
                <Pressable onPress={() => setEdit(c)} hitSlop={6} accessibilityLabel={`Edit ${c.title}`}>
                  <Amt style={{ fontFamily: F.bold, fontSize: 14.5, color: c.dir === 'in' ? C.up : C.ink, opacity: sel ? 1 : 0.55 }}>{c.dir === 'in' ? '+' : '−'}{rs(c.amount)}</Amt>
                </Pressable>
              </Pressable>
            );
          }}
        />
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, backgroundColor: C.bg }}>
          {missing.length > 0 && <T v="caption" style={{ color: C.navy, marginBottom: 8 }}>Pick an account for {srcLabel(missing[0])} first.</T>}
          <Button title={chosen.length ? `Import ${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'}` : changedCards.length ? 'Update cards only' : 'Pick entries to import'}
            disabled={missing.length > 0 || (!chosen.length && !changedCards.length)} onPress={save} />
        </View>
      </SafeAreaView>

      <SelectSheet visible={!!pick} onClose={() => setPick(null)} title={live.length ? 'Pick the account' : 'No bank accounts yet'}
        options={[...live.map((a) => ({ value: a.id, label: a.name, sub: a.last4 ? `••${a.last4}` : a.type, mark: <BankMark name={a.name} size={32} /> })),
          { value: '__add', label: 'Add bank account', sub: (() => { const g = groups.find((x) => x.key === pick); return g?.bank && !g.card ? `${g.bank}${g.last4 ? ` ••${g.last4}` : ''}, filled in for you` : 'Then it is picked here'; })(), Icon: Plus }]}
        value={pick ? map[pick] : undefined} onSelect={(v) => {
          const g = groups.find((x) => x.key === pick);
          if (v === '__add') setAddAcc({ group: pick!, name: g?.bank, last4: g && !g.card ? g.last4 : undefined });
          else setMap((m) => ({ ...m, [pick!]: v }));
          setPick(null);
        }} />
      <AccountSheet visible={!!addAcc} onClose={() => setAddAcc(null)} draft={addAcc ?? undefined}
        onSaved={(a) => { const g = addAcc?.group; if (g) setMap((m) => ({ ...m, [g]: a.id })); else setMap((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v ?? a.id]))); }} />
      <SelectSheet visible={!!cardPick} onClose={() => setCardPick(null)} title="Which card is this?"
        options={[
          ...s.cards.map((c) => ({ value: c.id, label: cardLabel(c), sub: `${c.kind} card`, Icon: CreditCard })),
          ...(() => { const g = groups.find((x) => x.key === cardPick); return g && !matchCard(s.cards, g.bank, g.last4) ? [{ value: '__new', label: `Save ${g.bank ?? 'this'} card${g.last4 ? ` ••${g.last4}` : ''}`, sub: 'Adds it to Wallet as a credit card', Icon: Plus }] : []; })(),
          { value: '', label: 'No card', sub: 'Count these as paid from the bank right away' },
        ]}
        value={cardPick ? cardMap[cardPick] : undefined} onSelect={(v) => {
          const g = groups.find((x) => x.key === cardPick)!;
          if (v === '__new') {
            const c: BankCard = { id: uid(), bank: (g.bank ?? 'Card').replace(/ card$/i, ''), kind: 'Credit', network: '', last4: g.last4 ?? '', expiry: '', holder: '', theme: 'navy' };
            s.saveCard(c); setCardMap((m) => ({ ...m, [g.key]: c.id }));
          } else setCardMap((m) => ({ ...m, [g.key]: v }));
          setCardPick(null);
        }} />
      <SelectSheet visible={pickAlloc} onClose={() => setPickAlloc(false)} title="Allocation for spends"
        options={[{ value: '', label: 'None, sort later' }, ...s.allocs.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name }))]}
        value={alloc} onSelect={(v) => { setAlloc(v); setPickAlloc(false); }} />

      <Sheet visible={!!edit} onClose={() => setEdit(null)} title="Edit entry" sub={edit ? `${fmtDay(edit.date)} · ${rs(edit.amount)}` : ''}
        footer={<Button title="Done" size="md" onPress={() => setEdit(null)} />}>
        {edit && (
          <View>
            <Field label="Title" value={edit.title} onChangeText={(v) => { const n = { ...edit, title: v }; setEdit(n); setItems((l) => l.map((x) => (x.key === n.key ? n : x))); }} />
            <View style={{ marginTop: 16, gap: 14 }}>
              <SelectField label={edit.via === 'card' ? 'Bill paid from' : edit.dir === 'in' ? 'Received into' : 'Paid from'} value={accName(rowAcc[edit.key] ?? map[groupKey(edit)]) ?? 'Pick an account'}
                left={accName(rowAcc[edit.key] ?? map[groupKey(edit)]) ? <BankMark name={accName(rowAcc[edit.key] ?? map[groupKey(edit)])!} size={30} /> : undefined} onPress={() => setRowPick('acc')} />
              {edit.dir === 'out' && s.allocs.length > 0 && (
                <SelectField label="Allocation" value={s.allocs.find((a) => a.id === (rowAlloc[edit.key] ?? alloc))?.name ?? 'None, sort later'} onPress={() => setRowPick('alloc')} />
              )}
            </View>
            <Label style={{ marginTop: 16 }}>Category</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(edit.dir === 'in' ? IN_CATS : OUT_CATS).map((k: CatId) => (
                <Chip key={k} label={CATS[k].name} Icon={CAT_ICON[k]} on={edit.cat === k}
                  onPress={() => { const n = { ...edit, cat: k }; setEdit(n); setItems((l) => l.map((x) => (x.key === n.key ? n : x))); }} />
              ))}
            </View>
            {edit.note ? (
              <View style={{ marginTop: 16, padding: 12, borderRadius: 10, backgroundColor: C.bg }}>
                <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3 }}>{edit.source === 'sms' ? 'Message' : 'Statement line'}</Text>
                <Text selectable style={{ fontFamily: F.med, fontSize: 13, lineHeight: 19, color: C.ink2, marginTop: 4 }}>{edit.note}</Text>
              </View>
            ) : null}
          </View>
        )}
      </Sheet>
      <SelectSheet visible={rowPick === 'acc' && !!edit} onClose={() => setRowPick(null)} title="This entry goes to"
        options={live.map((a) => ({ value: a.id, label: a.name, sub: a.last4 ? `••${a.last4}` : a.type, mark: <BankMark name={a.name} size={32} /> }))}
        value={edit ? rowAcc[edit.key] ?? map[groupKey(edit)] : undefined} onSelect={(v) => { if (edit) setRowAcc((m) => ({ ...m, [edit.key]: v })); setRowPick(null); }} />
      <SelectSheet visible={rowPick === 'alloc' && !!edit} onClose={() => setRowPick(null)} title="Allocation for this spend"
        options={[{ value: '', label: 'None, sort later' }, ...s.allocs.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name }))]}
        value={edit ? rowAlloc[edit.key] ?? alloc : undefined} onSelect={(v) => { if (edit) setRowAlloc((m) => ({ ...m, [edit.key]: v })); setRowPick(null); }} />
    </View>
  );
}
