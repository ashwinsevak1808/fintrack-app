import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ArrowLeftRight, Check, CircleCheck, Clock, CreditCard, Landmark, PieChart, Pencil, Plus, Tag, Trash2, User, X } from 'lucide-react-native';
import { BankCard, Tx } from '../types';
import { CATS } from '../data/seed';
import { C, F, NAVY } from '../theme';
import { fmtDay, fmtTime, todayISO } from '../lib/format';
import { useStore } from '../store';
import { Amt, Button, Dialog, Divider, IconBtn, IconCircle, Sheet, T, tap, thud, useRupees } from './kit';
import { DetailRow, SelectSheet } from './ds';
import { BankMark } from './brand';
import { CAT_ICON } from './parts';
import { AccountSheet } from '../screens/AccountScreen';

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const cardLabel = (c?: BankCard) => (c ? `${c.bank.replace(/ card$/i, '')} card${c.last4 ? ` ••${c.last4}` : ''}` : '');

// Where entries can be moved: any bank account, or (for spends) any card.
export function MoveSheet({ visible, onClose, ids, title = 'Move to' }: { visible: boolean; onClose: () => void; ids: string[]; title?: string }) {
  const s = useStore();
  const [addAcc, setAddAcc] = useState(false);
  const live = s.accounts.filter((a) => !a.archived);
  const list = s.tx.filter((t) => ids.includes(t.id));
  const spends = list.filter((t) => t.dir === 'out').length;
  const cur = list.length === 1 ? list[0] : null;
  const go = (patch: Partial<Tx>, what: string) => { s.patchTxs(ids, patch); thud(); onClose(); void what; };
  const row = (key: string, mark: React.ReactNode, label: string, sub: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
      {mark}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: on ? F.bold : F.semi, fontSize: 15, color: C.ink }} numberOfLines={1}>{label}</Text>
        <T v="caption" numberOfLines={1}>{sub}</T>
      </View>
      {on && <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Check size={13} color="#fff" strokeWidth={3} /></View>}
    </Pressable>
  );
  return (
    <>
      <Sheet visible={visible && !addAcc} onClose={onClose} title={title} sub={`${ids.length} ${ids.length === 1 ? 'entry' : 'entries'}${spends && spends < ids.length ? ` · cards apply to the ${spends} spends` : ''}`}>
        <Text style={{ fontFamily: F.bold, fontSize: 11.5, letterSpacing: 0.6, color: C.ink3, textTransform: 'uppercase' }}>Bank accounts</Text>
        {live.map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divider inset={52} />}
            {row(a.id, <BankMark name={a.name} size={40} />, a.name, `${a.type}${a.last4 ? ` ••${a.last4}` : ''} · paid from the account itself`,
              !!cur && cur.account === a.id && !cur.card, () => go({ account: a.id, card: undefined }, a.name))}
          </View>
        ))}
        {row('add', <IconCircle Icon={Plus} size={40} square />, 'Add bank account', 'Then pick it here', false, () => setAddAcc(true))}
        {spends > 0 && (
          <>
            <Text style={{ fontFamily: F.bold, fontSize: 11.5, letterSpacing: 0.6, color: C.ink3, textTransform: 'uppercase', marginTop: 14 }}>Cards</Text>
            {s.cards.length === 0 && <T v="caption" style={{ marginTop: 6 }}>No cards saved. Add one in Wallet, or import card SMS and add it from the review screen.</T>}
            {s.cards.map((c, i) => (
              <View key={c.id}>
                {i > 0 && <Divider inset={52} />}
                {row(c.id, <IconCircle Icon={CreditCard} size={40} square bg={c.kind === 'Credit' ? C.navy : C.mist} color={c.kind === 'Credit' ? '#fff' : C.navy} />, cardLabel(c),
                  c.kind === 'Credit' ? 'Credit card · stays owed until you mark it paid' : 'Debit card · paid from its bank right away', !!cur && cur.card === c.id,
                  () => go(c.kind === 'Credit' ? { card: c.id } : { card: undefined, account: live.find((a) => a.name.split(' ')[0].toLowerCase() === c.bank.split(' ')[0].toLowerCase())?.id ?? list[0]?.account }, cardLabel(c)))}
              </View>
            ))}
          </>
        )}
      </Sheet>
      <AccountSheet visible={visible && addAcc} onClose={() => setAddAcc(false)} />
    </>
  );
}

export function AllocPickSheet({ visible, onClose, ids }: { visible: boolean; onClose: () => void; ids: string[] }) {
  const s = useStore();
  const list = s.tx.filter((t) => ids.includes(t.id));
  const cur = list.length && list.every((t) => t.alloc === list[0].alloc) ? list[0].alloc ?? '' : undefined;
  return (
    <SelectSheet visible={visible} onClose={onClose} title={`Allocation for ${ids.length === 1 ? 'this spend' : `${list.filter((t) => t.dir === 'out').length} spends`}`} value={cur}
      options={[{ value: '', label: 'No allocation', sub: 'Sort it later' }, ...s.allocs.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name, Icon: PieChart }))]}
      onSelect={(v) => { s.patchTxs(ids.filter((id) => list.find((t) => t.id === id)?.dir === 'out'), { alloc: v || undefined }); thud(); }} />
  );
}

