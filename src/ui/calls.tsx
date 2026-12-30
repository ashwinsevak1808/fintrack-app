import React, { useEffect, useRef } from 'react';
import { AppState, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart3, Bluetooth, ChevronRight, Clock, Grip, MessageCircle, MessageSquareText, MicOff, NotebookPen, Pause, Phone, PhoneForwarded, Volume2 } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { NavigationContainerRef } from '@react-navigation/native';
import { F } from '../theme';
import { useStore } from '../store';
import { digits, keysOf, phoneAppState, reload, setCallerInfo, takeCallNotes, takePending, useContacts } from '../lib/contacts';

export const sameName = (a?: string, b?: string) => {
  const x = (a ?? '').trim().toLowerCase(), y = (b ?? '').trim().toLowerCase();
  return x.length >= 3 && y.length >= 3 && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' '));
};

// Folder → call screen colours. Family warm, Company blue, Needs green, others violet.
export const toneOf = (folderIds: string[]) =>
  folderIds.includes('family') ? 'warm' : folderIds.includes('company') ? 'blue' : folderIds.includes('needs') ? 'green' : 'violet';

// Keeps the small file the call screen reads (relation, designation, folders per number) up to date.
// It stays in FinTrack's private folder on the phone.
export function CallerInfoSync() {
  const s = useStore();
  const { contacts } = useContacts();
  useEffect(() => {
    if (!s.ready || !phoneAppState().isDefault) return;
    const t = setTimeout(() => {
      const folders = s.folders ?? [];
      const people = s.people ?? {};
      const byNumber: Record<string, { name: string; folders: string[]; relation?: string; role?: string; note?: string; tone: string }> = {};
      for (const c of contacts) {
        const metas = [people[c.lookup], ...keysOf(c).map((k) => people[k])].filter(Boolean);
        const ids = new Set<string>();
        metas.forEach((m) => m!.folders.forEach((f) => ids.add(f)));
        const inFolders = folders.filter((f) => ids.has(f.id));
        const relation = metas.map((m) => m!.relation).find(Boolean);
        const role = metas.map((m) => m!.role).find(Boolean);
        const note = metas.map((m) => m!.note).find(Boolean);
        if (!inFolders.length && !relation && !role) continue;
        const entry = { name: c.name, folders: inFolders.map((f) => f.name), relation, role, note, tone: toneOf(inFolders.map((f) => f.id)) };
        for (const p of c.phones) { const d = digits(p.number); if (d) byNumber[d] = entry; }
      }
      setCallerInfo({ byNumber, at: Date.now() });
    }, 1200);
    return () => clearTimeout(t);
  }, [s.ready, contacts, s.folders, s.people]);
  return null;
}

const noteDay = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// After a call (notes typed on the call-ended screen, Add call) or a dial link from another app.
export function PendingOpen({ nav }: { nav: React.RefObject<NavigationContainerRef<any> | null> }) {
  const s = useStore();
  const { contacts } = useContacts();
  const latest = useRef({ s, contacts });
  latest.current = { s, contacts };
  useEffect(() => {
    const go = () => {
      const { s: st, contacts: cs } = latest.current;
      for (const n of takeCallNotes()) {
        const d = digits(n.number);
        const c = cs.find((x) => x.phones.some((p) => digits(p.number) === d));
        const key = c?.lookup ?? 'tel:' + d;
        const old = (st.people ?? {})[key]?.note ?? (c ? keysOf(c).map((k) => st.people?.[k]?.note).find(Boolean) : undefined);
        st.setPersonNote(key, [`${noteDay(n.at)}: ${n.text}`, old].filter(Boolean).join('\n'));
      }
      const p = takePending();
      if (!p) return;
      let tries = 0;
      const open = () => {
        const n = nav.current;
        if (!n?.isReady()) { if (tries++ < 20) setTimeout(open, 250); return; }
        if (p.screen === 'Dialer') n.navigate('Dialer', { number: p.number });
        else if (p.screen === 'Contact') { reload(); n.navigate('Contact', { number: p.number }); }
      };
      open();
    };
    if (latest.current.s.ready) go();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') go(); });
    return () => sub.remove();
  }, [s.ready]);
  return null;
}

/* ---------- Preview of the phone's call screen (drawn natively on the phone) ---------- */

