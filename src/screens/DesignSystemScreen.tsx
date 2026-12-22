import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowDownLeft, ArrowLeftRight, Bell, CalendarDays, CreditCard, FileText, Fingerprint, Hash, Landmark, Minus, Pencil, Plus, Receipt, ScanLine, Search,
  ShoppingBag, SlidersHorizontal, Tag, Trash2, Wallet,
} from 'lucide-react-native';
import { C, F, NAVY, card, float } from '../theme';
import { BankMark, Glow, Logo, LogoKind, NetworkMark, Wordmark } from '../ui/brand';
import { AppBar, BackBtn, ConfirmSheet, DateSheet, DetailRow, Option, PinUnderline, SelectField, SelectSheet, SliverScreen, Snackbar, SwipeRow } from '../ui/ds';
import {
  Amt, Bar, BigMoney, Button, Card, Spring, Chip, Divider, DropPill, Empty, Field, FilterBtn, IconBtn, IconCircle, Pill, Ring, Section, Sheet, SplitBar, T, UnderlineTabs,
} from '../ui/kit';
import { CardFace } from '../ui/parts';
import { BankCard } from '../types';

const Sub = ({ children }: { children: React.ReactNode }) => <T v="caption" style={{ marginTop: -6, marginBottom: 12 }}>{children}</T>;
const Tag2 = ({ children }: { children: string }) => <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: C.ink3, marginTop: 6, textAlign: 'center' }}>{children}</Text>;

const DEMO_CARDS: BankCard[] = [
  { id: 'd1', bank: 'HDFC Bank', kind: 'Credit', network: 'Mastercard', last4: '4821', expiry: '08/29', holder: '', theme: 'navy' },
  { id: 'd2', bank: 'ICICI Bank', kind: 'Debit', network: 'Visa', last4: '1190', expiry: '11/28', holder: '', theme: 'black' },
  { id: 'd3', bank: 'SBI', kind: 'Debit', network: 'RuPay', last4: '7734', expiry: '02/30', holder: '', theme: 'silver' },
];
const BANK_NAMES = ['SBI', 'ICICI Bank', 'HDFC Bank', 'Axis Bank', 'Kotak', 'Yes Bank', 'Paytm', 'Cash', 'Union Credit'];

