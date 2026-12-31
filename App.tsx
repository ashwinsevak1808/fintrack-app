import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold, Geist_900Black } from '@expo-google-fonts/geist';
import { StoreProvider, useStore } from './src/store';
import { LockCtx } from './src/lock';
import { LockScreen } from './src/screens/LockScreen';
import { AppNavigator } from './src/navigation';
import { C } from './src/theme';
import { Splash } from './src/ui/Splash';
import { BlurRoot } from './src/ui/blur';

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
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold, Geist_900Black });
  const [splash, setSplash] = useState(true);
  const fontsReady = fontsLoaded || !!fontError;
  return (
    <SafeAreaProvider>
      <StatusBar style={splash ? 'light' : 'dark'} />
      {fontsReady ? (
        <StoreProvider>
          <BlurRoot>
            <Gate />
          </BlurRoot>
        </StoreProvider>
      ) : <View style={{ flex: 1, backgroundColor: C.bg }} />}
      {splash && <Splash ready={fontsReady} onDone={() => setSplash(false)} />}
    </SafeAreaProvider>
  );
}
