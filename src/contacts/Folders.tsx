import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { ArrowLeft, ChevronDown, ChevronRight, EllipsisVertical, FolderPlus, LayoutGrid, List, Palette, Phone, Plus, Search, SkipForward, Trash2, UserMinus, UserPlus, X } from 'lucide-react-native';
import { Contact, FolderNode, deleteLabel, findFolder, isSample, placeCall, setLabel, textNumber } from '../lib/contacts';
import { tap, thud } from '../ui/kit';
import { FF, usePal, useFolderStyle } from './theme';
import { BigTitle, Btn, CDialog, CScreen, Card, Face, FolderArt, FolderDot, FolderTile, MiniFolder, Pill, Primary, SearchBar, Section, SwipeRow, Txt, justSwiped } from './ui';
import { FolderSheet, MenuSheet, PickPeopleSheet, suggestFor } from './sheets';
import { folderSub, subLine, useBook } from './data';
import { errText, useToast } from './People';

const GAP = 12;
function useTileW(pad = 16) { const { width } = useWindowDimensions(); return Math.floor((Math.min(width, 560) - pad * 2 - GAP * 2) / 3); }

// Folder actions on long-press, shared by the grid and the folder page.
function useFolderMenu(show: (t: { text: string }) => void, onDeleted?: () => void) {
  const p = usePal();
  const [m, setM] = useState<FolderNode | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [inside, setInside] = useState<string | null>(null);
  const [del, setDel] = useState<FolderNode | null>(null);
  const ui = (
    <>
      <MenuSheet open={!!m} onClose={() => setM(null)} title={m?.name ?? ''} sub={m ? `${m.all.length} people` : undefined} items={[
        { Icon: Palette, label: 'Edit name, colour, icon', onPress: () => setEdit(m!.path) },
        { Icon: FolderPlus, label: `New folder inside ${m?.name}`, onPress: () => setInside(m!.path) },
        { Icon: Trash2, label: 'Delete folder', sub: 'People stay in your contacts', danger: true, onPress: () => setDel(m) },
      ]} />
      <FolderSheet open={!!edit} edit={edit ?? undefined} onClose={() => setEdit(null)} onDone={() => { setEdit(null); thud(); }} />
      <FolderSheet open={!!inside} parent={inside ?? undefined} onClose={() => setInside(null)} onDone={(path) => { setInside(null); thud(); show({ text: `Made ${path.replace(/ \/ /g, ' › ')}.` }); }} />
      <CDialog open={!!del} onClose={() => setDel(null)}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: p.redSoft, alignItems: 'center', justifyContent: 'center' }}><Trash2 size={24} color={p.red} /></View>
        <Txt s={21} w="heavy" style={{ marginTop: 14 }}>Delete {del?.name}?</Txt>
        <Txt s={13.5} c={p.ink2} style={{ marginTop: 8, lineHeight: 19 }}>
          The folder{del?.children.length ? ` and the ${del.children.length} folders inside it go` : ' goes'}. The {del?.all.length} people in it stay in your contacts. Shared accounts are not changed.
        </Txt>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Primary title="Cancel" kind="soft" onPress={() => setDel(null)} style={{ flex: 1 }} />
          <Primary title="Delete" kind="danger" style={{ flex: 1 }} onPress={async () => { const d = del!; setDel(null); try { await deleteLabel(d.path); thud(); show({ text: `Deleted ${d.name}.` }); onDeleted?.(); } catch (e) { show({ text: errText(e) }); } }} />
        </View>
      </CDialog>
    </>
  );
  return { open: setM, ui };
}

/* ---------- Folders tab ---------- */

