import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ChevronDown, ChevronRight, FolderPlus, Lock, Plus, Trash2, UserRound } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useStore } from '../store';
import { Account, Contact, FolderNode, GOOGLE, cleanPath, matches, renameLabel, setLabel } from '../lib/contacts';
import { tap } from '../ui/kit';
import { FF, FOLDER_ICONS, GRADS, GRAD_KEYS, usePal, useFolderStyle } from './theme';
import { CDialog, CSheet, Check2, Face, FolderArt, MiniFolder, Pill, Primary, SearchBar, Txt } from './ui';
import { useBook } from './data';

/* ---------- A list of actions ---------- */

export interface MenuItem { Icon: LucideIcon; label: string; sub?: string; danger?: boolean; onPress: () => void; hide?: boolean }
export function MenuSheet({ open, title, sub, items, onClose }: { open: boolean; title: string; sub?: string; items: MenuItem[]; onClose: () => void }) {
  const p = usePal();
  return (
    <CSheet open={open} onClose={onClose} title={title} sub={sub}>
      <View style={{ paddingBottom: 6 }}>
        {items.filter((i) => !i.hide).map((i, k) => (
          <Pressable key={i.label} accessibilityRole="button" onPress={() => { tap(); onClose(); setTimeout(i.onPress, 250); }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, borderTopWidth: k ? 1 : 0, borderTopColor: p.line, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: i.danger ? p.redSoft : p.s2, alignItems: 'center', justifyContent: 'center' }}>
              <i.Icon size={19} color={i.danger ? p.red : p.ink} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt s={15} w="bold" c={i.danger ? p.red : p.ink}>{i.label}</Txt>
              {i.sub ? <Txt s={12} c={p.ink3} style={{ marginTop: 1 }}>{i.sub}</Txt> : null}
            </View>
          </Pressable>
        ))}
      </View>
    </CSheet>
  );
}

/* ---------- Save to… : pick one or more folders ---------- */

// The folder that matches a company ("Idealake" → "Work / Idealake"), or a new one under Work.
export function suggestFor(company: string | undefined, flat: FolderNode[]) {
  if (!company?.trim()) return undefined;
  const co = company.trim().toLowerCase();
  const hit = flat.find((n) => n.name.toLowerCase() === co);
  if (hit) return { path: hit.path, count: hit.all.length, isNew: false };
  const work = flat.find((n) => n.depth === 0 && n.name.toLowerCase() === 'work');
  return { path: `${work?.name ?? 'Work'} / ${cleanPath(company)}`, count: 0, isNew: true };
}

