import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Geist_300Light, Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import { StoreProvider, useStore } from './src/store';
import { LockCtx } from './src/lock';
import { LockScreen } from './src/screens/LockScreen';
import { AppNavigator } from './src/navigation';
import { C } from './src/theme';

const RELOCK_AFTER_MS = 60_000;

function Gate() {
  const { ready } = useStore();
  const [locked, setLocked] = useState(true);
  const hiddenAt = useRef<number | null>(null);

  // Lock again if the app sat in the background for more than a minute.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') hiddenAt.current = Date.now();
      else if (st === 'active' && hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_AFTER_MS) setLocked(true);
      if (st === 'active') hiddenAt.current = null;
    });
    return () => sub.remove();
  }, []);

  const lockApi = useMemo(() => ({ lock: () => setLocked(true) }), []);
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <LockCtx.Provider value={lockApi}>
      {locked ? <LockScreen onUnlock={() => setLocked(false)} /> : <AppNavigator />}
    </LockCtx.Provider>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ Geist_300Light, Geist_400Regular, Geist_500Medium, Geist_600SemiBold, InstrumentSerif_400Regular_Italic });
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {fontsLoaded ? (
        <StoreProvider>
          <Gate />
        </StoreProvider>
      ) : <View style={{ flex: 1, backgroundColor: C.bg }} />}
    </SafeAreaProvider>
  );
}
