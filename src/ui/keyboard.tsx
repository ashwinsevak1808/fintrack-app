import React, { useEffect, useRef, useState } from 'react';
import { DeviceEventEmitter, Keyboard, Platform, ScrollView, ScrollViewProps, StyleProp, StyleSheet, TextInput, View, ViewStyle } from 'react-native';

// The app draws edge to edge, so Android no longer shrinks the window when the keyboard opens.
// These helpers work out how much of a view the keyboard covers and move things out of its way.

const FOCUS = 'fintrack:field-focus';
// Fields call this when they get focus, so an open form can scroll them into view.
export const announceFocus = () => DeviceEventEmitter.emit(FOCUS);

type Kb = { h: number; top: number };
export function useKeyboard(): Kb {
  const [kb, setKb] = useState<Kb>({ h: 0, top: 0 });
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKb({ h: e.endCoordinates.height, top: e.endCoordinates.screenY }));
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb({ h: 0, top: 0 }));
    return () => { a.remove(); b.remove(); };
  }, []);
  return kb;
}

// How many pixels of `ref`'s view the keyboard covers right now.
// If the window already shrank for the keyboard, the view's bottom sits above it and this is 0.
function useOverlap(ref: React.RefObject<any>, kb: Kb) {
  const [overlap, setOverlap] = useState(0);
  const measure = () => {
    if (!kb.h) { setOverlap(0); return; }
    ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      const v = Math.max(0, Math.round(y + h - kb.top));
      setOverlap((o) => (Math.abs(o - v) > 2 ? v : o));
    });
  };
  useEffect(measure, [kb.h, kb.top]);
  return { overlap, measure };
}

// Pads its bottom by the covered part, so a sheet or a screen's footer sits right above the keyboard.
export function KeyboardLift({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const ref = useRef<any>(null);
  const kb = useKeyboard();
  const { overlap, measure } = useOverlap(ref, kb);
  return <View ref={ref} onLayout={measure} style={[style, { paddingBottom: overlap }]}>{children}</View>;
}

// A ScrollView for forms: leaves room under the last field and scrolls the focused field into view.
// `fit`: size to the content (inside a bottom sheet with a max height) instead of filling the screen.
// Never mix flex: 1 with flexBasis 'auto' here: on Android that resolves to a height of 0.
export function FormScroll({ children, contentContainerStyle, style, onScroll, fit, ...rest }: ScrollViewProps & { children: React.ReactNode; fit?: boolean }) {
  const wrap = useRef<any>(null);
  const scroll = useRef<any>(null);
  const y = useRef(0);
  const kb = useKeyboard();
  // Inside a sheet the sheet itself is lifted, so no extra room is added here (it doubled the gap).
  const { overlap: raw } = useOverlap(wrap, kb);
  const overlap = fit ? 0 : raw;
  const reveal = () => {
    if (!kb.h) return;
    setTimeout(() => {
      const input: any = (TextInput as any).State?.currentlyFocusedInput?.();
      if (!input?.measureInWindow) return;
      wrap.current?.measureInWindow((_x: number, top: number, _w: number, h: number) => {
        input.measureInWindow((_ix: number, iy: number, _iw: number, ih: number) => {
          const bottom = Math.min(top + h, kb.top) - 28;
          let d = 0;
          if (iy + ih > bottom) d = iy + ih - bottom;
          else if (iy < top + 12) d = iy - top - 12;
          if (d) scroll.current?.scrollTo({ y: Math.max(0, y.current + d), animated: true });
        });
      });
    }, 80);
  };
  useEffect(reveal, [kb.h, kb.top, raw]);
  useEffect(() => { const s = DeviceEventEmitter.addListener(FOCUS, reveal); return () => s.remove(); }, [kb.h, kb.top]);
  const base = (StyleSheet.flatten(contentContainerStyle) ?? {}) as ViewStyle;
  return (
    <View ref={wrap} style={[fit ? { flexShrink: 1 } : { flex: 1 }, style]}>
      <ScrollView ref={scroll} style={fit ? { flexGrow: 0 } : undefined} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={16} {...rest}
        onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; onScroll?.(e); }}
        contentContainerStyle={[base, { paddingBottom: (Number(base.paddingBottom ?? base.padding ?? 0)) + overlap }]}>
        {children}
      </ScrollView>
    </View>
  );
}