// One entry, read in a popup over the blurred screen, with what you can do to it.
export function TxDialog({ t, onClose, onEdit, undoable }: { t: Tx | null; onClose: () => void; onEdit: (id: string) => void; undoable: (text: string, run: () => void) => void }) {
  const s = useStore();
  const rs = useRupees();
  const [move, setMove] = useState(false);
  const [alloc, setAlloc] = useState(false);
  const live = t ? s.tx.find((x) => x.id === t.id) ?? null : null;
  const open = live ?? t;
  const acc = (id?: string) => s.accounts.find((a) => a.id === id)?.name ?? '';
  const card = s.cards.find((c) => c.id === open?.card);
  const allocName = s.allocs.find((a) => a.id === open?.alloc)?.name;
  return (
    <>
      <Dialog visible={!!t && !move && !alloc} onClose={onClose}
        footer={open ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Delete" kind="danger" size="md" Icon={Trash2} style={{ flex: 1 }}
              onPress={() => { const x = open; onClose(); undoable(`Deleted “${x.title}”`, () => s.removeTx(x.id)); }} />
            <Button title="Edit" size="md" Icon={Pencil} style={{ flex: 1 }} onPress={() => { const id = open.id; onClose(); onEdit(id); }} />
          </View>
        ) : undefined}>
        {open && (() => {
          const isIn = open.dir === 'in';
          const d = new Date(+open.date.slice(0, 4), +open.date.slice(5, 7) - 1, +open.date.slice(8, 10));
          return (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <IconCircle Icon={CAT_ICON[open.cat]} size={46} square bg={isIn ? C.upBg : NAVY[50]} color={isIn ? C.up : C.navy} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="h2" numberOfLines={2}>{open.title}</T>
                  <T v="caption" style={{ marginTop: 2 }}>{WEEK[d.getDay()]}, {fmtDay(open.date)} {open.date.slice(0, 4)}{open.time ? ` · ${fmtTime(open.time)}` : ''}</T>
                </View>
                <IconBtn Icon={X} label="Close" tone="ghost" size={34} onPress={onClose} />
              </View>
              <Amt style={{ fontFamily: F.bold, fontSize: 34, letterSpacing: -1, color: isIn ? C.up : C.ink, marginTop: 16 }}>{isIn ? '+' : open.dir === 'out' ? '−' : ''}{rs(open.amount)}</Amt>
              {card && card.kind === 'Credit' && open.dir === 'out' && (
                <Pressable onPress={() => { tap(); s.patchTxs([open.id], { paid: open.paid ? undefined : todayISO() }); }} accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: open.paid ? C.upBg : C.warnBg, opacity: pressed ? 0.7 : 1 })}>
                  {open.paid ? <CircleCheck size={18} color={C.up} strokeWidth={2.4} /> : <Clock size={18} color={C.warn} strokeWidth={2.4} />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: open.paid ? C.up : C.warn }}>{open.paid ? `Paid on ${fmtDay(open.paid)}` : 'Not paid yet'}</Text>
                    <T v="caption">{open.paid ? 'Tap to mark it unpaid' : `Tap once the card bill is paid from ${acc(open.account) || 'your bank'}`}</T>
                  </View>
                  <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.navy }}>{open.paid ? 'Undo' : 'Mark paid'}</Text>
                </Pressable>
              )}
              {open.note ? (
                <View style={{ marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: C.bg }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3 }}>Description</Text>
                  <Text selectable style={{ fontFamily: F.med, fontSize: 14, lineHeight: 20, color: C.ink, marginTop: 4 }}>{open.note}</Text>
                </View>
              ) : null}
              <View style={{ marginTop: 6 }}>
                {card ? <DetailRow Icon={CreditCard} label="Paid by card" value={cardLabel(card)} /> : null}
                <View>
                  <DetailRow Icon={Landmark} label={card ? 'Bill paid from' : isIn ? 'Received into' : open.dir === 'transfer' ? 'Moved from' : 'Paid from'} value={acc(open.account) || '—'} last={false} />
                  {acc(open.account) ? <View style={{ position: 'absolute', right: 0, top: 15 }}><BankMark name={acc(open.account)} size={30} /></View> : null}
                </View>
                {open.toAccount ? <DetailRow Icon={ArrowLeftRight} label="Moved to" value={acc(open.toAccount)} /> : null}
                <DetailRow Icon={Tag} label="Category" value={CATS[open.cat].name} last={!open.person && open.dir !== 'out'} />
                {open.dir === 'out' ? <DetailRow Icon={PieChart} label="Allocation" value={allocName ?? 'None'} muted={!allocName} last={!open.person} /> : null}
                {open.person ? <DetailRow Icon={User} label={open.title.startsWith('Lent') ? 'Lent to' : 'Person'} value={open.person} last /> : null}
              </View>
              {open.dir !== 'transfer' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <Button title="Move" kind="tonal" size="sm" Icon={ArrowLeftRight} style={{ flex: 1 }} onPress={() => setMove(true)} />
                  {open.dir === 'out' && s.allocs.length > 0 && <Button title="Allocation" kind="tonal" size="sm" Icon={PieChart} style={{ flex: 1 }} onPress={() => setAlloc(true)} />}
                </View>
              )}
            </View>
          );
        })()}
      </Dialog>
      <MoveSheet visible={move} onClose={() => setMove(false)} ids={open ? [open.id] : []} />
      <AllocPickSheet visible={alloc} onClose={() => setAlloc(false)} ids={open ? [open.id] : []} />
    </>
  );
}