export type PreviewState = 'incoming' | 'calling' | 'active' | 'ended';
const W = (a: number) => `rgba(255,255,255,${a})`;
const GLASS = { backgroundColor: 'rgba(12,4,24,0.34)', borderWidth: 1, borderColor: W(0.12) };
const INK = '#2A0B3D';

function Glass({ Icon, label, on, size = 56 }: { Icon: LucideIcon; label: string; on?: boolean; size?: number }) {
  return (
    <View style={{ alignItems: 'center', gap: 7, flex: 1 }}>
      <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, on ? { backgroundColor: '#fff' } : GLASS]}>
        <Icon size={size * 0.4} color={on ? INK : '#fff'} strokeWidth={2.4} fill={Icon === Phone || Icon === MessageSquareText || Icon === Volume2 || Icon === Pause ? (on ? INK : '#fff') : 'none'} />
      </View>
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: W(0.85) }}>{label}</Text>
    </View>
  );
}
const End = ({ size = 64 }: { size?: number }) => (
  <View style={{ alignSelf: 'center', width: size, height: size, borderRadius: size / 2, backgroundColor: '#FF453A', alignItems: 'center', justifyContent: 'center' }}>
    <Phone size={size * 0.4} color="#fff" fill="#fff" strokeWidth={1.5} style={{ transform: [{ rotate: '135deg' }] }} />
  </View>
);
function Chip({ Icon, strong, rest }: { Icon: LucideIcon; strong: string; rest: string }) {
  return (
    <View style={[{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, paddingLeft: 11, paddingRight: 8, borderRadius: 17 }, GLASS]}>
      <Icon size={14} color={W(0.9)} strokeWidth={2.4} />
      <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: '#fff' }}>{strong}</Text>
      <Text style={{ fontFamily: F.semi, fontSize: 12, color: W(0.72) }}>{rest}</Text>
      <ChevronRight size={14} color={W(0.55)} strokeWidth={2.4} />
    </View>
  );
}