export function FoldersTab({ navigation }: any) {
  const p = usePal();
  const { tree, flat, contacts, labels, main } = useBook();
  const w = useTileW();
  const [grid, setGrid] = useState(true);
  const [sort, setSort] = useState<'people' | 'az'>('people');
  const [sortMenu, setSortMenu] = useState(false);
  const [q, setQ] = useState<string | null>(null);
  const [make, setMake] = useState(false);
  const { show } = useToast();
  const menu = useFolderMenu(show);
  const none = useMemo(() => contacts.filter((c) => labels(c).length === 0 && (!main || c.mine)).length, [contacts]);
  const shown = useMemo(() => {
    const base = q?.trim() ? flat.filter((n) => n.path.toLowerCase().includes(q.trim().toLowerCase())) : tree;
    return [...base].sort((a, b) => (sort === 'az' ? a.name.localeCompare(b.name) : b.all.length - a.all.length));
  }, [tree, flat, q, sort]);
  const go = (n: FolderNode) => navigation.navigate('ContactFolder', { path: n.path });

  return (
    <CScreen>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <BigTitle title="Folders" sub={`${flat.length} folders · ${none} in no folder`}
          right={<>
            <Btn Icon={q === null ? Search : X} label={q === null ? 'Search folders' : 'Close search'} onPress={() => setQ(q === null ? '' : null)} />
            <Btn Icon={Plus} label="New folder" solid onPress={() => setMake(true)} />
          </>} />
        {q !== null ? <View style={{ paddingHorizontal: 16, marginBottom: 12 }}><SearchBar value={q} onChange={setQ} placeholder="Find a folder" autoFocus /></View> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', backgroundColor: p.surface, borderRadius: 13, padding: 3 }}>
            {([[true, LayoutGrid, 'Grid'], [false, List, 'List']] as const).map(([g, I, l]) => (
              <Pressable key={l} accessibilityLabel={l} accessibilityState={{ selected: grid === g }} onPress={() => { tap(); setGrid(g); }}
                style={{ width: 38, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: grid === g ? p.s2 : 'transparent' }}>
                <I size={17} color={grid === g ? p.ink : p.ink3} strokeWidth={2.3} />
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => { tap(); setSortMenu(true); }} style={{ height: 38, borderRadius: 13, backgroundColor: p.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt s={13} w="bold">{sort === 'people' ? 'Most people' : 'A to Z'}</Txt><ChevronDown size={15} color={p.ink2} />
          </Pressable>
        </View>

        {grid ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: 16 }}>
            {shown.map((n) => (
              <FolderTile key={n.path} path={n.path} name={q ? n.path.replace(/ \/ /g, ' › ') : n.name} count={n.all.length} w={w}
                sub={n.children.length ? folderSub(n) : n.children.length === 0 && n.direct[0] ? n.direct.slice(0, 2).map((c) => c.name.split(' ')[0]).join(', ') : 'Empty'}
                onPress={() => go(n)} onLongPress={() => menu.open(n)} />
            ))}
          </View>
        ) : (
          <Card style={{ marginHorizontal: 16 }}>
            {shown.map((n, i) => (
              <Pressable key={n.path} onPress={() => { tap(); go(n); }} onLongPress={() => menu.open(n)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: p.line, backgroundColor: pressed ? p.press : 'transparent' })}>
                <MiniFolder path={n.path} size={38} />
                <View style={{ flex: 1 }}>
                  <Txt s={15} w="bold" lines={1}>{q ? n.path.replace(/ \/ /g, ' › ') : n.name}</Txt>
                  <Txt s={12} c={p.ink3}>{n.all.length} people · {folderSub(n)}</Txt>
                </View>
                <ChevronRight size={18} color={p.ink3} />
              </Pressable>
            ))}
          </Card>
        )}
        {shown.length === 0 && <Txt s={14} c={p.ink3} style={{ textAlign: 'center', padding: 24 }}>{q ? 'No folder matches' : 'No folders yet. Tap + to make one.'}</Txt>}

        {none > 0 && q === null && (
          <Pressable onPress={() => { tap(); navigation.navigate('SortFolders'); }}>
            <Card style={{ marginHorizontal: 16, marginTop: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: p.s2, alignItems: 'center', justifyContent: 'center' }}><FolderPlus size={19} color={p.ink} /></View>
              <View style={{ flex: 1 }}>
                <Txt s={15} w="heavy">{none} {none === 1 ? "person" : "people"} in no folder</Txt>
                <Txt s={12} c={p.ink3}>Sort them one by one, quickly</Txt>
              </View>
              <Txt s={14} w="heavy" c={p.accent}>Sort</Txt>
            </Card>
          </Pressable>
        )}
      </ScrollView>
      {menu.ui}
      <MenuSheet open={sortMenu} onClose={() => setSortMenu(false)} title="Sort folders" items={[
        { Icon: LayoutGrid, label: 'Most people', onPress: () => setSort('people') },
        { Icon: List, label: 'A to Z', onPress: () => setSort('az') },
      ]} />
      <FolderSheet open={make} onClose={() => setMake(false)} onDone={(path) => { setMake(false); thud(); navigation.navigate('ContactFolder', { path }); }} />
    </CScreen>
  );
}

/* ---------- One folder ---------- */