export function SaveToSheet({ open, name, initial, company, confirm, onClose, onDone }: {
  open: boolean; name: string; initial: string[]; company?: string; confirm?: (n: number) => string; onClose: () => void; onDone: (paths: string[]) => void;
}) {
  const p = usePal();
  const s = useStore();
  const { tree, flat } = useBook();
  const [sel, setSel] = useState<string[]>(initial);
  const [extra, setExtra] = useState<string[]>([]);
  const [openNode, setOpenNode] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [make, setMake] = useState<{ parent?: string } | null>(null);
  useEffect(() => {
    if (!open) return;
    setSel(initial); setExtra([]); setQ('');
    setOpenNode([...new Set(initial.map((x) => x.split(' / ')[0]))]);
  }, [open]);
  const sug = suggestFor(company, flat);
  const has = (x: string) => sel.some((y) => y.toLowerCase() === x.toLowerCase());
  const flip = (x: string) => setSel((cur) => (has(x) ? cur.filter((y) => y.toLowerCase() !== x.toLowerCase()) : [...cur, x]));
  const recent = (s.contactPrefs?.recent ?? []).filter((r) => flat.some((n) => n.path.toLowerCase() === r.toLowerCase())).slice(0, 4);
  const firstName = name.split(' ')[0] || 'them';

  const row = (n: { path: string; name: string; count: number; depth: number; kids: number }) => {
    const isOpen = openNode.includes(n.path);
    return (
      <View key={n.path} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 48, marginLeft: n.depth ? 14 : 0, paddingLeft: n.depth ? 14 : 0, borderLeftWidth: n.depth ? 2 : 0, borderLeftColor: p.line }}>
        <MiniFolder path={n.path} />
        <Pressable onPress={() => { tap(); flip(n.path); }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 }} accessibilityRole="checkbox" accessibilityState={{ checked: has(n.path) }}>
          <Txt s={14.5} w="bold" lines={1} style={{ flexShrink: 1 }}>{n.name}</Txt>
          <Txt s={12.5} c={p.ink3}>  {n.count || ''}</Txt>
        </Pressable>
        {n.kids > 0 && (
          <Pressable hitSlop={8} accessibilityLabel={isOpen ? 'Close folder' : 'Open folder'} onPress={() => { tap(); setOpenNode((o) => (isOpen ? o.filter((x) => x !== n.path) : [...o, n.path])); }}>
            {isOpen ? <ChevronDown size={20} color={p.ink2} /> : <ChevronRight size={20} color={p.ink2} />}
          </Pressable>
        )}
        <Pressable onPress={() => { tap(); flip(n.path); }} hitSlop={6}><Check2 on={has(n.path)} /></Pressable>
      </View>
    );
  };
  const nodeRows = (list: FolderNode[]): React.ReactNode[] => list.flatMap((n) => {
    const kids = n.children;
    const extras = extra.filter((x) => x.split(' / ').slice(0, -1).join(' / ').toLowerCase() === n.path.toLowerCase() && !kids.some((k) => k.path.toLowerCase() === x.toLowerCase()));
    const out: React.ReactNode[] = [row({ path: n.path, name: n.name, count: n.all.length, depth: n.depth, kids: kids.length + extras.length + 1 })];
    if (openNode.includes(n.path)) {
      out.push(...nodeRows(kids));
      extras.forEach((x) => out.push(row({ path: x, name: x.split(' / ').pop()!, count: 0, depth: n.depth + 1, kids: 0 })));
      out.push(
        <Pressable key={n.path + '+'} onPress={() => { tap(); setMake({ parent: n.path }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, marginLeft: 30 + n.depth * 14 }}>
          <Plus size={17} color={p.accent} strokeWidth={2.6} /><Txt s={13} w="heavy" c={p.accent}>New folder inside {n.name}</Txt>
        </Pressable>,
      );
    }
    return out;
  });
  const searched = q.trim() ? flat.filter((n) => n.path.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const topExtras = extra.filter((x) => !x.includes(' / ') && !flat.some((n) => n.path.toLowerCase() === x.toLowerCase()));
  const done = () => {
    const paths = [...new Set(sel.map(cleanPath))];
    s.setContactPrefs({ recent: [...new Set([...paths, ...(s.contactPrefs?.recent ?? [])])].slice(0, 8) });
    onDone(paths);
  };

  return (
    <>
      <CSheet open={open && !make} onClose={onClose} title={`Save ${firstName} to…`} sub="Pick one or more folders. You can skip this." full
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Primary title="New folder" Icon={FolderPlus} kind="soft" onPress={() => setMake({})} />
            <Primary title={confirm ? confirm(sel.length) : sel.length ? `Save · ${sel.length} ${sel.length === 1 ? 'folder' : 'folders'}` : 'Save · no folder'} onPress={done} style={{ flex: 1 }} />
          </View>
        }>
        {sug && (
          <Pressable onPress={() => { tap(); flip(sug.path); if (sug.isNew && !extra.includes(sug.path)) setExtra((e) => [...e, sug.path]); }}
            style={{ borderRadius: 16, borderWidth: 1.5, borderColor: has(sug.path) ? p.accent : p.line, backgroundColor: has(sug.path) ? p.accentSoft : 'transparent', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <MiniFolder path={sug.path} />
            <View style={{ flex: 1 }}>
              <Txt s={14} w="heavy" lines={1}>{sug.path.replace(/ \/ /g, ' › ')}</Txt>
              <Txt s={11.5} c={p.ink2}>{sug.isNew ? 'Suggested · a new folder for the company' : `Suggested · same company as ${sug.count} ${sug.count === 1 ? 'other' : 'others'}`}</Txt>
            </View>
            <Check2 on={has(sug.path)} />
          </Pressable>
        )}
        {recent.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12, alignItems: 'center' }}>
            {recent.map((r) => <Pill key={r} label={r.split(' / ').pop()!} on={has(r)} onPress={() => flip(r)} left={<MiniFolder path={r} size={18} />} style={{ backgroundColor: has(r) ? p.ink : p.s2 }} />)}
            <Txt s={12} w="bold" c={p.ink3}>recent</Txt>
          </View>
        )}
        {flat.length > 8 && <View style={{ marginTop: 12 }}><SearchBar value={q} onChange={setQ} placeholder="Find a folder" /></View>}
        <Txt s={12} w="heavy" c={p.ink3} style={{ marginTop: 14, marginBottom: 2, letterSpacing: 0.4 }}>{q ? 'FOUND' : 'ALL FOLDERS'}</Txt>
        {q ? searched.map((n) => row({ path: n.path, name: n.path.replace(/ \/ /g, ' › '), count: n.all.length, depth: 0, kids: 0 })) : nodeRows(tree)}
        {!q && topExtras.map((x) => row({ path: x, name: x, count: 0, depth: 0, kids: 0 }))}
        {!q && tree.length === 0 && topExtras.length === 0 && <Txt s={13} c={p.ink3} style={{ marginVertical: 8 }}>No folders yet. Make one with New folder.</Txt>}
      </CSheet>
      <FolderSheet open={!!make} parent={make?.parent} onClose={() => setMake(null)} onDone={(path) => {
        setMake(null); setExtra((e) => [...e, path]); setSel((cur) => [...cur, path]);
        const top = path.split(' / ').slice(0, -1).join(' / '); if (top) setOpenNode((o) => [...new Set([...o, ...top.split(' / ').map((_, i, a) => a.slice(0, i + 1).join(' / '))])]);
      }} keepEmpty />
    </>
  );
}