export function CallPreview({ state, height = 620 }: { state: PreviewState; height?: number }) {
  const small = state === 'active';
  const status = { incoming: ['Incoming call', '#4ADE80'], calling: ['Calling…', '#FBBF24'], active: ['04:12', '#4ADE80'], ended: ['Call ended', '#30D158'] }[state];
  const glow = (c: string, x: number, y: number, r: number) => (
    <View style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: c, opacity: 0.85 }} />
  );
  return (
    <View style={{ height, borderRadius: 30, overflow: 'hidden', backgroundColor: '#3B0A2A' }}>
      {glow('#FF7A45', 30, 40, 190)}{glow('#E8366F', 280, 220, 180)}{glow('#7B2CBF', 40, 420, 170)}
      <LinearGradient colors={['rgba(59,10,42,0.35)', 'rgba(20,4,30,0.55)', 'rgba(0,0,0,0.82)']} locations={[0, 0.5, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      {state !== 'ended' && <Text style={{ position: 'absolute', top: small ? 54 : 74, left: 0, right: 0, textAlign: 'center', fontFamily: F.bold, fontSize: small ? 120 : 160, color: W(0.16), letterSpacing: -8 }}>RM</Text>}
      <View style={{ flex: 1, padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, paddingHorizontal: 12, borderRadius: 15 }, GLASS]}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: status[1] }} />
            <Text style={{ fontFamily: F.bold, fontSize: 12, color: '#fff' }}>{status[0]}</Text>
          </View>
          <Text style={[{ fontFamily: F.semi, fontSize: 11.5, color: W(0.85), height: 30, lineHeight: 30, paddingHorizontal: 11, borderRadius: 15, overflow: 'hidden' }, GLASS]}>Jio · SIM 1</Text>
        </View>
        {state === 'ended' ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 28 }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: W(0.92), alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, fontSize: 16, color: '#C2185B' }}>RM</Text></View>
              <View><Text style={{ fontFamily: F.bold, fontSize: 18, color: '#fff' }}>Rohan Mehta</Text><Text style={{ fontFamily: F.semi, fontSize: 12, color: W(0.75) }}>Brother-in-law · Senior Manager</Text></View>
            </View>
            <Text style={{ fontFamily: F.bold, fontSize: 76, color: '#fff', letterSpacing: -3, marginTop: 22 }}>4:12</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: W(0.8) }}>talked · today, 9:37 pm</Text>
            <View style={{ marginTop: 14 }}><Chip Icon={BarChart3} strong="7th call" rest="this month" /></View>
            <View style={{ flex: 1 }} />
            <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 9, height: 50, paddingLeft: 14, paddingRight: 7, borderRadius: 16 }, GLASS]}>
              <NotebookPen size={17} color={W(0.75)} strokeWidth={2.2} />
              <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13, color: W(0.6) }}>What did you talk about?</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: INK, backgroundColor: W(0.92), paddingHorizontal: 12, paddingVertical: 9, borderRadius: 11, overflow: 'hidden' }}>Save</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {([[Phone, 'Call back', '#30D158'], [MessageSquareText, 'Message', '#3B82F6'], [MessageCircle, 'WhatsApp', '#25D366']] as const).map(([I, l, c]) => (
                <View key={l} style={[{ flex: 1, padding: 12, borderRadius: 18, gap: 12 }, GLASS]}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}><I size={16} color="#fff" strokeWidth={2.4} /></View>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: 12, color: '#fff' }}>{l}</Text>
                </View>
              ))}
            </View>
            <View style={{ height: 46, borderRadius: 16, backgroundColor: W(0.16), alignItems: 'center', justifyContent: 'center', marginTop: 10 }}><Text style={{ fontFamily: F.bold, fontSize: 14, color: '#fff' }}>Done</Text></View>
          </>
        ) : (
          <>
            <View style={{ flex: 1 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 8, backgroundColor: W(0.92) }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#F97316' }} /><Text style={{ fontFamily: F.bold, fontSize: 11.5, color: '#111' }}>Brother-in-law</Text>
              </View>
              <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: W(0.75) }}>Family</Text>
            </View>
            <Text style={{ fontFamily: F.bold, fontSize: small ? 34 : 42, lineHeight: small ? 34 : 42, color: '#fff', letterSpacing: -1.5, marginTop: 10 }}>Rohan{'\n'}Mehta</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: W(0.82), marginTop: 8 }}>Senior Manager · Infosys</Text>
            {!small && <View style={{ gap: 7, marginTop: 14 }}><Chip Icon={Clock} strong="Last call" rest="yesterday, 8:40 pm" /><Chip Icon={BarChart3} strong="6 calls" rest="this month" /></View>}
            {state === 'incoming' && (
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 20, paddingHorizontal: 4 }}>
                <View style={{ alignItems: 'center', gap: 8 }}><End size={64} /><Text style={{ fontFamily: F.semi, fontSize: 11.5, color: '#fff' }}>Decline</Text></View>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <View style={[{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, GLASS]}><MessageSquareText size={19} color="#fff" strokeWidth={2.4} /></View>
                  <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: '#fff' }}>Message</Text>
                </View>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#30D158', alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: 'rgba(48,209,88,0.3)' }}><Phone size={26} color="#fff" fill="#fff" strokeWidth={1.5} /></View>
                  <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: '#fff' }}>Answer</Text>
                </View>
              </View>
            )}
            {state === 'calling' && (
              <View style={{ gap: 18, marginTop: 22 }}>
                <View style={{ flexDirection: 'row' }}><Glass Icon={Volume2} label="Speaker" /><Glass Icon={MicOff} label="Mute" /><Glass Icon={Grip} label="Keypad" /></View>
                <End />
              </View>
            )}
            {state === 'active' && (
              <View style={{ gap: 16, marginTop: 18 }}>
                <View style={[{ borderRadius: 26, paddingVertical: 14, gap: 14 }, GLASS]}>
                  <View style={{ flexDirection: 'row' }}><Glass Icon={MicOff} label="Mute" size={52} /><Glass Icon={Grip} label="Keypad" size={52} /><Glass Icon={Volume2} label="Speaker" size={52} on /></View>
                  <View style={{ flexDirection: 'row' }}><Glass Icon={Pause} label="Hold" size={52} /><Glass Icon={PhoneForwarded} label="Add call" size={52} /><Glass Icon={Bluetooth} label="Bluetooth" size={52} /></View>
                </View>
                <End size={62} />
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}