export function DesignSystemScreen({ navigation }: any) {
  const [logo, setLogo] = useState<LogoKind>('stack');
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  const [chip, setChip] = useState('upi');
  const [sel, setSel] = useState<string>('icici');
  const [selOpen, setSelOpen] = useState(false);
  const [dob, setDob] = useState('1996-08-14');
  const [dobOpen, setDobOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [detail, setDetail] = useState(false);
  const [rows, setRows] = useState(['Groceries', 'Electricity bill', 'Dinner with family', 'Petrol']);
  const [snack, setSnack] = useState<{ text: string; undo?: () => void } | null>(null);
  const bankOpts: Option[] = BANK_NAMES.map((n) => ({ value: n.toLowerCase().split(' ')[0], label: n, sub: n === 'Cash' ? 'Cash in hand' : 'Savings account', mark: <BankMark name={n} size={40} /> }));
  const selLabel = bankOpts.find((o) => o.value === sel)?.label;
  const fmtDob = (iso: string) => `${iso.slice(8, 10)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;

  return (
    <View style={{ flex: 1 }}>
      <SliverScreen collapsedTitle="Design system"
        collapsedRight={<Logo kind={logo} size={28} />}
        top={
          <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <BackBtn dark onPress={() => navigation.goBack()} />
            <View style={{ flex: 1 }} />
            <DropPill dark label="Dec 2026" Icon={CalendarDays} onPress={() => {}} />
          </View>
        }
        hero={
          <View style={{ paddingTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Logo kind={logo} size={48} />
              <View>
                <Wordmark dark size={22} />
                <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.65)', marginTop: 1 }}>Design system · v1</Text>
              </View>
            </View>
            <Text style={{ fontFamily: F.med, fontSize: 13, color: 'rgba(255,255,255,0.72)', marginTop: 16, lineHeight: 19 }}>
              Every reusable piece of the app on one page. This header is the dashboard pattern: joined to the main card, edge to edge. Scroll to see it collapse.
            </Text>
            <View style={{ flexDirection: 'row', marginTop: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 10 }}>
              {[['Accent', '1 navy'], ['Radius', '20 / 14'], ['Grid', '4 pt']].map(([l, v], i) => (
                <View key={l} style={{ flex: 1, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.1)' }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{l}</Text>
                  <Text style={{ fontFamily: F.bold, fontSize: 14, color: '#fff', marginTop: 2 }}>{v}</Text>
                </View>
              ))}
            </View>
          </View>
        }>
        <View style={{ paddingHorizontal: 20 }}>

          {/* 1. Logo */}
          <Section title="1 · Logo" />
          <Sub>Three marks. Tap one to try it across this page. Same navy square, white and light-blue strokes.</Sub>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {(['stack', 'rupee', 'rise'] as LogoKind[]).map((k, i) => (
              <Spring2 key={k} on={logo === k} onPress={() => setLogo(k)}>
                <Logo kind={k} size={64} />
                <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.ink, marginTop: 10 }}>{['A · Stack', 'B · Rupee', 'C · Rise'][i]}</Text>
                <T v="caption">{['F from rising bars', 'Bold ₹ stroke', 'Ring and arrow'][i]}</T>
              </Spring2>
            ))}
          </View>
          <View style={[card, { marginTop: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }]}>
            {[56, 40, 28, 20].map((sz) => <View key={sz} style={{ alignItems: 'center' }}><Logo kind={logo} size={sz} /><Tag2>{`${sz}`}</Tag2></View>)}
            <View style={{ alignItems: 'center' }}><Logo kind={logo} size={40} flat /><Tag2>flat</Tag2></View>
          </View>
          <View style={[card, { marginTop: 12, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
            <Logo kind={logo} size={36} /><Wordmark size={22} />
            <View style={{ flex: 1 }} />
            <View style={{ backgroundColor: NAVY[800], borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Logo kind={logo} size={24} /><Wordmark size={15} dark />
            </View>
          </View>

          {/* Splash */}
          <Section title="Splash screen" />
          <Sub>Shown while the app opens: deep navy, glow in the corner, the mark and name in the middle.</Sub>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, height: 300, borderRadius: 24, overflow: 'hidden', borderWidth: 4, borderColor: '#0B0F22' }}>
              <LinearGradient colors={[NAVY[700], NAVY[900]]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Glow size={280} color="#8FA4FF" opacity={0.4} top={-120} right={-120} />
                <Logo kind={logo} size={72} />
                <View style={{ marginTop: 14 }}><Wordmark dark size={22} /></View>
                <Text style={{ position: 'absolute', bottom: 22, fontFamily: F.semi, fontSize: 11, color: 'rgba(255,255,255,0.55)' }}>Your money, planned</Text>
              </LinearGradient>
            </View>
            <View style={{ flex: 1, height: 300, borderRadius: 24, overflow: 'hidden', borderWidth: 4, borderColor: '#0B0F22', backgroundColor: C.bg }}>
              <Glow size={280} opacity={0.3} top={-120} right={-120} />
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Logo kind={logo} size={72} />
                <View style={{ marginTop: 14 }}><Wordmark size={22} /></View>
              </View>
              <Text style={{ position: 'absolute', bottom: 22, alignSelf: 'center', fontFamily: F.semi, fontSize: 11, color: C.ink3 }}>Light version</Text>
            </View>
          </View>

          {/* 2. Colour */}
          <Section title="2 · Colour" />
          <Sub>Navy is the only accent. Green only for money in, red only for over budget, owed or delete.</Sub>
          <Card pad={12}>
            <T v="caption" style={{ marginBottom: 8 }}>Navy scale · 800 is the brand colour</T>
            <View style={{ flexDirection: 'row', borderRadius: 12, overflow: 'hidden' }}>
              {(Object.keys(NAVY) as unknown as (keyof typeof NAVY)[]).map((k) => (
                <View key={k} style={{ flex: 1, height: 56, backgroundColor: NAVY[k], justifyContent: 'flex-end', padding: 4 }}>
                  <Text style={{ fontFamily: F.bold, fontSize: 9, color: +k >= 500 ? '#fff' : C.ink }}>{k}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              {[['Ink', C.ink], ['Ink 2', C.ink2], ['Ink 3', C.ink3], ['Line', C.line], ['Page', C.bg], ['Card', '#fff']].map(([n, c]) => (
                <View key={n} style={{ width: '30.5%' }}>
                  <View style={{ height: 36, borderRadius: 10, backgroundColor: c, borderWidth: 1, borderColor: C.border }} />
                  <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.ink, marginTop: 4 }}>{n}</Text>
                  <Text style={{ fontFamily: F.med, fontSize: 10, color: C.ink3 }}>{c}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {[['Money in', C.up, C.upBg], ['Over / delete', C.down, C.downBg], ['Heads up', C.warn, C.warnBg]].map(([n, c, bg]) => (
                <View key={n} style={{ flex: 1, borderRadius: 12, backgroundColor: bg, padding: 10 }}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: c }} />
                  <Text style={{ fontFamily: F.bold, fontSize: 12, color: c, marginTop: 6 }}>{n}</Text>
                </View>
              ))}
            </View>
          </Card>

          {/* 3. Type */}
          <Section title="3 · Type" />
          <Sub>Geist, upright only. Titles semibold or bold. The ₹ sign is always the same size as the number.</Sub>
          <Card>
            <BigMoney value={119670} size={34} />
            <Tag2b>Display amount · 34 bold</Tag2b>
            <T v="h1" style={{ marginTop: 12 }}>Heading one · 24</T>
            <T v="h2" style={{ marginTop: 6 }}>Heading two · 17</T>
            <T v="title" style={{ marginTop: 6 }}>Title · 14.5 semibold</T>
            <T v="body" style={{ marginTop: 6 }}>Body text · 14 medium, for sentences.</T>
            <T v="caption" style={{ marginTop: 6 }}>Caption · 12, for dates and helper text</T>
            <T v="over" style={{ marginTop: 6 }}>Overline · 11 caps</T>
            <Divider />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
              <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>₹2,400</Amt>
              <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.up }}>+₹1,07,795</Amt>
              <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.down }}>−₹3,808</Amt>
              <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>₹ ••••</Amt>
            </View>
            <Tag2b>List amounts · spent, received, over, hidden</Tag2b>
          </Card>

          {/* 4. Space, radius, elevation */}
          <Section title="4 · Space, corners, depth" />
          <Sub>4 pt grid. Cards 20, inner tiles 14, icon boxes 12, chips full round. One flat card level; only floating things cast a shadow.</Sub>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={[card, { flex: 1, height: 90, alignItems: 'center', justifyContent: 'center' }]}><T v="title">Card</T><T v="caption">radius 20 · border</T></View>
            <View style={[{ flex: 1, height: 90, borderRadius: 14, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }]}><T v="title">Tile</T><T v="caption">radius 14</T></View>
            <View style={[{ flex: 1, height: 90, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }, float]}><T v="title">Floating</T><T v="caption">sheets, deck</T></View>
          </View>
          <View style={[card, { marginTop: 12, padding: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 14 }]}>
            {[4, 8, 12, 16, 20, 28].map((n) => (
              <View key={n} style={{ alignItems: 'center' }}>
                <View style={{ width: n, height: n, backgroundColor: NAVY[300], borderRadius: 2 }} />
                <Tag2>{String(n)}</Tag2>
              </View>
            ))}
            <T v="caption" style={{ flex: 1, textAlign: 'right' }}>Screen sides 20 · card padding 16 · between cards 12</T>
          </View>

          {/* 5. Buttons */}
          <Section title="5 · Buttons" />
          <Sub>48 for the main action, 40 everywhere else, 32 inside rows. Every button springs when pressed.</Sub>
          <Card>
            <Button title="Save expense" Icon={Plus} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Button title="Secondary" kind="tonal" size="md" style={{ flex: 1 }} />
              <Button title="Outline" kind="outline" size="md" style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Button title="Remove" kind="danger" Icon={Trash2} size="md" style={{ flex: 1 }} />
              <Button title="Delete" color={C.down} Icon={Trash2} size="md" style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Button title="Scan card" kind="outline" Icon={ScanLine} size="md" style={{ flex: 1 }} />
              <Button title="Disabled" size="md" disabled style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' }}>
              <Button title="Small" size="sm" />
              <Button title="Small" size="sm" kind="tonal" />
              <Button title="Text button" size="sm" kind="ghost" />
            </View>
            <Divider />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 14, alignItems: 'center' }}>
              <BackBtn onPress={() => {}} />
              <BackBtn close onPress={() => {}} />
              <IconBtn Icon={Search} label="Search" />
              <IconBtn Icon={Bell} label="Bell" dot />
              <FilterBtn count={0} onPress={() => {}} />
              <FilterBtn count={2} onPress={() => {}} />
            </View>
            <T v="caption" style={{ marginTop: 8 }}>Round 40 px icon buttons: back, close, search, alerts, filters</T>
          </Card>

          {/* 6. Headers */}
          <Section title="6 · Headers" />
          <Sub>Same on every screen: round back button on the left, title, actions on the right. The month picker lives in the header.</Sub>
          <View style={[card, { paddingHorizontal: 16, overflow: 'hidden' }]}>
            <AppBar title="Activity" sub="December 2026" onBack={() => {}} right={<><IconBtn Icon={Search} label="Search" /><FilterBtn count={1} onPress={() => {}} /></>} />
            <Divider />
            <AppBar title="Allocations" onBack={() => {}} right={<DropPill label="Dec 2026" Icon={CalendarDays} onPress={() => {}} />} />
            <Divider />
            <AppBar large sub="Your money plan" title="Allocations" right={<><DropPill label="Dec 2026" Icon={CalendarDays} onPress={() => {}} /><IconBtn Icon={Plus} label="Add" /></>} />
          </View>
          <LinearGradient colors={[NAVY[700], NAVY[900]]} style={{ marginTop: 12, borderRadius: 20, paddingHorizontal: 16, overflow: 'hidden' }}>
            <AppBar dark title="Family & Utility" sub="₹85K a month" onBack={() => {}} right={<DropPill dark label="Dec" Icon={CalendarDays} onPress={() => {}} />} />
          </LinearGradient>

          {/* 7. Inputs */}
          <Section title="7 · Fields" />
          <Sub>Underline fields everywhere, including the PIN. The line turns navy while typing, red on an error.</Sub>
          <Card style={{ gap: 20 }}>
            <Field label="Full name" value="Ashwin Sevak" onChangeText={() => {}} />
            <Field label="Amount" prefix="₹" value="12,500" onChangeText={() => {}} numeric />
            <Field label="UPI ID" value="ashwin@" onChangeText={() => {}} error="A UPI ID looks like name@bank" />
            <Field label="Description" value="Monthly groceries from DMart, split with Mom" onChangeText={() => {}} multiline hint="Shown when you open the entry" />
            <SelectField label="Bank account" value={selLabel} left={selLabel ? <BankMark name={selLabel} size={28} /> : undefined} onPress={() => setSelOpen(true)} />
            <SelectField label="Date of birth" value={fmtDob(dob)} left={<CalendarDays size={18} color={C.navy} strokeWidth={2.3} />} onPress={() => setDobOpen(true)} />
            <Field label="Disabled" value="Not editable" onChangeText={() => {}} disabled />
          </Card>
          <Card style={{ marginTop: 12 }}>
            <T v="title" style={{ textAlign: 'center' }}>PIN · underline</T>
            <T v="caption" style={{ textAlign: 'center', marginBottom: 14 }}>Empty, typing, error</T>
            <PinUnderline value="" />
            <View style={{ height: 14 }} />
            <PinUnderline value="12" />
            <View style={{ height: 14 }} />
            <PinUnderline value="1234" error />
          </Card>

          {/* 8. Chips & tabs */}
          <Section title="8 · Chips and tabs" />
          <Card>
            <UnderlineTabs value={tab} onChange={setTab} items={[['a', 'All', 18], ['b', 'Spent', 16], ['c', 'Received', 2]]} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
              {[['upi', 'UPI', Hash], ['card', 'Card', CreditCard], ['cash', 'Cash', Wallet]].map(([k, l, I]) => (
                <Chip key={k as string} label={l as string} Icon={I as any} on={chip === k} onPress={() => setChip(k as string)} />
              ))}
              <Chip label="Groceries" on onRemove={() => {}} />
              <Chip label="ICICI Bank" sub="Salary" on />
              <Chip label="SBI" sub="Savings" />
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 14, flexWrap: 'wrap' }}>
              <Pill text="+12.5%" tone="up" dir="up" /><Pill text="Over by ₹3.8K" tone="down" /><Pill text="Heads up" tone="warn" /><Pill text="Draft" /><Pill text="New" tone="navy" />
            </View>
          </Card>

          {/* 9. Cards */}
          <Section title="9 · Cards" />
          <Sub>Card network shown with its mark. Scan a card to fill the bank, last 4 digits and expiry; the full number is never kept.</Sub>
          {DEMO_CARDS.map((c, i) => <View key={c.id} style={{ marginTop: i ? 12 : 0 }}><CardFace c={c} /></View>)}
          <View style={[card, { marginTop: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }]}>
            {['Visa', 'Mastercard', 'RuPay', 'Amex'].map((n) => <View key={n} style={{ alignItems: 'center', height: 44, justifyContent: 'center' }}><NetworkMark network={n} height={24} /><Tag2>{n}</Tag2></View>)}
          </View>

          <Section title="Card details" />
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            <DetailRow Icon={Landmark} label="Bank" value="HDFC Bank" />
            <DetailRow Icon={CreditCard} label="Card number" value="•••• •••• •••• 4821" copy />
            <DetailRow Icon={CalendarDays} label="Valid till" value="08 / 29" />
            <DetailRow Icon={Tag} label="Network" value="Mastercard · Credit" />
            <DetailRow Icon={FileText} label="Note" value="Not added" muted last />
          </Card>

          <Section title="Bank accounts" />
          <Sub>Each bank shows its own badge, matched by name. Unknown banks get navy initials.</Sub>
          <View style={[card, { paddingVertical: 16, paddingHorizontal: 6, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }]}>
            {BANK_NAMES.map((n) => <View key={n} style={{ width: '20%', alignItems: 'center' }}><BankMark name={n} size={44} /><Tag2>{n.replace(' Bank', '')}</Tag2></View>)}
          </View>
          <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 12 }}>
            {[['ICICI Bank', 'Salary · A/c 2290', 8646, 8646], ['SBI', 'Savings · A/c 1187', 24300, -1200]].map(([n, sub, v, d], i) => (
              <View key={n as string}>
                {i > 0 && <Divider inset={52} />}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
                  <BankMark name={n as string} />
                  <View style={{ flex: 1 }}><T v="title">{n as string}</T><T v="caption">{sub as string}</T></View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>₹{(v as number).toLocaleString('en-IN')}</Amt>
                    <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: (d as number) > 0 ? C.up : C.down }}>{(d as number) > 0 ? '+' : '−'}₹{Math.abs(d as number).toLocaleString('en-IN')}</Text>
                  </View>
                </View>
              </View>
            ))}
          </Card>

          <Section title="Stat tiles" />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={[card, { flex: 1, padding: 14 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><IconCircle Icon={ArrowDownLeft} size={34} square bg={C.upBg} color={C.up} /><Pill text="+8%" tone="up" /></View>
              <T v="caption" style={{ marginTop: 10 }}>Money in</T>
              <Amt style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>₹1,19,670</Amt>
            </View>
            <View style={[card, { flex: 1, padding: 14 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><IconCircle Icon={Minus} size={34} square /><Pill text="93%" /></View>
              <T v="caption" style={{ marginTop: 10 }}>Spent</T>
              <Amt style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>₹1,11,024</Amt>
            </View>
          </View>

          {/* 10. Lists */}
          <Section title="10 · Lists" />
          <Sub>Swipe a row left to delete it. Swipe all the way to delete at once. An undo bar shows for 4 seconds.</Sub>
          <View style={[card, { overflow: 'hidden' }]}>
            {rows.length ? rows.map((r, i) => (
              <View key={r}>
                {i > 0 && <Divider inset={68} />}
                <SwipeRow onDelete={() => { setRows((x) => x.filter((y) => y !== r)); setSnack({ text: `Deleted “${r}”`, undo: () => setRows((x) => (x.includes(r) ? x : [...x.slice(0, i), r, ...x.slice(i)])) }); }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
                    <IconCircle Icon={ShoppingBag} size={40} square />
                    <View style={{ flex: 1 }}><T v="title">{r}</T><T v="caption">22 Dec · Family & Utility</T></View>
                    <Amt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>−₹{({ Groceries: 1200, 'Electricity bill': 1850, 'Dinner with family': 2500, Petrol: 3150 } as Record<string, number>)[r]?.toLocaleString('en-IN')}</Amt>
                  </View>
                </SwipeRow>
              </View>
            )) : <Empty Icon={Receipt} title="All deleted" sub="That's the empty state." action="Bring them back" onAction={() => setRows(['Groceries', 'Electricity bill', 'Dinner with family', 'Petrol'])} />}
          </View>

          {/* 11. Sheets */}
          <Section title="11 · Bottom sheets" />
          <Sub>Dropdowns, dates, confirmations and entry details all open from the bottom.</Sub>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Button title="Dropdown" kind="outline" size="md" Icon={ChevronIcon} onPress={() => setSelOpen(true)} style={{ flexBasis: '47%', flexGrow: 1 }} />
            <Button title="Date picker" kind="outline" size="md" Icon={CalendarDays} onPress={() => setDobOpen(true)} style={{ flexBasis: '47%', flexGrow: 1 }} />
            <Button title="Entry details" kind="outline" size="md" Icon={Receipt} onPress={() => setDetail(true)} style={{ flexBasis: '47%', flexGrow: 1 }} />
            <Button title="Confirm delete" kind="danger" size="md" Icon={Trash2} onPress={() => setConfirm(true)} style={{ flexBasis: '47%', flexGrow: 1 }} />
          </View>

          {/* 12. Progress & empty */}
          <Section title="12 · Progress" />
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Ring pct={72} size={72} stroke={8}><Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>72%</Text></Ring>
              <View style={{ flex: 1, gap: 12 }}>
                <Bar pct={72} />
                <Bar pct={108} color={C.down} />
                <SplitBar parts={[{ value: 5, color: NAVY[800] }, { value: 3, color: NAVY[500] }, { value: 2, color: NAVY[300] }]} />
              </View>
            </View>
          </Card>

          <Section title="13 · Empty state" />
          <Sub>What every list shows when you start from scratch.</Sub>
          <Card><Empty Icon={Wallet} title="No allocations yet" sub="Create your first allocation, give it a monthly amount, then add entries to it." action="Create allocation" /></Card>
          <View style={{ height: 80 }} />
        </View>
      </SliverScreen>

      <SelectSheet visible={selOpen} onClose={() => setSelOpen(false)} title="Bank account" options={bankOpts} value={sel} onSelect={setSel} />
      <DateSheet visible={dobOpen} onClose={() => setDobOpen(false)} value={dob} onSave={setDob} />
      <ConfirmSheet visible={confirm} onClose={() => setConfirm(false)} title="Delete this allocation?" sub="Its entries stay, but they won't belong to an allocation any more." onConfirm={() => setSnack({ text: 'Allocation deleted' })} />
      <Sheet visible={detail} onClose={() => setDetail(false)}>
        <View style={{ alignItems: 'center', paddingBottom: 6 }}>
          <IconCircle Icon={ShoppingBag} size={52} square />
          <T v="label" style={{ marginTop: 10 }}>Groceries</T>
          <BigMoney value={-2400} size={32} style={{ marginTop: 4 }} />
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}><Pill text="Spent" /><Pill text="Family & Utility" tone="navy" /></View>
        </View>
        <View style={{ marginTop: 14, borderRadius: 14, backgroundColor: C.bg, padding: 14 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3 }}>Description</Text>
          <Text style={{ fontFamily: F.med, fontSize: 14, lineHeight: 20, color: C.ink, marginTop: 4 }}>Monthly groceries from DMart, split with Mom. Bill photo in Drive.</Text>
        </View>
        <View style={{ marginTop: 6 }}>
          <DetailRow Icon={CalendarDays} label="Date" value="22 Dec 2026, Tuesday" />
          <DetailRow Icon={Landmark} label="Paid from" value="ICICI Bank · Salary" />
          <DetailRow Icon={Tag} label="Category" value="Family" last />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Button title="Delete" kind="danger" Icon={Trash2} size="md" style={{ flex: 1 }} onPress={() => { setDetail(false); setConfirm(true); }} />
          <Button title="Edit" Icon={Pencil} size="md" style={{ flex: 1 }} />
        </View>
      </Sheet>
      <Snackbar visible={!!snack} text={snack?.text ?? ''} action={snack?.undo ? 'Undo' : undefined} onAction={snack?.undo} onHide={() => setSnack(null)} />
    </View>
  );
}

const ChevronIcon = SlidersHorizontal;
const Tag2b = ({ children }: { children: string }) => <Text style={{ fontFamily: F.semi, fontSize: 10.5, color: C.ink3, marginTop: 2 }}>{children}</Text>;

function Spring2({ on, onPress, children }: { on: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Spring onPress={onPress} accessibilityRole="button" style={[card, { flex: 1, padding: 12, alignItems: 'center', borderColor: on ? C.navy : C.border, borderWidth: on ? 2 : 1 }]}>
      {children}
    </Spring>
  );
}