/* ---------- New folder / edit a folder ---------- */

export function FolderSheet({ open, parent, edit, onClose, onDone, keepEmpty }: { open: boolean; parent?: string; edit?: string; onClose: () => void; onDone: (path: string) => void; keepEmpty?: boolean }) {
  const p = usePal();
  const st = useFolderStyle();
  const { tree } = useBook();
  const [name, setName] = useState('');
  const [inside, setInside] = useState<string | undefined>(undefined);
  const [color, setColor] = useState<string | undefined>(undefined);
  const [icon, setIcon] = useState<string | undefined>(undefined);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setErr('');
    if (edit) { const parts = edit.split(' / '); setName(parts.pop()!); setInside(parts.join(' / ') || undefined); const s0 = st.of(edit); setColor(s0.color); setIcon(s0.icon); }
    else { setName(''); setInside(parent); setColor(undefined); setIcon(undefined); }
  }, [open]);
  const path = [inside, cleanPath(name)].filter(Boolean).join(' / ');
  const look = st.of(path || 'Folder');
  const c = color ?? look.color, ic = icon ?? look.icon;
  const Icon = FOLDER_ICONS.find(([k]) => k === ic)![1];
  const tops = [...new Set([...(inside ? [inside] : []), ...tree.map((n) => n.path)])].filter((x) => x.toLowerCase() !== edit?.toLowerCase());
  const save = async () => {
    if (!cleanPath(name)) { setErr('Give the folder a name.'); return; }
    setBusy(true);
    try {
      if (edit && edit.toLowerCase() !== path.toLowerCase()) { await renameLabel(edit, path); st.move(edit, path); }
      else if (!edit && !keepEmpty) await setLabel([], path, true); // makes the label in your account
      st.set(path, { color: c, icon: ic });
      onDone(path);
    } catch (e: any) { setErr(e?.message ?? 'Could not save the folder.'); }
    finally { setBusy(false); }
  };
  return (
    <CSheet open={open} onClose={onClose} title={edit ? 'Edit folder' : 'New folder'} full
      footer={<Primary title={busy ? 'Saving…' : edit ? 'Save changes' : `Create ${path ? path.replace(/ \/ /g, ' › ') : 'folder'}`} onPress={save} disabled={busy} />}>
      <View style={{ alignItems: 'center', marginVertical: 6 }}>
        <FolderArt path={path || 'Folder'} w={170} h={132} colors={GRADS[c]}>
          <View style={{ flex: 1, padding: 13, justifyContent: 'space-between' }}>
            <Icon size={20} color="rgba(255,255,255,0.95)" strokeWidth={2.4} />
            <View>
              {inside ? <Text numberOfLines={1} style={{ fontFamily: FF.semi, fontSize: 11, color: 'rgba(255,255,255,0.88)' }}>{inside.replace(/ \/ /g, ' › ')} ›</Text> : null}
              <Text numberOfLines={1} style={{ fontFamily: FF.black, fontSize: 20, letterSpacing: -0.5, color: '#fff' }}>{cleanPath(name) || 'Name'}</Text>
            </View>
          </View>
        </FolderArt>
      </View>
      <TextInput value={name} onChangeText={(v) => { setName(v.replace(/\//g, ' ')); setErr(''); }} placeholder="Folder name" placeholderTextColor={p.ink3} autoFocus={!edit}
        style={{ height: 52, borderRadius: 14, backgroundColor: p.s2, paddingHorizontal: 14, fontFamily: FF.bold, fontSize: 16, color: p.ink, marginTop: 10, outlineStyle: 'none' } as any} />
      {err ? <Txt s={12.5} c={p.red} style={{ marginTop: 6 }}>{err}</Txt> : null}
      <Txt s={12} w="heavy" c={p.ink3} style={{ marginTop: 16, marginBottom: 8, letterSpacing: 0.4 }}>INSIDE</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        <Pill label="None" on={!inside} onPress={() => setInside(undefined)} style={{ backgroundColor: !inside ? p.ink : p.s2 }} />
        {tops.map((t) => <Pill key={t} label={t.replace(/ \/ /g, ' › ')} on={inside === t} onPress={() => setInside(t)} style={{ backgroundColor: inside === t ? p.ink : p.s2 }} />)}
      </View>
      <Txt s={12} w="heavy" c={p.ink3} style={{ marginTop: 16, marginBottom: 8, letterSpacing: 0.4 }}>COLOUR</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {GRAD_KEYS.map((k) => (
          <Pressable key={k} accessibilityLabel={`Colour ${k}`} accessibilityState={{ selected: c === k }} onPress={() => { tap(); setColor(k); }}
            style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, borderColor: c === k ? p.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            <FolderArt path={k} w={28} h={28} papers={false} colors={GRADS[k]} />
          </Pressable>
        ))}
      </View>
      <Txt s={12} w="heavy" c={p.ink3} style={{ marginTop: 16, marginBottom: 8, letterSpacing: 0.4 }}>ICON</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
        {FOLDER_ICONS.map(([k, I]) => (
          <Pressable key={k} accessibilityLabel={`Icon ${k}`} accessibilityState={{ selected: ic === k }} onPress={() => { tap(); setIcon(k); }}
            style={{ width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: ic === k ? p.ink : p.s2 }}>
            <I size={19} color={ic === k ? p.bg : p.ink2} strokeWidth={2.2} />
          </Pressable>
        ))}
      </View>
    </CSheet>
  );
}

/* ---------- Pick people ---------- */

export function PickPeopleSheet({ open, title, exclude, onClose, onDone }: { open: boolean; title: string; exclude?: Set<string>; onClose: () => void; onDone: (list: Contact[]) => void }) {
  const p = usePal();
  const { contacts, labels, main } = useBook();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => { if (open) { setQ(''); setSel(new Set()); } }, [open]);
  const list = useMemo(() => contacts.filter((c) => !exclude?.has(c.id) && matches(c, q, labels(c))).slice(0, 200), [contacts, q, exclude]);
  return (
    <CSheet open={open} onClose={onClose} title={title} sub={sel.size ? `${sel.size} picked` : 'Tap people to pick them'} full
      footer={<Primary title={sel.size ? `Add ${sel.size}` : 'Add'} disabled={!sel.size} onPress={() => onDone(contacts.filter((c) => sel.has(c.id)))} />}>
      <SearchBar value={q} onChange={setQ} placeholder="Search name, number, company" />
      <View style={{ marginTop: 8 }}>
        {list.map((c, i) => {
          const ro = !!main && !c.mine;
          const on = sel.has(c.id);
          return (
            <Pressable key={c.id} disabled={ro} onPress={() => { tap(); setSel((s) => { const n = new Set(s); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; }); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderTopWidth: i ? 1 : 0, borderTopColor: p.line, opacity: ro ? 0.45 : 1 }}>
              <Face c={c} size={38} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt s={15} w="bold" lines={1}>{c.name || c.phones[0]?.number}</Txt>
                <Txt s={12} c={p.ink3} lines={1}>{ro ? 'Shared account · read only' : [c.job, c.company].filter(Boolean).join(' · ') || c.phones[0]?.number}</Txt>
              </View>
              {!ro && <Check2 on={on} round />}
            </Pressable>
          );
        })}
      </View>
    </CSheet>
  );
}

/* ---------- Delete one or many ---------- */

export function DeleteDialog({ list, onCancel, onConfirm }: { list: Contact[] | null; onCancel: () => void; onConfirm: (mine: Contact[], notes: boolean) => void }) {
  const p = usePal();
  const { main } = useBook();
  const [notes, setNotes] = useState(false);
  useEffect(() => setNotes(false), [list]);
  const mine = (list ?? []).filter((c) => !main || c.mine);
  const skip = (list ?? []).filter((c) => main && !c.mine);
  const show = [...mine.slice(0, 4), ...skip.slice(0, Math.max(0, 5 - Math.min(4, mine.length)))];
  const more = (list?.length ?? 0) - show.length;
  return (
    <CDialog open={!!list} onClose={onCancel}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: p.redSoft, alignItems: 'center', justifyContent: 'center' }}><Trash2 size={25} color={p.red} strokeWidth={2.2} /></View>
      <Txt s={21} w="heavy" style={{ marginTop: 14, letterSpacing: -0.5 }}>{mine.length ? `Delete ${mine.length === 1 ? (mine[0].name || 'this contact') : `${mine.length} contacts`}?` : 'Nothing to delete'}</Txt>
      <View style={{ marginTop: 12, gap: 9 }}>
        {show.map((c) => {
          const ok = !main || c.mine;
          return (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: ok ? 1 : 0.55 }}>
              <Face c={c} size={32} />
              <View style={{ flex: 1 }}>
                <Txt s={14} w="bold" lines={1} style={ok ? undefined : { textDecorationLine: 'line-through' }}>{c.name || c.phones[0]?.number}</Txt>
                <Txt s={11.5} c={ok ? p.ink3 : p.ink2}>{ok ? (c.accounts.length > 1 ? 'Deleted from your account · copy in the shared account stays' : 'Deleted from your Google account') : 'Skipped · in the shared account'}</Txt>
              </View>
            </View>
          );
        })}
        {more > 0 && <Txt s={12.5} c={p.ink3}>and {more} more</Txt>}
      </View>
      {mine.length > 0 && (
        <Pressable onPress={() => { tap(); setNotes(!notes); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: p.line }}>
          <Check2 on={notes} /><Txt s={13.5} w="bold">Also delete their notes kept in FinTrack</Txt>
        </Pressable>
      )}
      {mine.length > 0 && <Txt s={12} c={p.ink3} style={{ marginTop: 10 }}>You can undo for 10 seconds. A backup file is kept too.</Txt>}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <Primary title="Cancel" kind="soft" onPress={onCancel} style={{ flex: 1 }} />
        {mine.length > 0 && <Primary title={`Delete ${mine.length}`} kind="danger" onPress={() => onConfirm(mine, notes)} style={{ flex: 1 }} />}
      </View>
    </CDialog>
  );
}