export function FolderScreen({ navigation, route }: any) {
  const p = usePal();
  const st = useFolderStyle();
  const { width } = useWindowDimensions();
  const { tree, labels, main } = useBook();
  const path: string = route.params?.path ?? '';
  const n = findFolder(tree, path);
  const w = useTileW();
  const { show } = useToast();
  const menu = useFolderMenu(show, () => navigation.goBack());
  const [add, setAdd] = useState(false);
  const [person, setPerson] = useState<Contact | null>(null);
  const [inside, setInside] = useState(false);
  const look = st.of(path);
  const parts = path.split(' / ');
  if (!n) {
    return (
      <CScreen>
        <View style={{ height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' }}><Btn Icon={ArrowLeft} label="Back" onPress={() => navigation.goBack()} /></View>
        <Txt s={15} c={p.ink2} style={{ textAlign: 'center', padding: 30 }}>This folder is gone.</Txt>
      </CScreen>
    );
  }
  const addPeople = async (list: Contact[]) => {
    setAdd(false);
    try { const r = await setLabel(list, n.path, true); thud(); show({ text: `Added ${r.done} to ${n.name}.${r.skipped ? ` ${r.skipped} shared skipped.` : ''}` }); } catch (e) { show({ text: errText(e) }); }
  };
  const W = Math.min(width, 560) - 32;
  return (
    <CScreen>
      <View style={{ height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn Icon={ArrowLeft} label="Back" onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }} />
        <Btn Icon={UserPlus} label="Add people" onPress={() => (main || isSample ? setAdd(true) : show({ text: 'Pick your Google account first (Contacts › ⋮).' }))} />
        <Btn Icon={EllipsisVertical} label="Folder options" onPress={() => menu.open(n)} />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
          <FolderArt path={n.path} w={W} h={Math.round(W * 0.5)}>
            <View style={{ flex: 1, padding: 18, justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <look.Icon size={24} color="rgba(255,255,255,0.95)" strokeWidth={2.4} />
                <Txt s={30} w="black" c="#fff" style={{ letterSpacing: -1 }}>{n.all.length}</Txt>
              </View>
              <View>
                {parts.length > 1 ? <Txt s={13} w="bold" c="rgba(255,255,255,0.88)" lines={1}>{parts.slice(0, -1).join(' › ')} ›</Txt> : null}
                <Txt s={28} w="black" c="#fff" lines={1} style={{ letterSpacing: -0.8 }}>{n.name}</Txt>
              </View>
            </View>
          </FolderArt>
        </View>

        <Section title={n.children.length ? `Folders inside · ${n.children.length}` : 'Folders inside'} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: 16 }}>
          {n.children.map((ch) => (
            <FolderTile key={ch.path} path={ch.path} name={ch.name} count={ch.all.length} w={w} sub={ch.children.length ? folderSub(ch) : ch.direct.slice(0, 2).map((c) => c.name.split(' ')[0]).join(', ') || 'Empty'}
              onPress={() => navigation.push('ContactFolder', { path: ch.path })} onLongPress={() => menu.open(ch)} />
          ))}
          <Pressable onPress={() => { tap(); setInside(true); }} accessibilityLabel={`New folder inside ${n.name}`}
            style={{ width: w, height: Math.round(w * 0.94), borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: p.line, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Plus size={22} color={p.ink2} /><Txt s={12} w="bold" c={p.ink2}>New folder</Txt>
          </Pressable>
        </View>

        <Section title={`People · ${n.all.length}`} />
        <Card style={{ marginHorizontal: 16 }}>
          {n.all.map((c, i) => {
            const phone = c.phones[0]?.number;
            const here = labels(c).find((l) => l.toLowerCase() === n.path.toLowerCase() || l.toLowerCase().startsWith(n.path.toLowerCase() + ' / '));
            return (
              <SwipeRow key={c.id} disabled={!phone} onRight={phone ? () => placeCall(phone) : undefined} onLeft={phone ? () => textNumber(phone) : undefined}>
                <Pressable onPress={() => { if (justSwiped()) return; tap(); navigation.navigate('Contact', { id: c.id }); }} onLongPress={() => { tap(); setPerson(c); }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 62, backgroundColor: pressed ? p.press : p.surface, borderTopWidth: i ? 1 : 0, borderTopColor: p.line })}>
                  <Face c={c} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt s={15} w="bold" lines={1}>{c.name || phone}</Txt>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      {here && here.toLowerCase() !== n.path.toLowerCase() ? <FolderDot path={here} /> : null}
                      <Txt s={12.5} c={p.ink3} lines={1} style={{ flexShrink: 1 }}>{here && here.toLowerCase() !== n.path.toLowerCase()
                        ? [here.split(' / ').pop(), c.job || c.relation].filter(Boolean).join(' · ')
                        : subLine(c)}</Txt>
                    </View>
                  </View>
                </Pressable>
              </SwipeRow>
            );
          })}
          {n.all.length === 0 && (
            <View style={{ padding: 18, alignItems: 'center' }}>
              <Txt s={14} c={p.ink3}>No one here yet</Txt>
              <Primary title="Add people" Icon={UserPlus} kind="soft" onPress={() => setAdd(true)} style={{ marginTop: 12 }} />
            </View>
          )}
        </Card>
        {n.all.length ? <Txt s={12} c={p.ink3} style={{ textAlign: 'center', paddingTop: 14 }}>Swipe right to call · left to message · hold for more</Txt> : null}
      </ScrollView>
      {menu.ui}
      <FolderSheet open={inside} parent={n.path} onClose={() => setInside(false)} onDone={(pth) => { setInside(false); thud(); navigation.push('ContactFolder', { path: pth }); }} />
      <PickPeopleSheet open={add} title={`Add to ${n.name}`} exclude={new Set(n.all.map((c) => c.id))} onClose={() => setAdd(false)} onDone={addPeople} />
      <MenuSheet open={!!person} onClose={() => setPerson(null)} title={person?.name ?? ''} items={[
        { Icon: Phone, label: 'Call', onPress: () => person?.phones[0] && placeCall(person.phones[0].number), hide: !person?.phones[0] },
        {
          Icon: UserMinus, label: `Remove from ${n.name}`, sub: 'Stays in your contacts', danger: true, hide: !!main && !person?.mine,
          onPress: async () => {
            const c = person!;
            try {
              for (const l of labels(c).filter((l) => l.toLowerCase() === n.path.toLowerCase() || l.toLowerCase().startsWith(n.path.toLowerCase() + ' / '))) await setLabel([c], l, false);
              thud(); show({ text: `Removed ${c.name} from ${n.name}.` });
            } catch (e) { show({ text: errText(e) }); }
          },
        },
      ]} />
    </CScreen>
  );
}

/* ---------- Sort people with no folder, one by one ---------- */

export function SortFoldersScreen({ navigation }: any) {
  const p = usePal();
  const { contacts, labels, flat, main } = useBook();
  const [queue] = useState(() => contacts.filter((c) => labels(c).length === 0 && (!main || c.mine)).map((c) => c.id));
  const [i, setI] = useState(0);
  const [done, setDone] = useState(0);
  const [make, setMake] = useState(false);
  const [busy, setBusy] = useState(false);
  const c = contacts.find((x) => x.id === queue[i]);
  const total = queue.length;
  const sug = c ? suggestFor(c.company, flat) : undefined;
  const opts = useMemo(() => {
    const top = [...flat].sort((a, b) => b.all.length - a.all.length).map((n) => n.path);
    return [...new Set([...(sug ? [sug.path] : []), ...top])];
  }, [flat, sug?.path]);
  const next = () => setI((k) => k + 1);
  const put = async (path: string) => {
    if (!c) return;
    setBusy(true);
    try { await setLabel([c], path, true); thud(); setDone((d) => d + 1); next(); } catch (e: any) { /* keep the person on screen */ } finally { setBusy(false); }
  };
  return (
    <CScreen edges={['top', 'bottom']}>
      <View style={{ height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Btn Icon={X} label="Close" onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }}>
          <Txt s={18} w="heavy">Sort into folders</Txt>
          <Txt s={12} c={p.ink3}>{c ? `${i + 1} of ${total}` : `${done} sorted`}</Txt>
        </View>
      </View>
      <View style={{ height: 4, marginHorizontal: 16, borderRadius: 2, backgroundColor: p.s2 }}>
        <View style={{ height: 4, borderRadius: 2, width: `${total ? (Math.min(i, total) / total) * 100 : 100}%`, backgroundColor: p.accent }} />
      </View>
      {c ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
          <Card style={{ padding: 22, alignItems: 'center', marginTop: 8 }}>
            <Face c={c} size={84} />
            <Txt s={24} w="heavy" style={{ marginTop: 12, textAlign: 'center', letterSpacing: -0.5 }}>{c.name || c.phones[0]?.number}</Txt>
            <Txt s={14} c={p.ink2} style={{ marginTop: 4, textAlign: 'center' }}>{subLine(c)}</Txt>
          </Card>
          <Section title="Put in" style={{ paddingHorizontal: 6 }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {opts.map((o) => (
              <Pill key={o} label={o.replace(/ \/ /g, ' › ') + (sug?.path === o && sug.isNew ? ' (new)' : '')} onPress={() => !busy && put(o)} left={<MiniFolder path={o} size={18} />}
                style={{ height: 40, borderRadius: 20, ...(sug?.path === o ? { borderWidth: 2, borderColor: p.accent } : {}) }} />
            ))}
            <Pill label="New folder" onPress={() => setMake(true)} left={<Plus size={15} color={p.accent} strokeWidth={2.6} />} style={{ height: 40, borderRadius: 20 }} />
          </View>
          <Primary title="Skip" Icon={SkipForward} kind="soft" onPress={next} style={{ marginTop: 20 }} />
        </ScrollView>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Txt s={22} w="heavy">All done</Txt>
          <Txt s={14} c={p.ink2} style={{ marginTop: 6 }}>{done} people sorted into folders.</Txt>
          <Primary title="Back to folders" onPress={() => navigation.goBack()} style={{ marginTop: 20, alignSelf: 'stretch' }} />
        </View>
      )}
      <FolderSheet open={make} onClose={() => setMake(false)} keepEmpty onDone={(path) => { setMake(false); put(path); }} />
    </CScreen>
  );
}
