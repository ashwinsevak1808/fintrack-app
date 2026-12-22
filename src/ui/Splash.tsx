import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { F, NAVY } from '../theme';
import { Glow, Logo } from './brand';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Picks up exactly where the system splash leaves off (navy, the card mark in the middle),
// then lifts the mark, brings in the name, and fades away to the app.
export function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().catch(() => {});
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(260),
      Animated.timing(out, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(onDone);
  }, [ready]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: NAVY[800], alignItems: 'center', justifyContent: 'center', opacity: out, zIndex: 100 }]}>
      <Glow size={520} color="#8FA4FF" opacity={0.3} top={-200} right={-200} />
      <Animated.View style={{ transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }) }] }}>
        <Logo size={112} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', top: '50%', marginTop: 62, alignItems: 'center', opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
        <Text style={{ fontFamily: F.bold, fontSize: 26, color: '#fff', letterSpacing: -0.6 }}>FinTrack</Text>
        <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>Your money, on your phone only</Text>
      </Animated.View>
      <View />
    </Animated.View>
  );
}
