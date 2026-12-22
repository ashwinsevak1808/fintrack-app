import React, { createRef } from 'react';
import { Platform, View } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';

// Android blurs only what sits inside a BlurTargetView, so the whole app is wrapped in one
// and popups blur it through this ref.
export const blurRoot = createRef<any>();

export function BlurRoot({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'android') return <View style={{ flex: 1 }}>{children}</View>;
  return <BlurTargetView ref={blurRoot} style={{ flex: 1 }}>{children}</BlurTargetView>;
}

export function Backdrop({ intensity = 40 }: { intensity?: number }) {
  return (
    <>
      <BlurView intensity={intensity} tint="dark" blurTarget={blurRoot} blurMethod="dimezisBlurViewSdk31Plus" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,21,48,0.32)' }} />
    </>
  );
}
