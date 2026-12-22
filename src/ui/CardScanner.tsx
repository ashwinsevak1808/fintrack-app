import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo';
import { Camera, ScanLine, ShieldCheck, X } from 'lucide-react-native';
import { C, F } from '../theme';
import { ScanResult, parseCardText } from '../lib/cardScan';
import { Button, thud } from './kit';

// On-device text reader (Google ML Kit, bundled in the APK). Missing on web.
const Ocr = requireOptionalNativeModule<{ recognize(uri: string): Promise<string> }>('CardOcr');
export const canScan = Platform.OS !== 'web' && !!Ocr;

// Full-screen camera with a card-shaped frame. Takes one photo, reads it on the phone,
// deletes the photo straight away and hands back only bank, network, last 4, expiry and name.
export function CardScanner({ visible, onClose, onResult }: { visible: boolean; onClose: () => void; onResult: (r: ScanResult) => void }) {
  const [perm, ask] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (visible) { setMsg(''); setBusy(false); if (perm && !perm.granted && perm.canAskAgain) ask(); } }, [visible]);

  const shoot = async () => {
    if (!cam.current || busy || !Ocr) return;
    setBusy(true); setMsg('');
    let uri = '';
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.8, skipProcessing: false, shutterSound: false });
      uri = pic.uri;
      const text = await Ocr.recognize(uri);
      const r = parseCardText(text);
      if (!r.last4 && !r.expiry && !r.bank) { setMsg('Could not read the card. Hold it flat, fill the frame, and avoid glare.'); return; }
      thud();
      onResult(r);
      onClose();
    } catch {
      setMsg('Something went wrong reading the photo. Try again or type the details.');
    } finally {
      if (uri) { try { new File(uri).delete(); } catch { /* already gone */ } }
      setBusy(false);
    }
  };

  const W = 320, H = W / 1.586;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#05070F' }}>
        {perm?.granted && visible ? <CameraView ref={cam} style={{ flex: 1 }} facing="back" autofocus="on" /> : <View style={{ flex: 1 }} />}
        <SafeAreaView style={{ position: 'absolute', inset: 0 } as any} pointerEvents="box-none">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 60 }}>
            <Pressable accessibilityLabel="Close scanner" onPress={onClose} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
              <X size={19} color="#fff" strokeWidth={2.4} />
            </Pressable>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: '#fff' }}>Scan card</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
            {perm && !perm.granted ? (
              <View style={{ alignItems: 'center', gap: 12, maxWidth: 300 }}>
                <Camera size={34} color="#fff" strokeWidth={2} />
                <Text style={{ fontFamily: F.bold, fontSize: 18, color: '#fff', textAlign: 'center' }}>Camera access needed</Text>
                <Text style={{ fontFamily: F.med, fontSize: 13.5, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>FinTrack uses the camera only while this screen is open, to read your card on the phone.</Text>
                <Button title="Allow camera" size="md" onPress={ask} style={{ alignSelf: 'stretch', marginTop: 6 }} />
              </View>
            ) : (
              <>
                <View style={{ width: W, maxWidth: '100%', height: H, borderRadius: 18, borderWidth: 2.5, borderColor: '#fff' }} />
                <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: '#fff', marginTop: 18, textAlign: 'center' }}>Fit the front of the card inside the frame</Text>
                <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: msg ? '#FFB4B4' : 'rgba(255,255,255,0.6)', marginTop: 6, textAlign: 'center', minHeight: 36 }}>{msg || 'Use good light and keep it flat'}</Text>
              </>
            )}
          </View>
          <View style={{ alignItems: 'center', paddingBottom: 18, gap: 16 }}>
            {perm?.granted && (
              <Pressable accessibilityLabel="Take photo of card" onPress={shoot} disabled={busy}
                style={({ pressed }) => ({ width: 74, height: 74, borderRadius: 37, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                {busy ? <ActivityIndicator color={C.navy} /> : <ScanLine size={28} color={C.navy} strokeWidth={2.4} />}
              </Pressable>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 24 }}>
              <ShieldCheck size={13} color="rgba(255,255,255,0.6)" strokeWidth={2.2} />
              <Text style={{ fontFamily: F.med, fontSize: 11.5, color: 'rgba(255,255,255,0.6)', flexShrink: 1 }}>Read on this phone. The photo is deleted and only the last 4 digits are kept.</Text>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
