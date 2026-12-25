import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarDays, Check } from 'lucide-react-native';
import { C, F } from '../theme';
import { ageFrom, initials } from '../lib/format';
import { useStore } from '../store';
import { FormScroll, KeyboardLift } from '../ui/keyboard';
import { Button, Card, Chip, Field, Header, Label, T, thud } from '../ui/kit';
import { Glow } from '../ui/brand';
import { DateSheet, SelectField } from '../ui/ds';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDob = (iso: string) => (iso ? `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : '');

const GOALS = [10, 15, 20, 25, 30, 40];

export function EditProfileScreen({ navigation }: any) {
  const s = useStore();
  const p = s.profile;
  const [name, setName] = useState(p.name);
  const [dobIso, setDobIso] = useState(p.dob || '');
  const [dobOpen, setDobOpen] = useState(false);
  const [phone, setPhone] = useState(p.phone);
  const [email, setEmail] = useState(p.email);
  const [occupation, setOccupation] = useState(p.occupation);
  const [employer, setEmployer] = useState(p.employer);
  const [city, setCity] = useState(p.city);
  const [salaryDay, setSalaryDay] = useState(p.salaryDay ? String(p.salaryDay) : '');
  const [salary, setSalary] = useState(p.salary ? String(p.salary) : '');
  const [goal, setGoal] = useState(p.goalPct);
  const [tried, setTried] = useState(false);

  const errs = {
    name: !name.trim() ? 'Your name is needed' : '',
    phone: phone && !/^\+?\d{10,13}$/.test(phone.replace(/\s/g, '')) ? 'Ten digits, with or without +91' : '',
    email: email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'That does not look like an email' : '',
    day: salaryDay && (+salaryDay < 1 || +salaryDay > 31) ? 'A day from 1 to 31' : '',
  };
  const bad = Object.values(errs).some(Boolean);
  const age = dobIso ? ageFrom(dobIso) : null;

  const save = () => {
    setTried(true);
    if (bad) return;
    s.setProfile({
      name: name.trim(), dob: dobIso || '', phone: phone.replace(/\s/g, ''), email: email.trim(), occupation: occupation.trim(),
      employer: employer.trim(), city: city.trim(), salaryDay: salaryDay ? +salaryDay : 0, salary: salary ? +salary : undefined, goalPct: goal,
    });
    thud();
    navigation.goBack();
  };
  const e = (k: keyof typeof errs) => (tried || k !== 'name' ? errs[k] : '') || undefined;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
    <Glow />
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
      <KeyboardLift style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 20 }}><Header title="Edit profile" onBack={() => navigation.goBack()} /></View>
        <FormScroll contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', marginVertical: 8 }}>
            <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.bold, fontSize: 22, color: '#fff' }}>{name.trim() ? initials(name) : 'Me'}</Text>
            </View>
            <T v="caption" style={{ marginTop: 8 }}>{age !== null ? `${age} years old` : 'Initials come from your name'}</T>
          </View>

          <Label style={{ marginTop: 12 }}>ABOUT YOU</Label>
          <Card style={{ gap: 18 }}>
            <Field label="Full name" value={name} onChangeText={setName} error={e('name')} />
            <SelectField label="Date of birth" value={fmtDob(dobIso)} placeholder="Pick your birthday" left={<CalendarDays size={18} color={C.navy} strokeWidth={2.2} />} onPress={() => setDobOpen(true)} />
            <Field label="City" value={city} onChangeText={setCity} />
          </Card>

          <Label style={{ marginTop: 20 }}>CONTACT</Label>
          <Card style={{ gap: 18 }}>
            <Field label="Phone" value={phone} keyboard="phone-pad" placeholder="+91" onChangeText={setPhone} error={e('phone')} />
            <Field label="Email" value={email} keyboard="email-address" caps="none" onChangeText={setEmail} error={e('email')} />
          </Card>

          <Label style={{ marginTop: 20 }}>WORK & INCOME</Label>
          <Card style={{ gap: 18 }}>
            <Field label="Occupation" value={occupation} placeholder="e.g. Software engineer" onChangeText={setOccupation} />
            <Field label="Employer or business" value={employer} onChangeText={setEmployer} />
            <Field label="Monthly salary (take-home)" value={salary} onChangeText={(v) => setSalary(v.replace(/\D/g, '').slice(0, 9))} numeric prefix="₹" placeholder="0" hint="Allocations are checked against this" />
            <Field label="Salary usually arrives on" value={salaryDay} keyboard="number-pad" maxLength={2} placeholder="Day of month" hint="Used for the salary-day reminder"
              onChangeText={(v) => setSalaryDay(v.replace(/\D/g, ''))} error={e('day')} />
            <View>
              <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3, marginBottom: 8 }}>Savings goal, share of income to keep</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {GOALS.map((g) => <Chip key={g} label={`${g}%`} on={goal === g} onPress={() => setGoal(g)} />)}
              </View>
            </View>
          </Card>
          <T v="caption" style={{ marginTop: 12, textAlign: 'center' }}>Saved only on this phone.</T>
        </FormScroll>
        <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
          <Button title="Save profile" Icon={Check} onPress={save} disabled={tried && bad} />
        </View>
      </KeyboardLift>
      <DateSheet visible={dobOpen} onClose={() => setDobOpen(false)} value={dobIso || undefined} onSave={setDobIso} title="Date of birth" />
    </SafeAreaView>
    </View>
  );
}