/* ---------- Your Google account ---------- */

export function AccountsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const p = usePal();
  const s = useStore();
  const { accounts, main } = useBook();
  const hidden = s.contactPrefs?.hidden ?? [];
  const google = accounts.filter((a) => a.type === GOOGLE);
  const others = accounts.filter((a) => a.name !== main);
  const row = (a: Account, on: boolean, onPress: () => void, check?: boolean) => (
    <Pressable key={a.name + a.type} onPress={() => { tap(); onPress(); }} accessibilityRole={check ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 12, borderRadius: 14, backgroundColor: !check && on ? p.accentSoft : p.s2, marginTop: 8 }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: p.surface, alignItems: 'center', justifyContent: 'center' }}>
        {check ? <Lock size={17} color={p.ink2} /> : <UserRound size={17} color={p.ink2} />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt s={14} w="bold" lines={1}>{a.name || 'This phone'}</Txt>
        <Txt s={12} c={p.ink3}>{a.count} contacts{check ? (on ? ' · hidden' : ' · read only') : ''}</Txt>
      </View>
      <Check2 on={on} round={!check} />
    </Pressable>
  );
  return (
    <CSheet open={open} onClose={onClose} title="Accounts" sub="Stays on this phone. Not in the Sheet backup.">
      <Txt s={15} w="heavy">Your Google account</Txt>
      <Txt s={12.5} c={p.ink3} style={{ marginTop: 2 }}>New contacts, edits, favourites, folders, notes and deletes go only here.</Txt>
      {google.map((a) => row(a, a.name === main, () => s.setContactPrefs({ main: a.name, hidden: hidden.filter((h) => h !== a.name) })))}
      {google.length === 0 && <Txt s={13} c={p.ink3} style={{ marginTop: 8 }}>No Google account has contacts on this phone.</Txt>}
      {!!main && others.length > 0 && (
        <View style={{ marginTop: 18, marginBottom: 8 }}>
          <Txt s={15} w="heavy">Other accounts</Txt>
          <Txt s={12.5} c={p.ink3} style={{ marginTop: 2 }}>Read only. Never changed or deleted. Tick to hide them here too.</Txt>
          {others.map((a) => { const h = hidden.includes(a.name); return row(a, h, () => s.setContactPrefs({ hidden: h ? hidden.filter((x) => x !== a.name) : [...hidden, a.name] }), true); })}
        </View>
      )}
    </CSheet>
  );
}
