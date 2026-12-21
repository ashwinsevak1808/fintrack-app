import React from 'react';
import { View } from 'react-native';
import { FileSpreadsheet, FileText, MessageSquareText } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C } from '../theme';
import { Card, Header, IconCircle, Pill, Screen, Serif, T } from '../ui/kit';

const SOURCES: { Icon: LucideIcon; title: string; body: string }[] = [
  { Icon: FileSpreadsheet, title: 'Excel or CSV sheet', body: 'Your monthly balance sheet, mapped into buckets the same way you fill it today.' },
  { Icon: FileText, title: 'Bank statement PDF', body: 'ICICI and SBI statements. Each row is matched against entries you already added, so nothing is counted twice.' },
  { Icon: MessageSquareText, title: 'Bank SMS', body: 'Reads only debit and credit alerts from bank senders, on this phone. Asks for SMS permission first.' },
];

export function ImportScreen({ navigation }: any) {
  return (
    <Screen>
      <Header title="Import" onBack={() => navigation.goBack()} />
      <View style={{ marginTop: 12 }}>
        <T v="label">Bring entries in</T>
        <Serif size={40}>automatically.</Serif>
        <T v="label" style={{ marginTop: 8 }}>
          This build doesn't read files or SMS yet. These are next, and each will show you the rows before anything is saved.
        </T>
      </View>
      <View style={{ gap: 12, marginTop: 20 }}>
        {SOURCES.map((s) => (
          <Card key={s.title}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <IconCircle Icon={s.Icon} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <T v="title" style={{ flex: 1 }}>{s.title}</T>
                  <Pill text="Next build" tone="mut" />
                </View>
                <T v="label" style={{ marginTop: 4 }}>{s.body}</T>
              </View>
            </View>
          </Card>
        ))}
      </View>
      <View style={{ marginTop: 16, padding: 12, borderRadius: 14, backgroundColor: C.mist }}>
        <T v="caption" style={{ color: C.ink2 }}>Everything stays on this phone. Nothing is uploaded anywhere.</T>
      </View>
    </Screen>
  );
}
